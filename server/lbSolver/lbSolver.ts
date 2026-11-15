import express from "express";
import fs, { existsSync, mkdirSync } from "fs";
import path from "path";
import { EventEmitter } from "events";

import { IdCounter } from "../idCounter.js";
import { toVector } from "../utils.js";
import { BoundaryConditionBase, BoundaryType, BoundaryConditionFactory, BoundaryConditionData } from "./boundaryConditions.js";
import { InitialConditions, InitialConditionsData } from "./initialConditions.js";
import { BinaryDetails } from "../binary/binaryDetails.js";
import { Serializable, expect } from "../base/serializable.js";

export interface LBSolverData {
  id: number;
  eqnStr: string | null;
  run: { iterationCount: number } | null;
  initialConditions: InitialConditionsData | null;
  boundaryConditions: BoundaryConditionData[];
}


const router = express.Router();


// class for Run
class Run {
  private _iterationCount: number;

  constructor(iterationCount: number) {
    this._iterationCount = iterationCount;
  }
  get iterationCount() {
    return this._iterationCount;
  }
}


class LBSolver {

  // "Talos" / ["solver", "lbm"] are specific to LBSolver — future solver
  // types will construct their own BinaryDetails with their own values.
  private static readonly _solverDetails: BinaryDetails = new BinaryDetails("LB", "lb", "Talos", ["solver", "lbm"]);

  private _lbId: number;
  private _privateFolder: string;
  private _eqnStr: string | null = null;
  private _run: Run | null = null;
  private _initialConditions: InitialConditions | null = null;
  private _boundaryConditions: Map<number, BoundaryConditionBase> = new Map();

  constructor(lbId: number, privateFolder: string) {
    this._lbId = lbId;
    this._privateFolder = privateFolder;
  }

  get id() {
    return this._lbId;
  }

  get privateFolder() {
    return this._privateFolder;
  }

  get solverDetails(): BinaryDetails {
    return LBSolver._solverDetails;
  }

  setEquation(eqn: string) {
    this._eqnStr = eqn;
  }

  setInitialConditions(velocity: number, viscosity: number) {
    this._initialConditions = new InitialConditions(velocity, viscosity);
  }

  setRun(iterationCount: number) {
    this._run = new Run(iterationCount);
  }

  update(data: {
    eqn_str?: string;
    initial_conditions?: { velocity?: number; viscosity?: number };
    run?: { iteration_count?: number };
  }) {
    if (typeof data.eqn_str === "string") {
      this.setEquation(data.eqn_str);
    }

    if (data.initial_conditions) {
      const { velocity, viscosity } = data.initial_conditions;
      if (typeof velocity === "number" && typeof viscosity === "number") {
        this.setInitialConditions(velocity, viscosity);
      }
    }

    if (data.run && typeof data.run.iteration_count === "number") {
      this.setRun(data.run.iteration_count);
    }
  }

  addBoundaryCondition(bc: BoundaryConditionBase) {
    this._boundaryConditions.set(bc.bcId, bc);
  }

  updateBoundaryCondition(bc: BoundaryConditionBase) {
    if (!this._boundaryConditions.has(bc.bcId)) {
      throw new Error(`Boundary condition ${bc.bcId} not found`);
    }
    this._boundaryConditions.set(bc.bcId, bc);
  }

  deleteBoundaryCondition(bcId: number) {
    return this._boundaryConditions.delete(bcId);
  }

  write() {
    return this.serialize();
  }

  toJSON() {
    return this.serialize();
  }

  reset() {
    this._eqnStr = null;
    this._initialConditions = null;
    this._run = null;
    this._boundaryConditions = new Map();
  }

  get eqnStr() {
    return this._eqnStr;
  }

  get initialConditions() {
    return this._initialConditions;
  }

  get run() {
    return this._run;
  }

  get boundaryConditions() {
    return this._boundaryConditions;
  }

  serialize(): LBSolverData {
    return {
      id: this._lbId,
      eqnStr: this._eqnStr,
      run: this._run ? { iterationCount: this._run.iterationCount } : null,
      initialConditions: this._initialConditions ? this._initialConditions.serialize() : null,
      boundaryConditions: Array.from(this._boundaryConditions.values(), (bc) => bc.serialize()),
    };
  }

  restore(data: LBSolverData) {
    expect(data.eqnStr === null || typeof data.eqnStr === "string", "solver eqnStr");
    expect(data.run === null || Number.isFinite(data.run?.iterationCount), "solver run");
    expect(Array.isArray(data.boundaryConditions), "solver boundaryConditions");
    this.reset();
    this._eqnStr = data.eqnStr;
    this._run = data.run ? new Run(data.run.iterationCount) : null;
    this._initialConditions = data.initialConditions ? InitialConditions.deserialize(data.initialConditions) : null;
    for (const bc of data.boundaryConditions) {
      this.addBoundaryCondition(BoundaryConditionFactory.deserialize(bc));
    }
  }
}


/** Events emitted by LBSolverManager over the lifetime of its solvers. */
export interface LBSolverManagerEvents {
  LBSolverManager_createSolver: [id: number];
  LBSolver_deleteSolver: [id: number];
}

export class LBSolverManager extends EventEmitter<LBSolverManagerEvents> implements Serializable<LBSolverData[]> {
  private _parentFolder: string;
  private _privateSolverFolder: string = "lb";
  private _solvers: Map<number, LBSolver> = new Map();
  readonly ids = new IdCounter();

  constructor(parentFolder : string) {
    super();
    this._parentFolder = parentFolder;
  }

  getSolver(id: number) {
    return this._solvers.get(id);
  }

  createSolver(id: number) {

    // Create a unique folder for each solver based on its ID
    const privateSolverFolder = path.join(this._parentFolder, this._privateSolverFolder, id.toString());

    const solver = new LBSolver(id, privateSolverFolder);
    this._solvers.set(id, solver);

    if (!existsSync(privateSolverFolder)) {
      mkdirSync(privateSolverFolder, { recursive: true });
    }

    console.log(`Created solver ${id} and its folder at ${privateSolverFolder}`);

    this.emit("LBSolverManager_createSolver", id);
  }

  deleteSolver(id: number) {
    const solver = this._solvers.get(id);
    if (!solver) return false;

    const privateSolverFolder = solver.privateFolder;
    if (existsSync(privateSolverFolder)) {
      fs.rmSync(privateSolverFolder, { recursive: true, force: true });
    }

    const deleted = this._solvers.delete(id);
    if (deleted) {
      this.emit("LBSolver_deleteSolver", id);
    }
    return deleted;
  }

  serialize(): LBSolverData[] {
    return Array.from(this._solvers.values(), (s) => s.serialize());
  }

  deserialize(data: LBSolverData[]): void {
    expect(Array.isArray(data), "solvers");
    this._solvers.clear();
    for (const s of data) {
      expect(Number.isInteger(s?.id), "solver id");
      this.createSolver(s.id);
      this._solvers.get(s.id)!.restore(s);
    }
    this.ids.sync("lbSolver", [...this._solvers.keys()]);
    this.ids.sync("boundaryCondition", data.flatMap((s) => s.boundaryConditions.map((b) => b.id)));
  }
}

//-------------------------------------------------------------------------------------------------
// Routes
//-------------------------------------------------------------------------------------------------

router.get("/", (req, res) => {
  res.json(req.simulation.lbSolverManager.serialize());
});

/**
 * Create a solver:
 * Example curl request:
 * curl -X POST http://localhost:4000/simulation/1/lbSolver
 */
router.post("/", (req, res) => {
  try {
    const lbId = req.simulation.lbSolverManager.ids.next("lbSolver");
    req.simulation.lbSolverManager.createSolver(lbId);
    const solver = req.simulation.lbSolverManager.getSolver(lbId);

    if (!solver) {
      throw new Error("Failed to create solver");
    }

    res.json({ success: true, lbId, solver });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Set the equation structure
router.post("/:lbId/eqn_str", (req, res) => {
  const lbId = Number(req.params.lbId);
  const solver = req.simulation.lbSolverManager.getSolver(lbId);
  if (!solver) {
    return res.status(404).json({error: "Solver not found"});
  }

  solver.setEquation(req.body.eqn_str);

  res.json({ success: true, message: "Equation structure set successfully", id: lbId });
});

// Set the initial conditions
router.post("/:lbId/initial_conditions", (req, res) => {
  const lbId = Number(req.params.lbId);
  const solver = req.simulation.lbSolverManager.getSolver(lbId);
  if (!solver) {
    return res.status(404).json({error: "Solver not found"});
  }

  const { velocity, viscosity } = req.body;
  solver.setInitialConditions(velocity, viscosity);

  res.json({ success: true, message: "Initial conditions set successfully", id: lbId });
});

// Add a boundary condition
router.post("/:lbId/boundary_condition", (req, res) => {
  const lbId = Number(req.params.lbId);
  const solver = req.simulation.lbSolverManager.getSolver(lbId);

  if (!solver) {
    return res.status(404).json({error: "Solver not found"});
  }

  const { type } = req.body;
  const data = req.body.data ? toVector(req.body.data) : undefined;
  const norm = req.body.norm ? toVector(req.body.norm) : [0];
  const bcId = req.simulation.lbSolverManager.ids.next("boundaryCondition");
  const bc = BoundaryConditionFactory.create(type, bcId, data, norm);

  solver.addBoundaryCondition(bc);

  res.json({ success: true, message: "Boundary condition created successfully", bcId: bcId });
});

// Delete a boundary condition
router.delete("/:lbId/boundary_condition/:bcId", (req, res) => {
  const lbId = Number(req.params.lbId);
  const bcId = Number(req.params.bcId);
  const solver = req.simulation.lbSolverManager.getSolver(lbId);

  if (!solver) {
    return res.status(404).json({error: "Solver not found"});
  }

  const deleted = solver.deleteBoundaryCondition(bcId);
  if (!deleted) {
    return res.status(404).json({error: "Boundary condition not found"});
  }

  res.json({ success: true, message: "Boundary condition deleted successfully", bcId: bcId });
});

// delete solver
router.delete("/:lbId", (req, res) => {
  const lbId = Number(req.params.lbId);
  const deleted = req.simulation.lbSolverManager.deleteSolver(lbId);
  if (!deleted) {
    return res.status(404).json({ error: "Solver not found" });
  }

  res.json({ success: true, message: "Solver deleted successfully", id: lbId });
});

// UPDATE BOUNDARY CONDITION
router.put("/:lbId/boundary_condition/:bcId", (req, res) => {
  const solver = req.simulation.lbSolverManager.getSolver(Number(req.params.lbId));
  if (!solver) return res.status(404).json({ error: "Solver not found" });

  const bcId = Number(req.params.bcId);
  const { type } = req.body;
  const data = req.body.data ? toVector(req.body.data) : undefined;
  const norm = req.body.norm ? toVector(req.body.norm) : [0];

  try {
    if (!solver.boundaryConditions.has(bcId)) {
      return res.status(404).json({ error: "Boundary condition not found" });
    }

    const bc = BoundaryConditionFactory.create(type, bcId, data, norm);
    solver.updateBoundaryCondition(bc);
    solver.write();
    res.json({ success: true, bcId, solver: solver.toJSON() });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});


// RUN
router.post("/:lbId/run", (req, res) => {
  const solver = req.simulation.lbSolverManager.getSolver(
    Number(req.params.lbId)
  );

  if (!solver) {
    return res.status(404).json({
      error: "Solver not found",
    });
  }

  const iterationCount = req.body?.iterationCount ?? req.body?.iteration_count;
  if (typeof iterationCount !== "number") {
    return res.status(400).json({ error: "iterationCount must be a number" });
  }

  solver.setRun(iterationCount);

  res.json({ success: true });
});

export default router;
