

import { expect, isNumberArray } from "../base/serializable.js";

export enum BoundaryType {
  ConstantVelocityWall = "constant_velocity_wall",
  bounceBack = "bounce_back",
}

export interface BoundaryConditionData {
  id: number;
  type: BoundaryType;
  data?: number[];
  norm: number[];
}

// Base Class for Boundary Conditions
export class BoundaryConditionBase  {
  private _bcId: number;
  private _type: BoundaryType;
  private _data?: number[];
  private _norm: number[];

  constructor( bcId: number, bctype: BoundaryType, data: number[] | undefined, norm: number[] ) {
    this._bcId = bcId;
    this._type = bctype;
    this._data = data;
    this._norm = norm;
  }

  get bcId() {
    return this._bcId;
  }

  get type() {
    return this._type;
  }

  get data() {
    return this._data;
  }

  get norm() {
    return this._norm;
  }

  serialize(): BoundaryConditionData {
    return { id: this._bcId, type: this._type, ...(this._data ? { data: this._data } : {}), norm: this._norm };
  }
}


class ConstantVelocityWall extends BoundaryConditionBase {

  constructor(bcId: number, data: number[] | undefined, norm: number[]) {
    super(bcId, BoundaryType.ConstantVelocityWall, data, norm);
  }
}


class BounceBack extends BoundaryConditionBase {
  constructor(bcId: number, norm: number[]) {
    super(bcId, BoundaryType.bounceBack, undefined, norm);
  }
}


export class BoundaryConditionFactory {

  static deserialize(data: BoundaryConditionData): BoundaryConditionBase {
    expect(Number.isInteger(data?.id), "boundary condition id");
    expect(Object.values(BoundaryType).includes(data.type), "boundary condition type");
    expect(data.data === undefined || isNumberArray(data.data), "boundary condition data");
    expect(isNumberArray(data.norm), "boundary condition norm");
    return BoundaryConditionFactory.create(data.type, data.id, data.data, data.norm);
  }

  static create( type: BoundaryType, bcId: number, data?: number[], norm: number[] = [0] ): BoundaryConditionBase {
    switch (type) {
      case BoundaryType.ConstantVelocityWall:
        return new ConstantVelocityWall(bcId, data, norm);

      case BoundaryType.bounceBack:
        return new BounceBack(bcId, norm);

      default:
        throw new Error(`Unsupported Boundary Type: ${type}`);
    }
  }
}