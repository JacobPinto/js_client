import express from "express";
import type { Request, Response, NextFunction } from "express";
import { GeometryManager } from "../geometry/geometry.js";
import { GridManager } from "../grid/grid.js";
import { LBSolverManager } from "../lbSolver/lbSolver.js";

const router = express.Router();

export class Simulation
{
  private _id: number;
  private _name: string;
  private _description: string;

  private _geometryManager: GeometryManager;
  private _gridManager: GridManager;
  private _lbSolverManager: LBSolverManager;

  constructor(id: number, name: string, description: string) {
    this._id = id;
    this._name = name;
    this._description = description;

    this._geometryManager = new GeometryManager();
    this._gridManager = new GridManager();
    this._lbSolverManager = new LBSolverManager();

    // seed each manager from the shared on-disk state, same as the old module singletons did
    this._geometryManager.loadFromFile();
    this._gridManager.loadFromFile();
    this._lbSolverManager.loadFromFile();
  }

  get id() { return this._id; }
  get name() { return this._name; }
  get description() { return this._description; }
  get geometryManager() { return this._geometryManager; }
  get gridManager() { return this._gridManager; }
  get lbSolverManager() { return this._lbSolverManager; }
}

class SimulationManager
{
  private _simulations: Simulation[] = [];

  createSimulation(id: number, name: string, description: string): Simulation {
    const simulation = new Simulation(id, name, description);
    this._simulations.push(simulation);
    return simulation;
  }

  getSimulation(id: number): Simulation | undefined {
    return this._simulations.find(sim => sim.id === id);
  }
}

export const simulationManager = new SimulationManager();

// resolves :simId from the URL into req.simulation for any router mounted beneath it
export function resolveSimulation(req: Request, res: Response, next: NextFunction) {
  const simulation = simulationManager.getSimulation(Number(req.params.simId));
  if (!simulation) {
    return res.status(404).json({ message: "Simulation not found" });
  }
  req.simulation = simulation;
  next();
}

/* =========================
   ROUTES
========================= */

// Create Simulation
router.post("/", (req, res) => {
  const { id, name, description } = req.body;
  const simulation = simulationManager.createSimulation(id, name, description);
  res.status(201).json(simulation);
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

export default router;
