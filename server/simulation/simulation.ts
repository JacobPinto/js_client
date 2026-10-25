import express from "express";
import path from "path";
import fs, { existsSync, mkdirSync } from "fs";
import type { Request, Response, NextFunction } from "express";

import { GeometryManager } from "../geometry/geometry.js";
import { GridManager } from "../grid/grid.js";
import { LBSolverManager } from "../lbSolver/lbSolver.js";
import { idCounter } from "../idCounter.js";
import { ServerConfig } from "../serverConfig.js";

const router = express.Router();


export class Simulation
{
  private _id: number;
  private _name?: string;
  private _description?: string;
  private _privateFolder: string;

  private _geometryManager: GeometryManager;
  private _gridManager: GridManager;
  private _lbSolverManager: LBSolverManager;

  constructor(id: number, privateFolder: string, name?: string, description?: string) {
    this._id = id;
    this._privateFolder = privateFolder;
    this._name = name;
    this._description = description;

    this._geometryManager = new GeometryManager(privateFolder);
    this._gridManager = new GridManager(privateFolder);
    this._lbSolverManager = new LBSolverManager(privateFolder);
  }

  get id() { return this._id; }
  get privateFolder() { return this._privateFolder; }
  get name() { return this._name; }
  get description() { return this._description; }
  get geometryManager() { return this._geometryManager; }
  get gridManager() { return this._gridManager; }
  get lbSolverManager() { return this._lbSolverManager; }
}

class SimulationManager
{
  private _privateFolder: string = "simulation";
  private _simulations: Map<number, Simulation> = new Map();

  createSimulation(id: number, name?: string, description?: string): Simulation {

    const privateFolder = path.join(ServerConfig.workdir, this._privateFolder, id.toString());
    
    if (!existsSync(privateFolder)) {
      mkdirSync(privateFolder, { recursive: true });
    }

    console.log(`Created simulation ${id} and its folder at ${privateFolder}`);

    const simulation = new Simulation(id, privateFolder, name, description);
    this._simulations.set(id, simulation);
    return simulation;
  }

  getSimulation(id: number): Simulation | undefined {
    return this._simulations.get(id);
  }

  deleteSimulation(id: number): boolean {
    const simulation = this._simulations.get(id);
    if (!simulation) return false;

    if (existsSync(simulation.privateFolder)) {
      fs.rmSync(simulation.privateFolder, { recursive: true, force: true });
    }

    return this._simulations.delete(id);
  }
}

export const simulationManager = new SimulationManager();

/**
 * resolves Simulation from the request id from the URL
 * Attaches the resolved Simulation object to req.simulation for downstream handlers
 * which are typically other router handlers mounted beneath this middleware.
 */
export function resolveSimulation(req: Request, res: Response, next: NextFunction) {
  const simulation = simulationManager.getSimulation(Number(req.params.simId));
  if (!simulation) {
    return res.status(404).json({ message: "Simulation not found" });
  }
  req.simulation = simulation;
  next();
}


//-------------------------------------------------------------------------------------------------
// Routes
//-------------------------------------------------------------------------------------------------

/** 
 * Create Simulation
 * Example curl cmd:
 * curl -X POST http://localhost:4000/simulation -H "Content-Type: application/json" -d '{"name": "Test Simulation", "description": "This is a test simulation"}'
 */
// BUG: if I send a request like this curl -X POST http://localhost:4000/simulation then the simulation
// folder is created but the simulation object is not fully created because name and description are
// undefined. This a phantom resource is created on the disk. We need to avoid creating any folders until
// we have validated the input.
router.post("/", (req, res) => {
  const id = idCounter.next("simulation");
  const { name, description } = req.body;
  const simulation = simulationManager.createSimulation(id, name, description);
  res.status(201).json( {success: true, message: "Simulation created successfully", id: id} );
});

// Select Simulation
router.get("/:id", (req, res) => {
  const { id } = req.params;
  const simulation = simulationManager.getSimulation(Number(id));
  if (simulation) {
    res.status(200).json(simulation);
  } else {
    res.status(404).json({ message: "Simulation not found" });
  }
});

/**
 * Delete Simulation
 * Example curl cmd:
 * curl -X DELETE http://localhost:4000/simulation/<sim id>
 */
router.delete("/:id", (req, res) => {
  const { id } = req.params;
  const simulation = simulationManager.getSimulation(Number(id));
  if (!simulation) {
    return res.status(404).json({ message: "Simulation not found" });
  }
  simulationManager.deleteSimulation(Number(id));
  res.status(200).json({ message: "Simulation deleted successfully" });
});

export default router;
