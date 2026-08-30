import {icons} from "./assets/icons.js";
import type {TreeNode} from "../explorer/explorer/TreeNode.js";
import {readInputJson} from "../explorer/explorer/inputReader.js";
import {jsonToTree} from "../explorer/explorer/jsonTreeBuilder.js";

/**
 * ExplorerView manages a collapsible tree view panel for displaying hierarchical JSON data.
 * It handles rendering, expanding/collapsing nodes, and collapsing the entire panel.
 */
export class ExplorerView {
  private _container: HTMLDivElement;
  private _panel: HTMLDivElement;
  private _body!: HTMLDivElement;
  private _collapseButton!: HTMLButtonElement;
  // Root node of the tree structure loaded from JSON
  private _rootNode: TreeNode | null = null;

  private _collapsed = false;

  constructor() {
    this._container = document.createElement("div");

    this._container.className =
      "h-full flex-shrink-0 border-r border-gray-200 bg-white";

    this._panel = document.createElement("div");

    this._panel.className =
      "w-[260px] h-full flex flex-col text-gray-700 transition-all duration-200 bg-white";

    this._build();

    this._container.appendChild(this._panel);
    // Load and render tree data asynchronously
    void this.loadExplorer();
  }

  /**
   * Asynchronously loads JSON data and converts it to a tree structure for display.
   */
  private async loadExplorer(): Promise<void> {
    try {
      // Read JSON data from input file
      const json = await readInputJson();
      // Convert flat JSON to hierarchical tree structure
      this._rootNode = jsonToTree(json);
      // Render the tree in the UI
      this.renderTree();
    } catch (error) {
      console.error("Failed to load input.json:", error);
      this._body.textContent = "Failed to load input.json";
    }
  }

  /**
   * Clears the tree view and renders all nodes starting from the root.
   */
  private renderTree(): void {
    // Clear any existing tree nodes
    this._body.innerHTML = "";

    // Render root node and all descendants
    if (this._rootNode) {
      this._body.appendChild(this.renderNode(this._rootNode, 0));
    }
  }

  private renderNode(node: TreeNode, depth: number): HTMLElement {
    const container = document.createElement("div");
    const row = document.createElement("div");
    row.className =
      "flex items-center min-h-[24px] hover:bg-gray-100 cursor-pointer";
    row.style.paddingLeft = `${depth * 14 + 4}px`;

    // Check if node is expandable (objects and arrays have children)
    const isBranch = node.type === "object" || node.type === "array";
    const spacer = document.createElement("span");
    spacer.className = "w-4 flex-shrink-0 flex items-center justify-center";

    // Render expandable node with children
    if (isBranch) {
      // Create expandable arrow icon
      const arrow = document.createElement("span");
      arrow.className = "transition-transform";
      arrow.innerHTML = icons.chevronRight();
      spacer.appendChild(arrow);
      row.appendChild(spacer);

      // Add node key (name) label
      const label = document.createElement("span");
      label.className = "text-[13px] text-gray-700";
      label.textContent = node.key;
      row.appendChild(label);

      // Create container for child nodes, initially hidden
      const children = document.createElement("div");
      children.className = "hidden";
      for (const child of node.children ?? []) {
        children.appendChild(this.renderNode(child, depth + 1));
      }

      // Toggle children visibility and arrow rotation on click
      row.addEventListener("click", (event) => {
        event.stopPropagation();
        children.classList.toggle("hidden");
        arrow.classList.toggle("rotate-90");
      });

      container.appendChild(row);
      container.appendChild(children);
      return container;
    }

    // Render leaf node (no children)
    row.appendChild(spacer);
    const key = document.createElement("span");
    key.className = "text-[13px] text-gray-700";
    key.textContent = node.key;
    row.appendChild(key);

    // Display formatted value next to key
    const value = document.createElement("span");
    value.className = "ml-2 text-[13px] text-gray-500";
    value.textContent = this.formatValue(node.value);
    row.appendChild(value);
    container.appendChild(row);
    return container;
  }

  /**
   * Formats a value for display in the tree view.
   * @param value - The value to format
   * @returns String representation with proper formatting (quotes for strings, etc.)
   */
  private formatValue(value: unknown): string {
    if (value === null) {
      return "null";
    }

    if (typeof value === "string") {
      return `"${value}"`;
    }

    return String(value);
  }

  /**
   * Builds the UI structure: header, search bar, tree body, and footer.
   */
  private _build(): void {
    const header = document.createElement("div");

    header.className =
      "h-12 flex items-center justify-between px-3 " +
      "border-b border-gray-200 flex-shrink-0 bg-white";

    header.innerHTML = `
      <span class="text-[13px] font-medium text-gray-700">
        Explorer
      </span>
    `;

    this._collapseButton = document.createElement("button");

    this._collapseButton.className =
      "p-1 text-gray-500 hover:text-gray-700 transition-colors";

    this._collapseButton.title = "Collapse Explorer";

    this._collapseButton.innerHTML = icons.chevronLeft();

    this._collapseButton.addEventListener("click", () => {
      this.toggle();
    });

    header.appendChild(this._collapseButton);

    // Create search input section (currently non-functional)

    const search = document.createElement("div");

    search.className = "px-3 py-2.5 flex-shrink-0";

    search.innerHTML = `
      <div
        class="flex items-center gap-2
               bg-gray-50
               rounded-md
               px-2.5 py-1.5
               border border-gray-200"
      >
        <span class="text-gray-500">
          ${icons.search()}
        </span>

        <input
          type="text"
          placeholder="Search..."
          class="bg-transparent
                 outline-none
                 placeholder:text-gray-500
                 text-gray-700
                 text-[13px]
                 w-full"
        />
      </div>
    `;

    /* Tree area */

    this._body = document.createElement("div");

    this._body.className =
      "flex-1 overflow-y-auto px-1 pb-2";

    /* Footer */

    const footer = document.createElement("div");

    footer.className =
      "h-9 flex items-center justify-end px-2 " +
      "border-t border-gray-200 flex-shrink-0 bg-white";

    footer.innerHTML = `
      <button
        class="p-1 text-gray-500
               hover:text-gray-700
               transition-colors"
        title="Add"
      >
        ${icons.plus()}
      </button>
    `;

    // Assemble all sections into the panel
    this._panel.appendChild(header);
    this._panel.appendChild(search);
    this._panel.appendChild(this._body);
    this._panel.appendChild(footer);
  }

  /**
   * Returns the DOM element for the explorer panel.
   */
  public getElement(): HTMLDivElement {
    return this._container;
  }

  /**
   * Toggles between collapsed and expanded states.
   */
  public toggle(): void {
    if (this._collapsed) {
      this.expand();
    } else {
      this.collapse();
    }
  }

  public collapse(): void {
    this._collapsed = true;

    this._panel.classList.remove("w-[260px]");
    this._panel.classList.add("w-10");

    // Hide tree body
    this._body.classList.add("hidden");

    // Hide search, footer, and title text
    const search = this._panel.children[1] as HTMLElement;
    const footer = this._panel.children[3] as HTMLElement;
    const title = this._panel.children[0].querySelector("span");

    search.classList.add("hidden");
    footer.classList.add("hidden");

    if (title) {
      title.classList.add("hidden");
    }

    // Update button icon to indicate expand action
    this._collapseButton.innerHTML = icons.chevronRight();
    this._collapseButton.title = "Expand Explorer";
  }

  /**
   * Expands the panel to show full explorer interface.
   */
  public expand(): void {
    this._collapsed = false;

    this._panel.classList.remove("w-10");
    this._panel.classList.add("w-[260px]");

    this._body.classList.remove("hidden");

    const search = this._panel.children[1] as HTMLElement;
    const footer = this._panel.children[3] as HTMLElement;
    const title = this._panel.children[0].querySelector("span");

    search.classList.remove("hidden");
    footer.classList.remove("hidden");

    if (title) {
      title.classList.remove("hidden");
    }

    // Update button icon to indicate collapse action
    this._collapseButton.innerHTML = icons.chevronLeft();
    this._collapseButton.title = "Collapse Explorer";
  }
}