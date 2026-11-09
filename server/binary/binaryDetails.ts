/**
 * Immutable launch configuration describing which binary and positional
 * arguments a solver run needs. Exposes only getters so that once a
 * BinaryDetails instance is constructed, its configuration cannot be
 * mutated by anything holding a reference to it.
 *
 * This class is intentionally generic — it does not hardcode any specific
 * solver's binary name or arguments. Each solver type (e.g. LBSolver) is
 * responsible for constructing its own BinaryDetails with the values that
 * apply to it, so future solver types can supply their own binaries and
 * arguments without touching this file.
 */
export class BinaryDetails {
  private readonly _solverName: string;
  private readonly _solverShortName: string;
  private readonly _binaryName: string;
  private readonly _binaryArgs: string[];

  constructor(solverName: string, solverShortName: string, binaryName: string, binaryArgs: string[]) {
    this._solverName = solverName;
    this._solverShortName = solverShortName;
    this._binaryName = binaryName;
    this._binaryArgs = [...binaryArgs];
  }

  get solverName(): string {
    return this._solverName;
  }

  get solverShortName(): string {
    return this._solverShortName;
  }

  get binaryName(): string {
    return this._binaryName;
  }

  get binaryArgs(): string[] {
    // Return a copy so callers cannot mutate the internal array.
    return [...this._binaryArgs];
  }
}
