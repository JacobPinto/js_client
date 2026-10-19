const DEFAULT_SIMULATION_ID = 1;

export function simulationEndpoint(path: string): string {
  return `/simulation/${DEFAULT_SIMULATION_ID}/${path}`;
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
  launch: unknown;
}> {
  const [solvers, grid, geometry, launch] = await Promise.all([
    readSolversJson(),
    readGridJson(),
    readGeometryJson(),
    readLaunchDirectory(),
  ]);

  return { solvers, grid, geometry, launch };
}
