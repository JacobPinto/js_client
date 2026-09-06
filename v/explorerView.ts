import { icons } from "./assets/icons.js";
import type { TreeNode } from "../explorer/explorer/TreeNode.js";
import { readSolversJson, readGeometryJson, readGridJson } from "../explorer/explorer/inputReader.js";
import { jsonToTree } from "../explorer/explorer/jsonTreeBuilder.js";

/**
 * ExplorerView manages a collapsible tree view panel for displaying
 * hierarchical JSON data.
 *
 * Layout behavior:
 * - Expanded width: 260px
 * - Collapsed width: 40px
 * - Height: 100% of the FIXED canvas viewport only
 * - Positioned inside the Canvas container
 * - Never reaches or covers the BottomPanel
 */
export class ExplorerView {
  private _container: HTMLDivElement;
  private _panel: HTMLDivElement;
  private _body!: HTMLDivElement;
  private _collapseButton!: HTMLButtonElement;
  // Root node of the tree structure loaded from JSON
  private _rootNode: TreeNode | null = null;
  private _collapsed = false;

  private readonly EXPANDED_WIDTH = "w-[260px]";
  private readonly COLLAPSED_WIDTH = "w-10";

  constructor() {
    /*
     * IMPORTANT:
     *
     * Explorer is an absolute child of Canvas.getElement().
     * Canvas.getElement() is fixed at 1378 x 500.
     *
     * Therefore Explorer height can only be 500px and cannot
     * extend into the BottomPanel.
     */
    this._container = document.createElement("div");

    this._container.className =
      "absolute left-0 top-0 z-30 h-full " +
      "flex-shrink-0 border-r border-gray-200 bg-white";

    this._panel = document.createElement("div");

    this._panel.className =
      `${this.EXPANDED_WIDTH} h-full ` +
      "flex flex-col text-gray-700 " +
      "transition-all duration-200 bg-white";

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
      const [solvers, grid, geometry] = await Promise.all([
        readSolversJson(),
        readGridJson(),
        readGeometryJson(),
      ]);

      this._rootNode = jsonToTree({
        solvers,
        grid,
        geometry,
      }, "simulation");

      // Render the tree in the UI
      this.renderTree();
    } catch (error) {
      console.error("Failed to load explorer data:", error);
      this._body.textContent = "Failed to load explorer data";
    }
  }

  public async refresh(): Promise<void> {
    await this.loadExplorer();
  }

  private renderTree(): void {
    this._body.innerHTML = "";

    if (this._rootNode) {
      this._body.appendChild(
        this.renderNode(this._rootNode, 0),
      );
    }
  }

  private renderNode(
    node: TreeNode,
    depth: number,
  ): HTMLElement {
    const container = document.createElement("div");

    const row = document.createElement("div");

    row.className =
      "flex items-center min-h-[24px] " +
      "hover:bg-gray-100 cursor-pointer";

    row.style.paddingLeft =
      `${depth * 14 + 4}px`;

    // Check if node is expandable (objects and arrays have children)
    const isBranch = node.type === "object" || node.type === "array";
    const spacer = document.createElement("span");

    spacer.className =
      "w-4 flex-shrink-0 flex items-center justify-center";

    if (isBranch) {
      const arrow = document.createElement("span");

      arrow.className =
        "transition-transform";

      arrow.innerHTML =
        icons.chevronRight();

      spacer.appendChild(arrow);
      row.appendChild(spacer);

      const label = document.createElement("span");

      label.className =
        "text-[13px] text-gray-700";

      label.textContent = node.key;

      row.appendChild(label);

      const children = document.createElement("div");

      children.className = "hidden";

      for (const child of node.children ?? []) {
        children.appendChild(
          this.renderNode(
            child,
            depth + 1,
          ),
        );
      }

      row.addEventListener("click", (event) => {
        event.stopPropagation();

        children.classList.toggle("hidden");
        arrow.classList.toggle("rotate-90");
      });

      container.appendChild(row);
      container.appendChild(children);

      return container;
    }

    row.appendChild(spacer);

    const key = document.createElement("span");

    key.className =
      "text-[13px] text-gray-700";

    key.textContent = node.key;

    row.appendChild(key);

    const value = document.createElement("span");

    value.className =
      "ml-2 text-[13px] text-gray-500";

    value.textContent =
      this.formatValue(node.value);

    row.appendChild(value);

    container.appendChild(row);

    return container;
  }

  private formatValue(value: unknown): string {
    if (value === null) {
      return "null";
    }

    if (typeof value === "string") {
      return `"${value}"`;
    }

    return String(value);
  }

  private _build(): void {
    const header = document.createElement("div");

    header.className =
      "h-12 flex items-center justify-between px-3 " +
      "border-b border-gray-200 flex-shrink-0 bg-white";

    const title = document.createElement("span");

    title.className =
      "text-[13px] font-medium text-gray-700";

    title.textContent = "Explorer";

    header.appendChild(title);

    const refreshButton =
      document.createElement("button");

    refreshButton.className =
      "p-1 text-gray-500 " +
      "hover:text-gray-700 " +
      "transition-colors";

    refreshButton.title = "Refresh Explorer";
    refreshButton.innerHTML = icons.refresh();
    refreshButton.addEventListener("click", () => {
      void this.refresh();
    });

    this._collapseButton =
      document.createElement("button");

    this._collapseButton.className =
      "p-1 text-gray-500 " +
      "hover:text-gray-700 " +
      "transition-colors";

    this._collapseButton.title =
      "Collapse Explorer";

    this._collapseButton.innerHTML =
      icons.chevronLeft();

    this._collapseButton.addEventListener(
      "click",
      () => this.toggle(),
    );

    header.appendChild(
      refreshButton,
    );

    header.appendChild(
      this._collapseButton,
    );

    const search =
      document.createElement("div");

    search.className =
      "px-3 py-2.5 flex-shrink-0";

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

    this._body =
      document.createElement("div");

    this._body.className =
      "flex-1 overflow-y-auto px-1 pb-2";

    const footer =
      document.createElement("div");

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

    this._panel.appendChild(header);
    this._panel.appendChild(search);
    this._panel.appendChild(this._body);
    this._panel.appendChild(footer);
  }

  public getElement(): HTMLDivElement {
    return this._container;
  }

  public toggle(): void {
    if (this._collapsed) {
      this.expand();
    } else {
      this.collapse();
    }
  }

  public collapse(): void {
    this._collapsed = true;

    this._panel.classList.remove(
      this.EXPANDED_WIDTH,
    );

    this._panel.classList.add(
      this.COLLAPSED_WIDTH,
    );

    this._body.classList.add("hidden");

    const search =
      this._panel.children[1] as HTMLElement;

    const footer =
      this._panel.children[3] as HTMLElement;

    const title =
      this._panel.children[0]
        .querySelector("span");

    search.classList.add("hidden");
    footer.classList.add("hidden");

    if (title) {
      title.classList.add("hidden");
    }

    this._collapseButton.innerHTML =
      icons.chevronRight();

    this._collapseButton.title =
      "Expand Explorer";
  }

  public expand(): void {
    this._collapsed = false;

    this._panel.classList.remove(
      this.COLLAPSED_WIDTH,
    );

    this._panel.classList.add(
      this.EXPANDED_WIDTH,
    );

    this._body.classList.remove("hidden");

    const search =
      this._panel.children[1] as HTMLElement;

    const footer =
      this._panel.children[3] as HTMLElement;

    const title =
      this._panel.children[0]
        .querySelector("span");

    search.classList.remove("hidden");
    footer.classList.remove("hidden");

    if (title) {
      title.classList.remove("hidden");
    }

    this._collapseButton.innerHTML =
      icons.chevronLeft();

    this._collapseButton.title =
      "Collapse Explorer";
  }
}