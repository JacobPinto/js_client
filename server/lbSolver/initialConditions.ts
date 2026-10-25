
// Class for Initial Conditions
export class InitialConditions {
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