export type TreeNodeType =
  | "object"
  | "array"
  | "string"
  | "number"
  | "boolean"
  | "null";

export interface TreeNode {
  key: string;
  value?: unknown;
  type: TreeNodeType;
  children?: TreeNode[];
}
