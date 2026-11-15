import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";

import { IdCounter } from "../idCounter.js";
import { Serializable, expect } from "../base/serializable.js";

export interface GeometryData {
  id: number;
  createdAt: string;
  files: { id: number; name: string }[];
}


const router = express.Router();
const upload = multer({ dest: "uploads/" });


class Geometry {
  private _id: number;
  private _createdAt: Date;
  private _privateFolder: string;
  private _files: Map<number, string> = new Map();

  constructor(id: number, privateFolder: string, createdAt: Date = new Date()) {
    this._id = id;
    this._createdAt = createdAt;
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

  get files(): Map<number, string> {
    return this._files;
  }

  addFile(id: number, fileName: string) {
    this._files.set(id, fileName);
  }

  serialize(): GeometryData {
    return {
      id: this._id,
      createdAt: this._createdAt.toISOString(),
      files: Array.from(this._files, ([id, name]) => ({ id, name })),
    };
  }
}

export class GeometryManager implements Serializable<GeometryData[]> {
  private _parentFolder: string;
  private _privateFolder: string = "geometry";
  private _geometries: Map<number, Geometry> = new Map();
  // Ids are scoped to this manager, so every simulation numbers its geometries and files from 1
  readonly ids = new IdCounter();

  constructor(parentFolder: string) {
    this._parentFolder = parentFolder;
  }

  getGeometry(id: number) {
    return this._geometries.get(id);
  }

  createGeometry(id: number, createdAt?: Date) {
    const privateFolder = path.join(this._parentFolder, this._privateFolder, id.toString());

    const geometry = new Geometry(id, privateFolder, createdAt);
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

  serialize(): GeometryData[] {
    return Array.from(this._geometries.values(), (g) => g.serialize());
  }

  deserialize(data: GeometryData[]): void {
    expect(Array.isArray(data), "geometries");
    this._geometries.clear();
    for (const g of data) {
      const createdAt = new Date(g?.createdAt);
      expect(Number.isInteger(g?.id) && !isNaN(createdAt.getTime()) && Array.isArray(g.files), "geometry entry");
      this.createGeometry(g.id, createdAt);
      const geometry = this._geometries.get(g.id)!;
      for (const f of g.files) {
        expect(Number.isInteger(f?.id) && typeof f.name === "string", "geometry file entry");
        geometry.addFile(f.id, path.basename(f.name));
      }
    }
    this.ids.sync("geometry", [...this._geometries.keys()]);
    this.ids.sync("file", data.flatMap((g) => g.files.map((f) => f.id)));
  }
}

//-------------------------------------------------------------------------------------------------
// Routes
//-------------------------------------------------------------------------------------------------

router.get("/", (req, res) => {
  res.json(req.simulation.geometryManager.serialize());
});

// Create a geometry
router.post("/", (req, res) => {
  try {
    const geometryId = req.simulation.geometryManager.ids.next("geometry");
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
      return res.status(404).json({error: "Geometry not found"});
    }

    if (!req.file) {
      return res.status(400).json({error: "No file was uploaded"});
    }

    const geometryFolder = geometry.privateFolder
    const finalPath = path.join(geometryFolder, req.file.originalname);

    fs.copyFileSync(req.file.path, finalPath);
    fs.unlinkSync(req.file.path);

    const fileId = req.simulation.geometryManager.ids.next("file");
    geometry.addFile(fileId, req.file.originalname);

    console.log(`[Geometry] Loaded ${req.file.originalname} (id=${id})`);

    res.json({success: true, id, fileId, geometryName: req.file.originalname});

  } catch (err: any) {
    console.error(err);

    res.status(500).json({error: err.message});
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