import express from "express";
import fs, { existsSync, mkdirSync } from "fs";
import path from "path";

import { idCounter } from "../idCounter.js";

const router = express.Router();


class Block {
  private _id: number;
  private _nbPoints: number[];
  private _startCoords: number[];
  private _endCoords: number[];

  constructor(
    blockId: number,
    nb_points: number[],
    start_coords: number[],
    end_coords: number[]
  ) {
    this._id = blockId;
    this._nbPoints = nb_points;
    this._startCoords = start_coords;
    this._endCoords = end_coords;
  }

  get id() {
    return this._id;
  }
}


// Cartesia Grid is a collection of blocks.
class CartesianGrid {
  private _id: number;
  private _privateFolder: string;
  private _blocks: Map<number, Block> = new Map();

  constructor(gridId: number, privateFolder: string) {
    this._id = gridId;
    this._privateFolder = privateFolder;
  }

  get id() {
    return this._id;
  }

  get privateFolder() {
    return this._privateFolder;
  }

  get blocks() {
    return this._blocks;
  }

  addBlock(block: Block) {
    if (this._blocks.has(block.id)) {
      throw new Error("Block ID already exists");
    }
    this._blocks.set(block.id, block);
  }

  removeBlock(blockId: number) {
    return this._blocks.delete(blockId);
  }
}

export class GridManager {
  private _parentFolder: string;
  private _privateFolder: string = "grid";
  private _grids: Map<number, CartesianGrid> = new Map();

  constructor(parentFolder: string) {
    this._parentFolder = parentFolder;
  }

  getGrid(gridId: number) {
    return this._grids.get(gridId);
  }

  createGrid(gridId: number) {
    const privateFolder = path.join(this._parentFolder, this._privateFolder, gridId.toString());

    const grid = new CartesianGrid(gridId, privateFolder);
    this._grids.set(gridId, grid);

    if (!existsSync(privateFolder)) {
      mkdirSync(privateFolder, { recursive: true });
    }

    console.log(`Created grid ${gridId} and its folder at ${privateFolder}`);
  }

  deleteGrid(gridId: number) {
    const grid = this._grids.get(gridId);
    if (!grid) return false;

    if (existsSync(grid.privateFolder)) {
      fs.rmSync(grid.privateFolder, { recursive: true, force: true });
    }

    return this._grids.delete(gridId);
  }
}

//-------------------------------------------------------------------------------------------------
// Routes
//-------------------------------------------------------------------------------------------------

// Create Grid
router.post("/", (req, res) => {
  try {
    const gridId = idCounter.next("grid");
    req.simulation.gridManager.createGrid(gridId);
    const grid = req.simulation.gridManager.getGrid(gridId);
    if (!grid) {
      throw new Error("Failed to create grid");
    }

    res.json({ success: true, gridId, grid });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Create Block
router.post("/:gridId/block", (req, res) => {
  try {
    const gridId = Number(req.params.gridId);
    const grid = req.simulation.gridManager.getGrid(gridId);
    if (!grid) {
      return res.status(404).json({ error: "Grid not found" });
    }

    const blockId = idCounter.next("block");
    const { nb_points, start_coords, end_coords } = req.body;

    const block = new Block(blockId, nb_points, start_coords, end_coords);
    grid.addBlock(block);

    res.json({ success: true, blockId, block });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Delete Block
router.delete("/:gridId/block/:blockId", (req, res) => {
  const gridId = Number(req.params.gridId);
  const blockId = Number(req.params.blockId);

  const grid = req.simulation.gridManager.getGrid(gridId);
  if (!grid) {
    return res.status(404).json({ error: "Grid not found" });
  }

  const deleted = grid.removeBlock(blockId);
  if (!deleted) {
    return res.status(404).json({ error: "Block not found" });
  }

  res.json({ success: true, message: "Block deleted successfully", blockId });
});

// Delete Grid
router.delete("/:gridId", (req, res) => {
  const gridId = Number(req.params.gridId);
  const deleted = req.simulation.gridManager.deleteGrid(gridId);
  if (!deleted) {
    return res.status(404).json({ error: "Grid not found" });
  }

  res.json({ success: true, message: "Grid deleted successfully", gridId });
});

export default router;