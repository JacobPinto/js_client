import fs from "fs";
import path from "path";

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/**
 * Contract for anything that can be saved to and restored from plain JSON.
 * serialize() must return JSON-safe data only (no Maps, Dates or class instances), and
 * deserialize() must rebuild state from exactly that shape. Paths derived from the parent
 * folder are not stored so snapshots stay relocatable.
 */
export interface Serializable<T extends object = object> {
  serialize(): T;
  deserialize(data: T): void;
}

export const SERIALIZE_VERSION = 1;

export function writeJsonAtomic(filePath: string, data: object): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, filePath);
}

export function readJson<T = unknown>(filePath: string): T | undefined {
  if (!fs.existsSync(filePath)) return undefined;
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

export function expect(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(`Invalid snapshot: ${message}`);
}

export function isNumberArray(v: unknown): v is number[] {
  return Array.isArray(v) && v.every((n) => typeof n === "number" && Number.isFinite(n));
}
