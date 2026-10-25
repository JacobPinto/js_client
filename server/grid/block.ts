
export class Block {
  private _id: number;
  private _nbPoints: number[];
  private _startCoords: number[];
  private _endCoords: number[];

  constructor(
    blockId: number,
    nb_points: number[],
    start_coords: number[],
    end_coords: number[]
  ) {
    this._id = blockId;
    this._nbPoints = nb_points;
    this._startCoords = start_coords;
    this._endCoords = end_coords;
  }

  get id() {
    return this._id;
  }

  get nbPoints() {
    return this._nbPoints;
  }

  get startCoords() {
    return this._startCoords;
  }

  get endCoords() {
    return this._endCoords;
  }
}
