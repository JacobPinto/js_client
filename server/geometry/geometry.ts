import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";

import { idCounter } from "../idCounter.js";
import jsonWriter from "../base/jsonWriter.js";

const router = express.Router();
const upload = multer({ dest: "uploads/" });


class GeometryInfo {
  private _id: number;
  private _createdAt: Date;
  private _privateFolder: string;

  constructor(id: number, privateFolder: string) {
    this._id = id;
    this._createdAt = new Date();
    this._privateFolder = privateFolder;
  }

  get id(): number {
    return this._id;
  }

  get privateFolder(): string {
    return this._privateFolder;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  toJSON() {
    return {
      id: this._id,
      private_folder: `./${this._privateFolder}`
    };
  }

  write() {
    jsonWriter.postMessage({ type: "arrayMerge", arrayKey: "geometry", idField: "id",
                            id: this._id, data: this.toJSON(), filePath: this._privateFolder });
  }
}

export class GeometryManager {
  private _parentFolder: string;
  private _privateFolder: string = "Geometry";
  private _geometries: Map<number, GeometryInfo> = new Map();

  constructor(parentFolder: string) {
    this._parentFolder = parentFolder;
  }

  getGeometry(id: number) {
    return this._geometries.get(id);
  }

  createGeometry(id: number) {
    const privateFolder = path.join(this._parentFolder, this._privateFolder, id.toString());

    const geometry = new GeometryInfo(id, privateFolder);
    this._geometries.set(geometry.id, geometry);

    if (!fs.existsSync(privateFolder)) {
      fs.mkdirSync(privateFolder, { recursive: true });
    }

    console.log(`Created geometry ${id} and its folder at ${privateFolder}`);
  }

  deleteGeometry(id: number) {
    const geometry = this._geometries.get(id);
    if (!geometry) return false;

    if (fs.existsSync(geometry.privateFolder)) {
      fs.rmSync(geometry.privateFolder, { recursive: true, force: true });
    }

    return this._geometries.delete(id);
  }

  deleteFile(id: number, fileName: string) {
    const geometry = this._geometries.get(id);
    if (!geometry) return false;

    // Guard against path traversal via the file name
    const safeFileName = path.basename(fileName);
    const filePath = path.join(geometry.privateFolder, safeFileName);

    if (!fs.existsSync(filePath)) return false;

    fs.unlinkSync(filePath);
    return true;
  }
}

//-------------------------------------------------------------------------------------------------
// Routes
//-------------------------------------------------------------------------------------------------

// Create a geometry
router.post("/", (req, res) => {
  try {
    const geometryId = idCounter.next("geometry");
    req.simulation.geometryManager.createGeometry(geometryId);
    const geometry = req.simulation.geometryManager.getGeometry(geometryId);

    if (!geometry) {
      throw new Error("Failed to create geometry");
    }

    res.json({ success: true, geometryId, geometry });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Upload files
router.post("/:id/loadfile", upload.single("file"), (req: any, res) => {
  try {
    const id = Number(req.params.id);
    const geometry = req.simulation.geometryManager.getGeometry(id);
    if (!geometry) {
      return res.status(404).json({
        error: "Geometry not found"
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: "No file uploaded"
      });
    }

    const geometryFolder = geometry.privateFolder
    const finalPath = path.join(geometryFolder,req.file.originalname);

    fs.copyFileSync(req.file.path, finalPath);
    fs.unlinkSync(req.file.path);

    console.log(`[Geometry] Loaded ${req.file.originalname} (id=${id})`);

    res.json({success: true, id, geometryName: req.file.originalname});

  } catch (err: any) {
    console.error(err);

    res.status(500).json({
        error: err.message
      });
  }
});

// Delete files
router.delete("/:id/loadfile/:fileName", (req, res) => {
  const id = Number(req.params.id);
  const deleted = req.simulation.geometryManager.deleteFile(id, req.params.fileName);
  if (!deleted) {
    return res.status(404).json({ error: "File not found" });
  }

  res.json({ success: true, message: "File deleted successfully", id });
});

// Delete geometry
router.delete("/:id", (req, res) => {
  const id = Number(req.params.id);
  const deleted = req.simulation.geometryManager.deleteGeometry(id);
  if (!deleted) {
    return res.status(404).json({ error: "Geometry not found" });
  }

  res.json({ success: true, message: "Geometry deleted successfully", id });
});

export default router;