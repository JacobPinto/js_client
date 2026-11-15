import { Dimensions, ShaderType, VertexFormat } from "../m/modelEnums.js";
import { SpeedUnit, AccelerationUnit } from "../m/quantities.js";

import { ModelSimEngine } from "../m/modelSimEngine.js";
import { CameraState } from "../v/canvas.js";
import {
  readState,
  setActiveSimulationId,
  simulationEndpoint,
} from "../explorer/inputReader.js";

/*
interface for server requests.
Defines the structure of HTTP requests sent to the backend.
*/
interface ServerRequestConfig {
  method: "GET" | "POST" | "PUT" | "DELETE";
  endpoint: string;
  body?: unknown;
}

export type ExplorerEntityType = "lb_solver" | "grid" | "geometry";

export interface ExplorerSelection {
  type: ExplorerEntityType;
  id: number;
}

export type ExplorerEditField =
  | "eqn_str"
  | "initial_conditions"
  | "run"
  | "boundary_condition";

export interface ExplorerEditTarget {
  entityType: ExplorerEntityType;
  lbId: number;
  field: ExplorerEditField;
  bcId?: number;
}

export interface ExplorerSelectionPayload {
  selection: ExplorerSelection;
  data: unknown;
}

export interface ExplorerEditPayload {
  target: ExplorerEditTarget;
  data: unknown;
}

/*
Generic server request function.
Used to send HTTP requests (GET, POST, PUT, DELETE) to the backend server.
This centralizes all fetch calls in one place.
*/

async function serverRequest(config: ServerRequestConfig) {
  const response = await fetch(`http://localhost:4000${config.endpoint}`, {
    method: config.method,
    headers: {
      "Content-Type": "application/json",
    },
    body: config.body ? JSON.stringify(config.body) : undefined,
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return response.json();
}

export class ControllerSimEngine {
  private _model: ModelSimEngine;
  private _simulationId = 1;
  private _explorerSelectionHandler?: (payload: ExplorerSelectionPayload) => void;
  private _explorerEditHandler?: (payload: ExplorerEditPayload) => void;

  constructor(model: ModelSimEngine) {
    this._model = model;
  }

  public setExplorerSelectionHandler(handler: (payload: ExplorerSelectionPayload) => void): void {
    this._explorerSelectionHandler = handler;
  }

  public setExplorerEditHandler(handler: (payload: ExplorerEditPayload) => void): void {
    this._explorerEditHandler = handler;
  }

  // Getters
  public get model(): ModelSimEngine {
    return this._model;
  }

  public get simulationId(): number {
    return this._simulationId;
  }

  public async createSimulation(): Promise<number> {
    const result = await serverRequest({
      method: "POST",
      endpoint: "/simulation",
      body: {},
    });
    const simulationId = Number(result?.id ?? result?.simulationId);
    if (!Number.isInteger(simulationId) || simulationId < 1) {
      throw new Error("Simulation creation response did not include a valid ID");
    }

    this._simulationId = simulationId;
    setActiveSimulationId(simulationId);
    await this.refreshState();
    this._model.setOutputMessage(`Simulation ${simulationId} created`);
    return simulationId;
  }

  public async selectSimulation(simulationId: number): Promise<void> {
    if (!Number.isInteger(simulationId) || simulationId < 1) {
      throw new Error("Invalid simulation ID");
    }

    const previousSimulationId = this._simulationId;
    this._simulationId = simulationId;
    setActiveSimulationId(simulationId);
    try {
      await this.refreshState();
      this._model.setOutputMessage(`Simulation ${simulationId} selected`);
    } catch (error) {
      this._simulationId = previousSimulationId;
      setActiveSimulationId(previousSimulationId);
      throw error;
    }
  }

  public async refreshState(): Promise<void> {
    const state = await readState();
    this._model.setState(state);
  }

  private resolveExplorerSelectionData(selection: ExplorerSelection): unknown {
    const state = this._model.state.getData() as Record<string, unknown> | undefined;
    if (!state) {
      return undefined;
    }

    const candidates = {
      lb_solver: Array.isArray(state.solvers) ? state.solvers : [],
      grid: Array.isArray(state.grid) ? state.grid : [],
      geometry: Array.isArray(state.geometry) ? state.geometry : [],
    };

    const collection = candidates[selection.type] as Array<Record<string, unknown>>;
    return collection.find((item) => {
      const idValue = item.id ?? item.lbId ?? item.gridId ?? item.geometryId;
      return Number(idValue) === selection.id;
    });
  }

  public onExplorerSelection(selection: ExplorerSelection): void {
    const data = this.resolveExplorerSelectionData(selection);
    if (selection.type === "lb_solver") {
      this._model.setLbId(selection.id);
    }
    if (this._explorerSelectionHandler) {
      this._explorerSelectionHandler({ selection, data });
    }
  }

  // Explorer edits are field-scoped, so resolve the current value to prefill that editor.
  private resolveExplorerEditData(target: ExplorerEditTarget): unknown {
    const state = this._model.state.getData() as Record<string, unknown> | undefined;
    if (!state || !Array.isArray(state.solvers)) {
      return undefined;
    }

    const solver = state.solvers.find((item) => {
      if (!item || typeof item !== "object") {
        return false;
      }

      const candidate = item as Record<string, unknown>;
      return Number(candidate.id ?? candidate.lbId) === target.lbId;
    }) as Record<string, unknown> | undefined;

    if (!solver) {
      return undefined;
    }

    if (target.field === "eqn_str") {
      return solver.eqn_str ?? solver.eqnStr ?? "";
    }

    if (target.field === "initial_conditions") {
      return (
        (solver.initial_conditions ?? solver.initialConditions) as
          | Record<string, unknown>
          | undefined
      ) ?? {};
    }

    if (target.field === "run") {
      return (solver.run as Record<string, unknown>) ?? {};
    }

    if (target.field === "boundary_condition") {
      const boundaryConditions =
        solver.boundary_conditions ?? solver.boundaryConditions;
      const bcList = Array.isArray(boundaryConditions)
        ? boundaryConditions
        : [];

      return bcList.find((item) => {
        if (!item || typeof item !== "object") {
          return false;
        }

        const candidate = item as Record<string, unknown>;
        return Number(candidate.id) === target.bcId;
      }) ?? {};
    }

    return undefined;
  }

  private solverFieldExists(
    lbId: number,
    field: "eqn_str" | "initial_conditions" | "run",
  ): boolean {
    const state = this._model.state.getData() as Record<string, unknown> | undefined;
    const solvers = Array.isArray(state?.solvers) ? state.solvers : [];
    const solver = solvers.find((item) => {
      if (!item || typeof item !== "object") {
        return false;
      }

      const candidate = item as Record<string, unknown>;
      return Number(candidate.id ?? candidate.lbId) === lbId;
    }) as Record<string, unknown> | undefined;

    // These sections use POST when first created and PUT for subsequent edits.
    return solver?.[field] != null;
  }

  public onExplorerEdit(target: ExplorerEditTarget): void {
    // Save handlers read entity IDs from the model, so select the edit target first.
    this._model.setLbId(target.lbId);
    if (typeof target.bcId === "number") {
      this._model.setBcId(target.bcId);
    }

    const data = this.resolveExplorerEditData(target);

    if (this._explorerEditHandler) {
      this._explorerEditHandler({ target, data });
    }
  }

  public async submitExplorerEntityUpdate(
    selection: ExplorerSelection,
    body: Record<string, unknown>,
  ): Promise<void> {
    const endpointMap: Record<ExplorerEntityType, string> = {
      lb_solver: simulationEndpoint(`lbsolver/${selection.id}`),
      grid: simulationEndpoint(`grid/${selection.id}`),
      geometry: simulationEndpoint(`geometry/${selection.id}`),
    };

    const response = await serverRequest({
      method: "PUT",
      endpoint: endpointMap[selection.type],
      body,
    });

    if (response?.success !== undefined && response.success === false) {
      throw new Error(response.error || "Update failed");
    }

    await this.refreshState();
    this._model.setOutputMessage(`${selection.type} ${selection.id} updated`);
  }

  /* public updateSoftwareVersion(version: number): void {
    this._model.softwareVersion = version;
  }

  public updateSchemaVersion(version: number): void {
    this._model.schemaVersion = version;
  }

  public updateDimensions(dimensions: number): void {
    this._model.dimensions = dimensions;
  }

  public updateGeometryFileFormat(format: string): void {
    this._model.geometryFileFormat = format;
  }

  public updateGeometryFilename(filename: string): void {
    this._model.geometryFilename = filename;
  }

  public updateGridType(gridType: string): void {
    this._model.gridType = gridType;
  }

  public updateSimulationType(simulationType: string): void {
    this._model.simulationType = simulationType;
  }

  public updateSimulationDomain(simulationDomain: string): void {
    this._model.simulationDomain = simulationDomain;
  }

  public updateEquationStructure(equationStructure: string): void {
    this._model.equationStructure = equationStructure;
  }

  public updateInitialConditions(speed: number, density: number, viscosity: string): void {
    //this._model.initialConditions = { speed, density, viscosity };
  }

  public updateSolverType(solverType: string): void {
    this._model.solverType = solverType;
  }

  public updateIterationCount(iterationCount: number): void {
    this._model.iterationCount = iterationCount;
  }
*/

  // Called when user clicks Dimensions button

  public onClickDimensions(dimension: Dimensions): void {
    this._model.dimension = dimension;
  }

  public onClickShaderType(shaderType: ShaderType): void {
    this._model.shader = shaderType;
  }

  public onClickVertexFormat(vertexFormat: VertexFormat): void {
    this._model.vertex = vertexFormat;
  }

  public onClientNameChange(v: string) {
    this.model.setClientName(v);
  }

  public onClientEmailChange(v: string) {
    this.model.setClientEmail(v);
  }

  public onSpeedValueChange(v: number) {
    this.model.setSpeedValue(v);
  }

  public onSpeedUnitChange(u: SpeedUnit) {
    this.model.setSpeedUnit(u);
  }

  public onAccelerationValueChange(v: number) {
    this.model.setAccelerationValue(v);
  }

  public onAccelerationUnitChange(u: AccelerationUnit) {
    this.model.setAccelerationUnit(u);
  }

  public onGridIdChange(id: number) {
    this.model.setGridId(id);
  }

  public onBlockIdChange(id: number) {
    this.model.setBlockId(id);
  }

  public onLbIdChange(id: number) {
    this.model.setLbId(id);
  }

  public onNbPointsChange(v: [number, number]) {
    this.model.setNbPoints(v);
  }

  public onStartCoordsChange(v: [number, number]) {
    this.model.setStartCoords(v);
  }

  public onEndCoordsChange(v: [number, number]) {
    this.model.setEndCoords(v);
  }

  public onEqn_strChange(v: string) {
    this.model.setEqn_str(v);
  }

  public onVelocityChange(v: number) {
    this.model.setVelocity(v);
  }

  public onViscosityChange(v: number) {
    this.model.setViscosity(v);
  }

  public onBcIdChange(v: number) {
    this.model.setBcId(v);
  }

  public onBcTypeChange(v: string) {
    this.model.setBcType(v);
  }

  public onBcDataChange(v: number[]) {
    this.model.setBcData(v);
  }

  public onBcNormChange(v: number[]) {
    this.model.setBcNorm(v);
  }

  public onRunChange(v: number) {
    this.model.setRun(v);
  }

  public async onFileUpload(file: File) {
    try {
      //store file in model
      this.model.setUploadedFile(file);

      const geometryResult = await serverRequest({
        method: "POST",
        endpoint: simulationEndpoint("geometry"),
        body: {},
      });
      const geometryId = Number(geometryResult?.geometryId);
      if (!Number.isInteger(geometryId) || geometryId < 1) {
        throw new Error("Geometry creation response did not include a geometry ID");
      }

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`http://localhost:4000${simulationEndpoint(`geometry/${geometryId}/loadfile`)}`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const error = (await response.json()) as { error?: string };
        throw new Error(error.error ?? `Upload failed: ${response.status}`);
      }

      const data = (await response.json()) as { id?: number; fileId?: number; geometryName?: string };
      if (data.id !== geometryId || typeof data.fileId !== "number") {
        throw new Error("Upload response did not include valid geometry and file IDs");
      }

      console.log("[Controller] File uploaded:", data);
      await this.refreshState();
      this.model.setOutputMessage(`Geometry ${geometryId} created`);
    } catch (err) {
      console.error("[Controller] Upload error:", (err as Error).message);
      this.model.setOutputMessage(
        `Geometry creation failed: ${(err as Error).message}`,
      );
    }
  }

  /*
  public updateShaderType(shaderType: ShaderType): void{
    this._model.shaderType = shaderType;
  }


  public updateVertexFormat(vertexFormat: VertexFormat): void{
    this._model.vertexFormat = vertexFormat;
  }

*/

  // CLIENT SUBMISSION
  //Sends client information to the backend server.

  public async submitClient() {
    try {
      const name = this._model.clientName.getData();
      const email = this._model.clientEmail.getData();

      if (!name || !email) {
        throw new Error("Client name and email are required");
      }

      console.log("[Controller] Submitting client:", { name, email });

      this._model.setOutputMessage("Submitting client...");

      // Send POST request to server to create new client
      const created = await serverRequest({
        method: "POST",
        endpoint: "/user/createnew",
        body: { name, email },
      });

      console.log("[Controller] Client created:", created);
      this._model.setOutputMessage(
        `Client "${created.name}" successfully created.`,
      );
    } catch (err) {
      console.error("[Controller] Submit failed:", (err as Error).message);
      this._model.setOutputMessage(`Submit failed: ${(err as Error).message}`);
    }
  }

  submitPhysicalParams() {
    const speed = this._model.speedValue.getData();
    const speedUnit = this._model.speedUnit.getData();

    const acceleration = this._model.accelerationValue.getData();
    const accelerationUnit = this._model.accelerationUnit.getData();

    if (speed == null || Number.isNaN(speed)) {
      console.error("[Controller] Speed value is required");
      this._model.setOutputMessage("Speed value is required.");
      return;
    }

    if (!speedUnit) {
      console.error("[Controller] Speed unit is required");
      this._model.setOutputMessage("Speed unit is required.");
      return;
    }

    if (acceleration == null || Number.isNaN(acceleration)) {
      console.error("[Controller] Acceleration value is required");
      this._model.setOutputMessage("Acceleration value is required.");
      return;
    }

    if (!accelerationUnit) {
      console.error("[Controller] Acceleration unit is required");
      this._model.setOutputMessage("Acceleration unit is required.");
      return;
    }

    console.log("[Controller] Physical Params submitted:", {
      speed,
      speedUnit,
      acceleration,
      accelerationUnit,
    });

    this._model.setOutputMessage(
      ` Physical Parameters Submitted:
       Speed: ${speed} (${speedUnit})
       Acceleration: ${acceleration} (${accelerationUnit})`,
    );
  }

  public async submitGrid() {
    try {
      const blockId = this._model.blockId.getData();

      let gridId = this._model.gridId.getData();
      if (gridId == null || Number.isNaN(gridId)) {
        const gridResult = await serverRequest({
          method: "POST",
          endpoint: simulationEndpoint("grid"),
          body: {},
        });
        gridId = gridResult.gridId;
      }
      if (gridId == null || Number.isNaN(gridId)) {
        throw new Error("Grid creation response did not include a grid ID");
      }
      this._model.setGridId(gridId);

      const result = await serverRequest({
        method: "POST",
        endpoint: simulationEndpoint(`grid/${gridId}/block`),
        body: {
          blockId,
          nbPoints: this._model.nbPoints.getData(),
          startCoords: this._model.startCoords.getData(),
          endCoords: this._model.endCoords.getData(),
        },
      });

      this._model.setOutputMessage("block added to grid");
      await this.refreshState();
      console.log(result);
    } catch (err) {
      console.error("[Controller] submit failed:", (err as Error).message);
      this._model.setOutputMessage(
        `Grid/block create failed: ${(err as Error).message}`,
      );
    }
  }

  public async createGrid(): Promise<number | undefined> {
    try {
      const result = await serverRequest({
        method: "POST",
        endpoint: simulationEndpoint("grid"),
        body: {},
      });

      if (typeof result.gridId !== "number") {
        throw new Error("Grid creation response did not include a grid ID");
      }

      this._model.setGridId(result.gridId);
      await this.refreshState();
      this._model.setOutputMessage(`Grid ${result.gridId} created`);
      return result.gridId;
    } catch (err) {
      console.error("[Controller] createGrid failed:", (err as Error).message);
      this._model.setOutputMessage(
        `Grid creation failed: ${(err as Error).message}`,
      );
      return undefined;
    }
  }

  // CREATE SOLVER
  public async createSolver(): Promise<number | undefined> {
    try {
      const lbresult = await serverRequest({
        method: "POST",
        endpoint: simulationEndpoint("lbSolver"),
        body: {},
      });

      const lbId = Number(lbresult?.lbId);
      if (!Number.isInteger(lbId) || lbId < 1) {
        throw new Error("Solver creation response did not include a valid solver ID");
      }
      this._model.setLbId(lbId);

      await this.refreshState();
      this._model.setOutputMessage(`Solver ${lbId} created`);
      return lbId;
    } catch (err) {
      console.error(
        "[Controller] createSolver failed:",
        (err as Error).message,
      );
      this._model.setOutputMessage(`Create failed: ${(err as Error).message}`);
      return undefined;
    }
  }

  public async submitEqnStr() {
    try {
      const lbId = this._model.lbId.getData();

      if (lbId == null) throw new Error("lbId missing");

      await serverRequest({
        method: "POST",
        endpoint: simulationEndpoint(`lbSolver/${lbId}/eqn_str`),
        body: { eqn_str: this._model.eqn_str.getData() },
      });

      await this.refreshState();
      this._model.setOutputMessage("Equation string submitted");
    } catch (err) {
      console.error(
        "[Controller] submitEqnStr failed:",
        (err as Error).message,
      );
      this._model.setOutputMessage(`Error: ${(err as Error).message}`);
    }
  }

  public async submitInitialConditions() {
    try {
      const lbId = this._model.lbId.getData();

      if (lbId == null) throw new Error("lbId missing");

      await serverRequest({
        method: "POST",
        endpoint: simulationEndpoint(`lbSolver/${lbId}/initial_conditions`),
        body: {
          velocity: this._model.velocity.getData(),
          viscosity: this._model.viscosity.getData(),
        },
      });

      await this.refreshState();
      this._model.setOutputMessage("Initial conditions submitted");
    } catch (err) {
      console.error(
        "[Controller] submitInitialConditions failed:",
        (err as Error).message,
      );
      this._model.setOutputMessage(`Error: ${(err as Error).message}`);
    }
  }

  public async submitBoundaryConditions(): Promise<number | undefined> {
    try {
      const bcId = this._model.bcId.getData();
      const lbId = this._model.lbId.getData();

      if (lbId == null) throw new Error("lbId missing");

      const existingBoundaryCondition =
        typeof bcId === "number" && Number.isInteger(bcId) && bcId > 0;
      const response = await serverRequest({
        method: existingBoundaryCondition ? "PUT" : "POST",
        endpoint: simulationEndpoint(
          `lbsolver/${lbId}/boundary_condition${existingBoundaryCondition ? `/${bcId}` : ""}`,
        ),
        body: {
          type: this._model.bcType.getData(),
          data: this._model.bcData.getData(),
          norm: this._model.bcNorm.getData(),
        },
      });

      if (typeof response?.bcId !== "number") {
        throw new Error("Server did not return a boundary condition id");
      }
      // Preserve the server-assigned ID so later saves update this same condition.
      this._model.setBcId(response.bcId);

      await this.refreshState();
      this._model.setOutputMessage(
        existingBoundaryCondition
          ? "Boundary condition updated"
          : "Boundary condition added",
      );
      return response.bcId;
    } catch (err) {
      console.error(
        "[Controller] submitBoundaryConditions failed:",
        (err as Error).message,
      );
      this._model.setOutputMessage(`Error: ${(err as Error).message}`);
      return undefined;
    }
  }

  public async submitRun() {
    try {
      const lbId = this._model.lbId.getData();

      if (lbId == null) throw new Error("lbId missing");

      await serverRequest({
        method: "POST",
        endpoint: simulationEndpoint(`lbSolver/${lbId}/run`),
        body: { iterationCount: this._model.run.getData() },
      });

      await this.refreshState();
      this._model.setOutputMessage("Run submitted");
    } catch (err) {
      console.error("[Controller] submitRun failed:", (err as Error).message);
      this._model.setOutputMessage(`Error: ${(err as Error).message}`);
    }
  }

  // CAMERA STATE HANDLING
  /**
   * Handle camera state changes from Canvas component
   *
   * This implements Step 2 of the rendering pipeline:
   * Receives camera state (pan, zoom, rotate) from Canvas
   * Sends to server's /camera endpoint to write camera.json
   * @param state - CameraState from Canvas containing pan, zoom, rotate values
   */
  public async onCameraStateChange(state: CameraState): Promise<void> {
    try {
      const payload = {
        pan: {
          x: parseFloat(state.pan.x.toFixed(4)),
          y: parseFloat(state.pan.y.toFixed(4)),
        },
        zoom: parseFloat(state.zoom.toFixed(6)),
        rotate: {
          azimuth: parseFloat(state.rotate.azimuth.toFixed(4)),
          elevation: parseFloat(state.rotate.elevation.toFixed(4)),
        },
      };

      const response = await fetch("http://localhost:4000/camera", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      this._model.setLogMessage(
        `Camera state updated: pan=(${payload.pan.x}, ${payload.pan.y}), zoom=${payload.zoom}, rotate=(${payload.rotate.azimuth}, ${payload.rotate.elevation})`,
      );
    } catch (err) {
      console.error(
        "[Controller] Camera update failed:",
        (err as Error).message,
      );
      this._model.setLogMessage(
        `Camera update failed: ${(err as Error).message}`,
      );
    }
  }

  public async onClickLaunch(): Promise<boolean> {
    try {
      await serverRequest({
        method: "POST",
        endpoint: simulationEndpoint("save"),
        body: {},
      });

      await serverRequest({
        method: "POST",
        endpoint: simulationEndpoint("launch"),
        body: {},
      });

      await this.refreshState();
      this._model.setOutputMessage(`Simulation ${this._simulationId} launched`);
      return true;
    } catch (err) {
      console.error(
        "[Controller] onClickLaunch failed:",
        (err as Error).message,
      );

      this._model.setOutputMessage(`Launch failed: ${(err as Error).message}`);
      return false;
    }
  }
}
