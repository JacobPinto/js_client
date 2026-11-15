import express from "express";
import fs, { existsSync, mkdirSync } from "fs";
import path from "path";

import { Block, BlockData } from "./block.js";
import { IdCounter } from "../idCounter.js";
import { Serializable, expect } from "../base/serializable.js";

export interface GridData {
  id: number;
  blocks: BlockData[];
}


const router = express.Router();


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

  get blockCount() {
    return this._blocks.size;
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

  serialize(): GridData {
    return { id: this._id, blocks: Array.from(this._blocks.values(), (b) => b.serialize()) };
  }
}

export class GridManager implements Serializable<GridData[]> {
  private _parentFolder: string;
  private _privateFolder: string = "grid";
  private _grids: Map<number, CartesianGrid> = new Map();
  // Ids are scoped to this manager, so every simulation numbers its grids and blocks from 1
  readonly ids = new IdCounter();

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

  serialize(): GridData[] {
    return Array.from(this._grids.values(), (g) => g.serialize());
  }

  deserialize(data: GridData[]): void {
    expect(Array.isArray(data), "grids");
    const restored = new Map<number, CartesianGrid>();
    for (const g of data) {
      expect(Number.isInteger(g?.id) && Array.isArray(g.blocks), "grid entry");
      this.createGrid(g.id);
      const grid = this._grids.get(g.id)!;
      for (const b of g.blocks) grid.addBlock(Block.deserialize(b));
      restored.set(g.id, grid);
    }
    this._grids = restored;
    this.ids.sync("grid", [...restored.keys()]);
    this.ids.sync("block", data.flatMap((g) => g.blocks.map((b) => b.id)));
  }
}

//-------------------------------------------------------------------------------------------------
// Routes
//-------------------------------------------------------------------------------------------------

router.get("/", (req, res) => {
  res.json(req.simulation.gridManager.serialize());
});

/**
 * Create Grid
 * Example curl cmd:
 * curl -X POST http://localhost:4000/simulation/<sim id>/grid
 */
router.post("/", (req, res) => {
  try {
    const gridId = req.simulation.gridManager.ids.next("grid");
    req.simulation.gridManager.createGrid(gridId);
    const grid = req.simulation.gridManager.getGrid(gridId);
    if (!grid) {
      throw new Error("Failed to create grid");
    }

    res.json({ success: true, message: "Grid created successfully", gridId });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * Create Block
 * Example curl cmd:
 * curl -X POST http://localhost:4000/simulation/<sim id>/grid/<grid id>/block -H "Content-Type: application/json" -d '{"nb_points": [10,10], "start_coords": [0,0], "end_coords": [1,1]}'
 */
router.post("/:gridId/block", (req, res) => {
  try {
    const gridId = Number(req.params.gridId);
    const grid = req.simulation.gridManager.getGrid(gridId);
    if (!grid) {
      return res.status(404).json({ error: "Grid not found" });
    }

    const blockId = req.simulation.gridManager.ids.next("block");
    const { nbPoints, startCoords, endCoords } = req.body;

    const block = new Block(blockId, nbPoints, startCoords, endCoords);
    grid.addBlock(block);

    res.json({ success: true, message: "Block created successfully", blockId });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * Get Number of Blocks in a Grid
 * Example curl cmd:
 * curl -X GET http://localhost:4000/simulation/<sim id>/grid/<grid id>/numberOfBlocks
 */
router.get("/:gridId/numberOfBlocks", (req, res) => {
  const gridId = Number(req.params.gridId);
  const grid = req.simulation.gridManager.getGrid(gridId);
  if (!grid) {
    return res.status(404).json({ error: "Grid not found" });
  }

  const numberOfBlocks = grid.blockCount;
  res.json({ success: true, numberOfBlocks });
});

/**
 * Delete Block
 * Example curl cmd:
 * curl -X DELETE http://localhost:4000/simulation/<sim id>/grid/<grid id>/block/<block id>
 */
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

/**
 * Delete Grid
 * Example curl cmd:
 * curl -X DELETE http://localhost:4000/simulation/<sim id>/grid/<grid id>
 */
router.delete("/:gridId", (req, res) => {
  const gridId = Number(req.params.gridId);
  const deleted = req.simulation.gridManager.deleteGrid(gridId);
  if (!deleted) {
    return res.status(404).json({ error: "Grid not found" });
  }

  res.json({ success: true, message: "Grid deleted successfully", gridId });
});

export default router;