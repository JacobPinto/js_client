import express from "express";
import { GeometryManager, geometryManager } from "../geometry/geometry.js";
import geometryRouter from "../geometry/geometry.js";
import { GridManager, gridManager } from "../grid/grid.js";
import gridRouter from "../grid/grid.js";
import { LBSolverManager, solverManager } from "../lbSolver/lbSolver.js";
import LBSolverRouter from "../lbSolver/lbSolver.js";

const router = express.Router();

export const DEFAULT_SIMULATION_ID = 1;

export class Simulation {
  private _geometryManager: GeometryManager;
  private _gridManager: GridManager;
  private _lbSolverManager: LBSolverManager;

  constructor(
    private _id: number,
    private _name: string,
    geometry: GeometryManager,
    grid: GridManager,
    lbSolver: LBSolverManager,
  ) {
    this._geometryManager = geometry;
    this._gridManager = grid;
    this._lbSolverManager = lbSolver;
  }

  get id(): number {
    return this._id;
  }

  get name(): string {
    return this._name;
  }

  get geometryManager(): GeometryManager {
    return this._geometryManager;
  }

  get gridManager(): GridManager {
    return this._gridManager;
  }

  get lbSolverManager(): LBSolverManager {
    return this._lbSolverManager;
  }

  rename(name: string): void {
    if (!name.trim()) {
      throw new Error("Simulation name cannot be empty");
    }

    this._name = name.trim();
  }

  toJSON() {
    return {
      id: this._id,
      name: this._name,
      geometry: this._geometryManager.toJSON(),
      cartesian_grid: this._gridManager.toJSON(),
      lb_solver: this._lbSolverManager.toJSON(),
    };
  }
}


export class SimulationManager {
  private _defaultSimulation = new Simulation(
    DEFAULT_SIMULATION_ID,
    "Default Simulation",
    geometryManager,
    gridManager,
    solverManager,
  );

  getById(id: number): Simulation | undefined {
    return id === DEFAULT_SIMULATION_ID
      ? this._defaultSimulation
      : undefined;
  }

  toJSON() {
    return this._defaultSimulation.toJSON();
  }
}

export const simulationManager = new SimulationManager();

router.get("/", (_req, res) => {
  res.json(simulationManager.toJSON());
});

router.use("/:simulationId", (req, res, next) => {
  const simulationId = Number(req.params.simulationId);
  if (!Number.isInteger(simulationId) || !simulationManager.getById(simulationId)) {
    return res.status(404).json({ error: "Simulation not found" });
  }
  next();
});

router.get("/:simulationId", (req, res) => {
  const simulation = simulationManager.getById(Number(req.params.simulationId));
  if (!simulation) return res.status(404).json({ error: "Simulation not found" });
  res.json(simulation.toJSON());
});

router.use("/:simulationId/geometry", geometryRouter);
router.use("/:simulationId/grid", gridRouter);
router.use("/:simulationId/lbsolver", LBSolverRouter);

export default router;
