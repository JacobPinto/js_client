import { expect, isNumberArray } from "../base/serializable.js";

export interface BlockData {
  id: number;
  nbPoints: number[];
  startCoords: number[];
  endCoords: number[];
}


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

  serialize(): BlockData {
    return {
      id: this._id,
      nbPoints: this._nbPoints,
      startCoords: this._startCoords,
      endCoords: this._endCoords,
    };
  }

  static deserialize(data: BlockData): Block {
    expect(Number.isInteger(data?.id), "block id");
    expect(isNumberArray(data.nbPoints), "block nbPoints");
    expect(isNumberArray(data.startCoords), "block startCoords");
    expect(isNumberArray(data.endCoords), "block endCoords");
    return new Block(data.id, data.nbPoints, data.startCoords, data.endCoords);
  }
}
