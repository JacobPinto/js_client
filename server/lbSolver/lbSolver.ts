import express from "express";
import fs, { existsSync, mkdirSync } from "fs";
import { spawn } from "child_process";
import path from "path";

import { idCounter } from "../idCounter.js";
import { toVector } from "../utils.js";
import { ServerConfig } from "../serverConfig.js";

const router = express.Router();


// all enums and classes will be in lb solver and private
export enum BoundaryType {
  ConstantVelocityWall = "constant_velocity_wall",
  bounceBack = "bounce_back",
}

// Class for Initial Conditions
class InitialConditions {
  private _velocity: number;
  private _viscosity: number;

  constructor(velocity: number, viscosity: number) {
    this._velocity = velocity;
    this._viscosity = viscosity;
  }

  get velocity() {
    return this._velocity;
  }

  get viscosity() {
    return this._viscosity;
  }
}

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

// Base Class for Boundary Conditions
class BoundaryConditionBase  {
  private _bcId: number;
  private _type: BoundaryType;
  private _data?: number[];
  private _norm: number[];

  constructor( bcId: number, bctype: BoundaryType, data: number[] | undefined, norm: number[] ) {
    this._bcId = bcId;
    this._type = bctype;
    this._data = data;
    this._norm = norm;
  }

  get bcId() {
    return this._bcId;
  }

  get type() {
    return this._type;
  }

  get data() {
    return this._data;
  }

  get norm() {
    return this._norm;
  }
}


class ConstantVelocityWall extends BoundaryConditionBase {

  constructor(bcId: number, data: number[] | undefined, norm: number[]) {
    super(bcId, BoundaryType.ConstantVelocityWall, data, norm);
  }
}


class BounceBack extends BoundaryConditionBase {
  constructor(bcId: number, norm: number[]) {
    super(bcId, BoundaryType.bounceBack, undefined, norm);
  }
}


class BoundaryConditionFactory {

  static create( type: BoundaryType, bcId: number, data?: number[], norm: number[] = [0] ): BoundaryConditionBase {
    switch (type) {
      case BoundaryType.ConstantVelocityWall:
        return new ConstantVelocityWall(bcId, data, norm);

      case BoundaryType.bounceBack:
        return new BounceBack(bcId, norm);

      default:
        throw new Error(`Unsupported Boundary Type: ${type}`);
    }
  }
}

class LBSolver {

  private _lbId: number;
  private _name: string;
  private _outputFilePath: string;
  private _eqnStr: string | null = null;
  private _run: Run | null = null;
  private _initialConditions: InitialConditions | null = null;
  private _boundaryConditions: Map<number, BoundaryConditionBase> = new Map();

  constructor(lbId: number, privateSolverFolder: string) {
    this._lbId = lbId;
    this._name = "input.json";
    this._outputFilePath = path.join(privateSolverFolder, this._name);
  }

  get id() {
    return this._lbId;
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

  addBoundaryCondition(bc: BoundaryConditionBase) {
    this._boundaryConditions.set(bc.bcId, bc);
  }

  deleteBoundaryCondition(bcId: number) {
    return this._boundaryConditions.delete(bcId);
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
}


export class LBSolverManager {
  private _binaryName: string = "Talos";
  private _parentFolder: string;
  private _privateSolverFolder: string = "Lbm";
  // TBD: This is unfortunately duplicated between here and the LBSolver class
  private _binaryInputFile: string = "input.json";
  private _binaryOutputPrefix: string = "solution";
  private _binaryArgs: string[] = [];
  private solvers: Map<number, LBSolver> = new Map();

  constructor(parentFolder : string) {
    this._parentFolder = parentFolder;
  }

  getSolver(id: number) {
    return this.solvers.get(id);
  }

  createSolver(id: number) {

    // Create a unique folder for each solver based on its ID
    const privateSolverFolder = path.join(this._parentFolder, this._privateSolverFolder, id.toString());

    const solver = new LBSolver(id, privateSolverFolder);
    this.solvers.set(id, solver);

    if (!existsSync(privateSolverFolder)) {
      mkdirSync(privateSolverFolder, { recursive: true });
    }

    console.log(`Created solver ${id} and its folder at ${privateSolverFolder}`);
  }

  deleteSolver(id: number) {
    const solver = this.solvers.get(id);
    if (!solver) return false;

    const privateSolverFolder = path.join(this._parentFolder, this._privateSolverFolder, id.toString());
    if (existsSync(privateSolverFolder)) {
      fs.rmSync(privateSolverFolder, { recursive: true, force: true });
    }

    return this.solvers.delete(id);
  }

  launchSolver(id: number) {
    // Setup binary name
    this._binaryArgs = [path.join(ServerConfig.binaryPath, this._binaryName)];

    // First setup the positional args to get the right solver
    this._binaryArgs.push("solver");
    this._binaryArgs.push("lbm");

    const privateSolverFolder = path.join(this._parentFolder, this._privateSolverFolder, id.toString());

    // Setup input file path
    this._binaryArgs.push("-if", path.join(privateSolverFolder, this._binaryInputFile));

    // Setup output folder
    this._binaryArgs.push("-of", privateSolverFolder);

    // Setup output prefix
    //this._binaryArgs.push("-op", this._binaryOutputPrefix);

    // Launch subprocess
    const solverProcess = spawn(this._binaryArgs[0], this._binaryArgs.slice(1), {
      cwd: privateSolverFolder,
      stdio: "inherit",
    });
  }
}

//-------------------------------------------------------------------------------------------------
// Routes
//-------------------------------------------------------------------------------------------------

/**
 * Create a solver:
 * Example curl request:
 * curl -X POST http://localhost:4000/simulation/1/lb_solver
 */
router.post("/", (req, res) => {
  try {
    const lbId = idCounter.next("lb_solver");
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
  const bcId = idCounter.next("boundaryCondition");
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

  const { iterationCount } = req.body;

  solver.setRun(iterationCount);

  res.json({ success: true });
});


router.post("/:lbId/launch", (req, res) => {
  const solver = req.simulation.lbSolverManager.getSolver(
    Number(req.params.lbId)
  );

  if (!solver) {
    return res.status(404).json({
      error: "Solver not found",
    });
  }

  // Implement the launch logic here
  req.simulation.lbSolverManager.launchSolver(Number(req.params.lbId));

  res.json({ success: true });
});



export default router;
