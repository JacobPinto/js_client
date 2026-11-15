let activeSimulationId = 1;

export function setActiveSimulationId(simulationId: number): void {
  activeSimulationId = simulationId;
}

export function simulationEndpoint(path: string, simulationId = activeSimulationId): string {
  return `/simulation/${simulationId}/${path}`;
}

export async function readSimulations(): Promise<unknown> {
  const response = await fetch("/simulation");

  if (!response.ok) {
    throw new Error(`Unable to read simulations: ${response.status}`);
  }

  const simulations: unknown = await response.json();
  return Array.isArray(simulations)
    ? simulations
    : simulations && typeof simulations === "object"
      ? [simulations]
      : [];
}

export async function readSolversJson(
  simulationId = activeSimulationId,
): Promise<unknown> {
  const response = await fetch(simulationEndpoint("lbsolver", simulationId));

  if (!response.ok) {
    throw new Error(`Unable to read solvers: ${response.status}`);
  }

  return response.json();
}

export async function readGridJson(
  simulationId = activeSimulationId,
): Promise<unknown> {
  const response = await fetch(simulationEndpoint("grid", simulationId));

  if (!response.ok) {
    throw new Error(`Unable to read grids: ${response.status}`);
  }

  return response.json();
}

export async function readGeometryJson(
  simulationId = activeSimulationId,
): Promise<unknown> {
  const response = await fetch(simulationEndpoint("geometry", simulationId));

  if (!response.ok) {
    throw new Error(`Unable to read geometry: ${response.status}`);
  }

  return response.json();
}

export async function readLaunchDirectory(): Promise<unknown> {
  const response = await fetch("/workdir/lbm");

  if (!response.ok) {
    throw new Error(`Unable to read LBM directory: ${response.status}`);
  }

  return response.json();
}

export async function readState(): Promise<{
  solvers: unknown;
  grid: unknown;
  geometry: unknown;
  simulations: unknown;
  simulationExplorer: unknown;
  simulation: {
    id: number;
    geometry: unknown;
    cartesian_grid: unknown;
    lb_solver: unknown;
  };
  launch: unknown;
}> {
  const selectedSimulationId = activeSimulationId;
  const [simulations, solvers, grid, geometry, launch] = await Promise.all([
    readSimulations(),
    readSolversJson(selectedSimulationId),
    readGridJson(selectedSimulationId),
    readGeometryJson(selectedSimulationId),
    readLaunchDirectory(),
  ]);

  const simulationExplorer = await Promise.all(
    (Array.isArray(simulations) ? simulations : []).map(async (simulation) => {
      if (!simulation || typeof simulation !== "object") {
        return simulation;
      }

      const simulationData = simulation as Record<string, unknown>;
      const simulationId = Number(
        simulationData.id ?? simulationData.simulationId,
      );
      if (!Number.isInteger(simulationId) || simulationId < 1) {
        return simulation;
      }

      const [simulationSolvers, simulationGrid, simulationGeometry] =
        simulationId === selectedSimulationId
          ? [solvers, grid, geometry]
          : await Promise.all([
              readSolversJson(simulationId),
              readGridJson(simulationId),
              readGeometryJson(simulationId),
            ]);

      return {
        ...simulationData,
        "LB Solver": simulationSolvers,
        Grid: simulationGrid,
        Geometry: simulationGeometry,
      };
    }),
  );

  return {
    simulations,
    simulationExplorer,
    solvers,
    grid,
    geometry,
    simulation: {
      id: selectedSimulationId,
      geometry,
      cartesian_grid: grid,
      lb_solver: solvers,
    },
    launch,
  };
}
