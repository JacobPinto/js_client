export async function readSolversJson(): Promise<unknown> {
  const response = await fetch("/lb_solver");

  if (!response.ok) {
    throw new Error(`Unable to read solvers: ${response.status}`);
  }

  return response.json();
}

export async function readGridJson(): Promise<unknown> {
  const response = await fetch("/grid");

  if (!response.ok) {
    throw new Error(`Unable to read grids: ${response.status}`);
  }

  return response.json();
}

export async function readGeometryJson(): Promise<unknown> {
  const response = await fetch("/geometry");

  if (!response.ok) {
    throw new Error(`Unable to read geometry: ${response.status}`);
  }

  return response.json();
}
