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

export async function readSolversJson(): Promise<unknown> {
  const response = await fetch(simulationEndpoint("lbsolver"));

  if (!response.ok) {
    throw new Error(`Unable to read solvers: ${response.status}`);
  }

  return response.json();
}

export async function readGridJson(): Promise<unknown> {
  const response = await fetch(simulationEndpoint("grid"));

  if (!response.ok) {
    throw new Error(`Unable to read grids: ${response.status}`);
  }

  return response.json();
}

export async function readGeometryJson(): Promise<unknown> {
  const response = await fetch(simulationEndpoint("geometry"));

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
  simulation: {
    id: number;
    geometry: unknown;
    cartesian_grid: unknown;
    lb_solver: unknown;
  };
  launch: unknown;
}> {
  const [simulations, solvers, grid, geometry, launch] = await Promise.all([
    readSimulations(),
    readSolversJson(),
    readGridJson(),
    readGeometryJson(),
    readLaunchDirectory(),
  ]);

  return {
    simulations,
    solvers,
    grid,
    geometry,
    simulation: {
      id: activeSimulationId,
      geometry,
      cartesian_grid: grid,
      lb_solver: solvers,
    },
    launch,
  };
}
