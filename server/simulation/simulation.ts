import express from "express";
import path from "path";
import fs, { existsSync, mkdirSync } from "fs";
import type { Request, Response, NextFunction } from "express";

import { GeometryManager } from "../geometry/geometry.js";
import { GridManager } from "../grid/grid.js";
import { LBSolverManager } from "../lbSolver/lbSolver.js";
import { BinaryLauncherManager } from "../binary/binaryLauncher.js";
import { IdCounter } from "../idCounter.js";
import { ServerConfig } from "../serverConfig.js";
import {
  Serializable, SERIALIZE_VERSION, writeJsonAtomic, readJson, expect,
} from "../base/serializable.js";
import type { GeometryData } from "../geometry/geometry.js";
import type { GridData } from "../grid/grid.js";
import type { LBSolverData } from "../lbSolver/lbSolver.js";


export interface SimulationData {
  version: number;
  id: number;
  name?: string;
  description?: string;
  geometries: GeometryData[];
  grids: GridData[];
  lbSolvers: LBSolverData[];
}

const router = express.Router();


export class Simulation implements Serializable<SimulationData>
{
  private _id: number;
  private _name?: string;
  private _description?: string;
  private _privateFile: string;
  private _privateFolder: string;

  private _geometryManager: GeometryManager;
  private _gridManager: GridManager;
  private _lbSolverManager: LBSolverManager;
  private _launcherManager: BinaryLauncherManager;

  constructor(id: number, privateFile:string, privateFolder: string, name?: string, description?: string) {
    this._id = id;
    this._privateFile = privateFile;
    this._privateFolder = privateFolder;
    this._name = name;
    this._description = description;

    this._geometryManager = new GeometryManager(privateFolder);
    this._gridManager = new GridManager(privateFolder);
    this._lbSolverManager = new LBSolverManager(privateFolder);
    this._launcherManager = new BinaryLauncherManager();

    this._registerLBSolverLifecycleHooks();
  }

  /**
   * Piggybacks on LBSolverManager's lifecycle events so that every lbSolver
   * (whether created via the HTTP route or restored via deserialize) gets a
   * matching BinaryLauncher, and loses it again when the solver is deleted.
   */
  private _registerLBSolverLifecycleHooks(): void {
    this._lbSolverManager.on("LBSolverManager_createSolver", (lbId) => {
      const solver = this._lbSolverManager.getSolver(lbId);
      if (!solver) return;

      // Create a launcher and setup its params
      this._launcherManager.createLauncher(lbId, solver.solverDetails.binaryName);
      this._launcherManager.getLauncher(lbId)?.appendPositionalArgs(solver.solverDetails.binaryArgs);
    });

    this._lbSolverManager.on("LBSolver_deleteSolver", (lbId) => {
      this._launcherManager.deleteLauncher(lbId);
    });
  }

  get id() { return this._id; }
  get privateFolder() { return this._privateFolder; }
  get name() { return this._name; }
  get description() { return this._description; }
  get geometryManager() { return this._geometryManager; }
  get gridManager() { return this._gridManager; }
  get lbSolverManager() { return this._lbSolverManager; }
  get launcherManager() { return this._launcherManager; }

  serialize(): SimulationData {
    return {
      version: SERIALIZE_VERSION,
      id: this._id,
      ...(this._name !== undefined ? { name: this._name } : {}),
      ...(this._description !== undefined ? { description: this._description } : {}),
      geometries: this._geometryManager.serialize(),
      grids: this._gridManager.serialize(),
      lbSolvers: this._lbSolverManager.serialize(),
    };
  }

  deserialize(data: SimulationData): void {
    expect(data?.version === SERIALIZE_VERSION, `unsupported version ${data?.version}`);
    expect(data.id === this._id, `snapshot id ${data.id} does not match simulation ${this._id}`);
    this._name = data.name;
    this._description = data.description;
    this._geometryManager.deserialize(data.geometries);
    this._gridManager.deserialize(data.grids);
    this._lbSolverManager.deserialize(data.lbSolvers);
  }

  get snapshotPath() { return path.join(this._privateFolder, this._privateFile); }

  save(): void {
    writeJsonAtomic(this.snapshotPath, this.serialize());
  }
}

class SimulationManager
{
  private _privateFolder: string = "simulation";
  private _privateFile: string = "simulation.json";
  private _simulations: Map<number, Simulation> = new Map();
  readonly ids = new IdCounter();

  createSimulation(id: number, name?: string, description?: string): Simulation {

    const privateFolder = path.join(ServerConfig.workdir, this._privateFolder, id.toString());
    
    if (!existsSync(privateFolder)) {
      mkdirSync(privateFolder, { recursive: true });
    }

    console.log(`Created simulation ${id} and its folder at ${privateFolder}`);

    const simulation = new Simulation(id, this._privateFile, privateFolder, name, description);
    this._simulations.set(id, simulation);
    return simulation;
  }

  /** Restores every simulation that has a snapshot under the workdir. Call once at startup. */
  loadAll(): void {
    const root = path.join(ServerConfig.workdir, this._privateFolder);
    if (!existsSync(root)) return;

    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      const id = Number(entry.name);
      if (!entry.isDirectory() || !Number.isInteger(id) || id <= 0) continue;

      try {
        const data = readJson<any>(path.join(root, entry.name, this._privateFile));
        if (!data) continue;
        const simulation = this.createSimulation(id, data.name, data.description);
        simulation.deserialize(data);
        console.log(`Restored simulation ${id} from snapshot`);
      } catch (err: any) {
        this._simulations.delete(id);
        console.error(`Failed to restore simulation ${id}: ${err.message}`);
      }
    }
    this.ids.sync("simulation", [...this._simulations.keys()]);
  }

  getSimulation(id: number): Simulation | undefined {
    return this._simulations.get(id);
  }

  listSimulations(): Array<{ id: number; name?: string; description?: string }> {
    return Array.from(this._simulations.values(), (simulation) => ({
      id: simulation.id,
      ...(simulation.name !== undefined ? { name: simulation.name } : {}),
      ...(simulation.description !== undefined ? { description: simulation.description } : {}),
    }));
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
  const id = simulationManager.ids.next("simulation");
  const { name, description } = req.body;
  const simulation = simulationManager.createSimulation(id, name, description);
  res.status(201).json( {success: true, message: "Simulation created successfully", id: id} );
});

router.get("/", (_req, res) => {
  res.status(200).json(simulationManager.listSimulations());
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


/**
 * Save Simulation State
 * Example curl cmd:
 * curl -X POST http://localhost:4000/simulation/<sim id>/save
 */
router.post("/:id/save", (req, res) => {
  const { id } = req.params;
  const simulation = simulationManager.getSimulation(Number(id));
  if (!simulation) {
    return res.status(404).json({ message: "Simulation not found" });
  }

  simulation.save();
  res.status(200).json({ message: "Simulation state saved successfully" });
});


/**
 * Launch Simulation
 * Example curl cmd:
 * curl -X POST http://localhost:4000/simulation/<sim id>/launch
 */
router.post("/:id/launch", (req, res) => {
  const { id } = req.params;
  const simulation = simulationManager.getSimulation(Number(id));
  if (!simulation) {
    return res.status(404).json({ message: "Simulation not found" });
  }
  
  // Persist the full simulation state so it can be restored on restart
  //simulation.save();

  // Implement the launch logic here
  const launchers = simulation.launcherManager.getLaunchers();
  for (const [lbId, launcher] of launchers) {
    const solver = simulation.lbSolverManager.getSolver(lbId);
    if (!solver) {
      console.warn(`Skipping launch for lbId ${lbId}: solver not found`);
      continue;
    }

    launcher.inputFile = simulation.snapshotPath;
    launcher.outputFolder = simulation.privateFolder;
    launcher.outputFilePrefix = "solution" + "_" + solver.solverDetails.solverShortName + lbId.toString();

    launcher.launch(true);
  }

  res.json({ success: true });
});


export default router;
