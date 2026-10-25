

export enum BoundaryType {
  ConstantVelocityWall = "constant_velocity_wall",
  bounceBack = "bounce_back",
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