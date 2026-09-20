import type {TreeNode, TreeNodeType} from "./TreeNode.js";

// Determine the type of a JSON value
function getType(value: unknown): TreeNodeType {
  // Handle null explicitly
  if (value === null) {
    return "null";
  }

  // Check for array before object
  if (Array.isArray(value)) {
    return "array";
  }

  // Map primitive types
  switch (typeof value) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "object":
      return "object";
    default:
      return "null";
  }
}

// Generate a key for array items, preferring an identifier field if available
function getArrayItemKey(item: unknown, index: number): string {
  if (item !== null && typeof item === "object" && !Array.isArray(item)) {
    const record = item as Record<string, unknown>;

    for (const field of ["id", "gridId", "blockId"]) {
      if (!Object.prototype.hasOwnProperty.call(record, field)) {
        continue;
      }

      const idValue = record[field];

      // Use numeric id
      if (typeof idValue === "number" && Number.isFinite(idValue)) {
        return String(idValue);
      }

      // Use non-empty string id
      if (typeof idValue === "string" && idValue.trim() !== "") {
        return idValue;
      }
    }
  }

  // Fall back to array index
  return String(index);
}

// Convert JSON to hierarchical tree structure
export function jsonToTree(value: unknown, key = "lbm"): TreeNode {
  const type = getType(value);

  // Leaf nodes: primitives and nulls 
  if (value === null || typeof value !== "object") {
    return {key, value, type};
  }

  // Branch nodes: recursively process children
  const children = Array.isArray(value)
    ? value.map((item, index) => jsonToTree(item, getArrayItemKey(item, index)))
    : Object.entries(value).map(([childKey, childValue]) =>
        jsonToTree(childValue, childKey)
      );

  return {key, type, children};
}
