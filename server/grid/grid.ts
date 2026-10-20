import express from "express";
import fs, { existsSync, mkdirSync } from "fs";
import path from "path";

import { idCounter } from "../idCounter.js";

const router = express.Router();
// #TBD 
// Client server/sided object.
// 1.every CSO has a id.
// 2.all the members of the cso are private expect constructor and getter. to control the state of the CSO tightly
// 2.a the state of the CSO is mostly controlled by the endpoints.
// 3. every CSO on the server side needs to be owned by a manager object.
// Client side
// communication interface between GUi and server
// it must contain an unique id which matches the server side

class Block {
  private _blockId: number; // #TBD auto generated unique id for the block
  private _nb_points: number[]; // dynamic array for one, two, or three dimensions
  private _start_coords: number[]; // dynamic array for one, two, or three dimensions
  private _end_coords: number[]; // dynamic array for one, two, or three dimensions

  constructor(
    blockId: number,
    nb_points: number[],
    start_coords: number[],
    end_coords: number[]
  ) {
    this._blockId = blockId;
    this._nb_points = nb_points;
    this._start_coords = start_coords;
    this._end_coords = end_coords;
  }

  get blockId() {
    return this._blockId;
  }
}


// Grid class is a collection of blocks.
class Cartesion_Grid {
  private _gridId: number;
  private _privateFolder: string;
  private _blocks: Map<number, Block> = new Map();

  constructor(gridId: number, privateFolder: string) {
    this._gridId = gridId;
    this._privateFolder = privateFolder;
  }

  get id() {
    return this._gridId;
  }

  get privateFolder() {
    return this._privateFolder;
  }

  get blocks() {
    return this._blocks;
  }

  addBlock(block: Block) {
    if (this._blocks.has(block.blockId)) {
      throw new Error("Block ID already exists");
    }
    this._blocks.set(block.blockId, block);
  }

  removeBlock(blockId: number) {
    return this._blocks.delete(blockId);
  }
}

export class GridManager {
  private _parentFolder: string;
  private _privateFolder: string = "Grid";
  private _grids: Map<number, Cartesion_Grid> = new Map();

  constructor(parentFolder: string) {
    this._parentFolder = parentFolder;
  }

  getGrid(gridId: number) {
    return this._grids.get(gridId);
  }

  createGrid(gridId: number) {
    const privateFolder = path.join(this._parentFolder, this._privateFolder, gridId.toString());

    const grid = new Cartesion_Grid(gridId, privateFolder);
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