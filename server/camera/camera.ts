import express from "express";
import fs, { existsSync, mkdirSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { EventEmitter } from "events";

import { createGrpcClient } from "../base/grpcClient.js";
import { ServerConfig } from "../serverConfig.js";
import { BinaryDetails } from "../binary/binaryDetails.js";
import { CameraLauncherManager } from "./cameraLauncher.js";
import { IdCounter } from "../idCounter.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();


/**
 * A single camera:
 * - Its private folder (ServerConfig.workdir/camera/<id>)
 * - The gRPC link to the render program
 * - The rendered image file written into that folder
 */
class Camera {

  // All cameras share the same launch configuration. Future camera variants
  // could construct their own BinaryDetails the way LBSolver does.
  private static readonly _solverDetails: BinaryDetails = new BinaryDetails("Camera", "Cam", "Talos", ["render"]);
  static readonly PRIVATE_FILE = "output.jpeg";

  private _cameraId: number;
  private _privateFolder: string;
  private _grpc: ReturnType<typeof createGrpcClient>;

  constructor(cameraId: number, privateFolder: string, grpcAddress: string) {
    this._cameraId = cameraId;
    this._privateFolder = privateFolder;
    this._grpc = createGrpcClient(
      path.join(__dirname, "proto", "camera.proto"),
      "camera.CameraService",
      grpcAddress
    );
  }

  get id() { return this._cameraId; }
  get privateFolder() { return this._privateFolder; }
  get outputPath() { return path.join(this._privateFolder, Camera.PRIVATE_FILE); }
  get solverDetails(): BinaryDetails { return Camera._solverDetails; }

  // Sets the camera state and sends the update via gRPC
  updateState(panX: number, panY: number, zoom: number, azimuth: number, elevation: number) {
    this._grpc.call("UpdateCamera", { panX, panY, zoom, azimuth, elevation })
      .then((response: unknown) => console.log("[camera] gRPC response:", response))
      .catch((err: Error) => console.error("[camera] gRPC error:", err));
  }
}


/** Events emitted by CameraManager over the lifetime of its cameras. */
export interface CameraManagerEvents {
  CameraManager_createCamera: [id: number];
  Camera_deleteCamera: [id: number];
}

/**
 * Owns every Camera, keyed by id, the same way LBSolverManager owns every
 * LBSolver. Create one camera per screen location via createCamera().
 */
export class CameraManager extends EventEmitter<CameraManagerEvents> {
  private _privateFolder: string = "camera";
  private _cameras: Map<number, Camera> = new Map();
  private _launcherManager: CameraLauncherManager = new CameraLauncherManager();
  readonly ids = new IdCounter();

  constructor() {
    super();
    this._registerCameraLifecycleHooks();
  }

  /**
   * Piggybacks on this manager's own lifecycle events so every camera
   * (however it's created) gets a matching BinaryLauncher, and loses it again
   * when the camera is deleted. Mirrors how Simulation hooks into
   * LBSolverManager's lifecycle events.
   */
  private _registerCameraLifecycleHooks(): void {
    this.on("CameraManager_createCamera", (cameraId) => {
      const camera = this._cameras.get(cameraId);
      if (!camera) return;

      this._launcherManager.createLauncher(cameraId, camera.solverDetails.binaryName);
      this._launcherManager.getLauncher(cameraId)?.appendPositionalArgs(camera.solverDetails.binaryArgs);
    });

    this.on("Camera_deleteCamera", (cameraId) => {
      this._launcherManager.deleteLauncher(cameraId);
    });
  }

  get launcherManager() { return this._launcherManager; }

  getCamera(id: number): Camera | undefined {
    return this._cameras.get(id);
  }

  createCamera(id: number, grpcAddress: string = "localhost:50051"): Camera {

    // Create a unique folder for each camera based on its ID
    const privateFolder = path.join(ServerConfig.workdir, this._privateFolder, id.toString());

    if (!existsSync(privateFolder)) {
      mkdirSync(privateFolder, { recursive: true });
    }

    const camera = new Camera(id, privateFolder, grpcAddress);
    this._cameras.set(id, camera);

    console.log(`Created camera ${id} and its folder at ${privateFolder}`);

    this.emit("CameraManager_createCamera", id);
    return camera;
  }

  deleteCamera(id: number): boolean {
    const camera = this._cameras.get(id);
    if (!camera) return false;

    if (existsSync(camera.privateFolder)) {
      fs.rmSync(camera.privateFolder, { recursive: true, force: true });
    }

    const deleted = this._cameras.delete(id);
    if (deleted) {
      this.emit("Camera_deleteCamera", id);
    }
    return deleted;
  }

  /**
   * Launches (or relaunches) a camera's render process. Called once at
   * server startup by init() so the render process is already running by
   * the time a client connects; the POST /:cameraId/launch route calls this
   * too, purely as a backup the client can use to bring the process back up
   * if it goes down.
   */
  launchCamera(id: number, printCommandLine: boolean = true): void {
    const camera = this._cameras.get(id);
    if (!camera) {
      throw new Error(`Camera ${id} not found`);
    }

    const launcher = this._launcherManager.getLauncher(id);
    if (!launcher) {
      throw new Error(`BinaryLauncher not found for camera ${id}`);
    }

    launcher.outputFolder = camera.privateFolder;
    launcher.outputFilePrefix = "camera";
    launcher.launch(printCommandLine);
  }

  /**
   * Creates the default/central camera and launches its render process
   * immediately. Call once at server startup.
   */
  init(grpcAddress: string = "localhost:50051"): Camera {
    const id = this.ids.next("camera");
    const camera = this.createCamera(id, grpcAddress);
    this.launchCamera(id);
    return camera;
  }
}

export const cameraManager = new CameraManager();

//-------------------------------------------------------------------------------------------------
// Routes
//-------------------------------------------------------------------------------------------------

/**
 * Create a camera:
 * Example curl request:
 * curl -X POST http://localhost:4000/camera
 */
router.post("/", (req, res) => {
  try {
    const cameraId = cameraManager.ids.next("camera");
    const { grpcAddress } = req.body ?? {};
    cameraManager.createCamera(cameraId, grpcAddress);

    res.status(201).json({ success: true, message: "Camera created successfully", cameraId });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * Update camera state:
 *   POST /:cameraId  body {pan:{x,y}, zoom, rotate:{azimuth,elevation}} updates the camera
 *
 * Curl test:
 * curl -X POST http://localhost:4000/camera/1 -H "Content-Type: application/json" -d '{"pan": {"x":1,"y":1}, "zoom": 1, "rotate": {"azimuth": 1, "elevation": 1}}'
 */
router.post("/:cameraId", (req, res) => {
  const cameraId = Number(req.params.cameraId);
  const camera = cameraManager.getCamera(cameraId);
  if (!camera) {
    return res.status(404).json({ success: false, error: "Camera not found" });
  }

  try {
    const { pan, zoom, rotate } = req.body;

    if (pan?.x == null || pan?.y == null || zoom == null || rotate?.azimuth == null
                                                         || rotate?.elevation == null) {
      return res.status(400).json({ success: false, error: "Camera state missing." });
    }

    camera.updateState(Number(pan.x), Number(pan.y), Number(zoom),
                       Number(rotate.azimuth), Number(rotate.elevation));

    res.json({ success: true, message: "Camera state updated." });
  } catch (error) {
    console.error("Camera update failed:", error);
    res.status(500).json({ success: false, error: (error as Error).message });
  }
});

/**
 * Serve the rendered frame for a camera:
 *   GET /:cameraId/output.jpeg
 *
 * Curl test:
 * curl http://localhost:4000/camera/1/output.jpeg
 */
router.get(`/:cameraId/${Camera.PRIVATE_FILE}`, (req, res) => {
  const cameraId = Number(req.params.cameraId);
  const camera = cameraManager.getCamera(cameraId);
  if (!camera) {
    return res.status(404).json({ success: false, error: "Camera not found" });
  }

  if (!fs.existsSync(camera.outputPath)) {
    return res.status(404).json({ success: false, error: `${Camera.PRIVATE_FILE} not found` });
  }

  // Prevent browser caching so the client always gets the latest frame
  res.set({
    "Cache-Control": "no-store",
    Pragma: "no-cache",
    Expires: "0",
  });

  res.sendFile(path.resolve(camera.outputPath));
});

/**
 * Launch (or relaunch) a camera's render process. This exists as a backup
 * for the client to bring the render process back up if it goes down — the
 * default camera is already created and launched automatically at server
 * startup (see CameraManager.init()).
 * Example curl cmd:
 * curl -X POST http://localhost:4000/camera/1/launch
 */
router.post("/:cameraId/launch", (req, res) => {
  const cameraId = Number(req.params.cameraId);
  const camera = cameraManager.getCamera(cameraId);
  if (!camera) {
    return res.status(404).json({ success: false, error: "Camera not found" });
  }

  try {
    cameraManager.launchCamera(cameraId);
    res.json({ success: true, message: "Camera launch started." });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * Delete a camera:
 * Example curl cmd:
 * curl -X DELETE http://localhost:4000/camera/1
 */
router.delete("/:cameraId", (req, res) => {
  const cameraId = Number(req.params.cameraId);
  const deleted = cameraManager.deleteCamera(cameraId);
  if (!deleted) {
    return res.status(404).json({ success: false, error: "Camera not found" });
  }

  res.json({ success: true, message: "Camera deleted successfully", cameraId });
});

export default router;
