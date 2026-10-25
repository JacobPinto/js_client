import { expect } from "../base/serializable.js";

export interface InitialConditionsData {
  velocity: number;
  viscosity: number;
}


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

  serialize(): InitialConditionsData {
    return { velocity: this._velocity, viscosity: this._viscosity };
  }

  static deserialize(data: InitialConditionsData): InitialConditions {
    expect(typeof data?.velocity === "number", "initial conditions velocity");
    expect(typeof data.viscosity === "number", "initial conditions viscosity");
    return new InitialConditions(data.velocity, data.viscosity);
  }
}