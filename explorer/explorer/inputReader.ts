type LbmInputEntry = {
  id: number;
  data: unknown;
};

export async function readInputJson(): Promise<unknown> {
  const response = await fetch("/workdir/lbm");

  if (!response.ok) {
    throw new Error(`Unable to read Lbm workdir: ${response.status}`);
  }

  const entries = (await response.json()) as LbmInputEntry[];

  const root: Record<string, Record<string, Record<string, unknown>>> = {
    workdir: {
      Lbm: {},
    },
  };

  for (const entry of entries) {
    root.workdir.Lbm[String(entry.id)] = {
      "input.json": entry.data,
    };
  }

  return root;
}
