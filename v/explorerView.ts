import { icons } from "./assets/icons.js";
import type { Observer } from "../m/modelObserver.js";
import type { TreeNode } from "../explorer/TreeNode.js";
import { jsonToTree } from "../explorer/jsonTreeBuilder.js";

export type ExplorerSelectionType = "lb_solver" | "grid" | "geometry";

export type ExplorerEditField =
  | "eqn_str"
  | "initial_conditions"
  | "run"
  | "boundary_condition";

export interface ExplorerSelection {
  type: ExplorerSelectionType;
  id: number;
}

export interface ExplorerEditTarget {
  entityType: ExplorerSelectionType;
  lbId: number;
  field: ExplorerEditField;
  bcId?: number;
}

export interface ExplorerRenderContext {
  lbId?: number;
  path: string[];
}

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
export class ExplorerView implements Observer {
  private _container: HTMLDivElement;
  private _panel: HTMLDivElement;
  private _body!: HTMLDivElement;
  private _collapseButton!: HTMLButtonElement;
  // Root node of the tree structure loaded from JSON
  private _rootNode: TreeNode | null = null;
  private _state: unknown;
  private _activeToolbar: string | null = null;
  private _collapsed = false;
  private _selectionHandler: ((selection: ExplorerSelection) => void) | null = null;
  private _editHandler: ((target: ExplorerEditTarget) => void) | null = null;
  private _launchHandler: ((lbId: number) => void) | null = null;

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
  }

  public update(data: unknown): void {
    this.refresh(data);
  }

  public refresh(data: unknown): void {
    this._state = data;
    this._rootNode = this._activeToolbar
      ? jsonToTree(
          this.getActiveToolbarData(data),
          this._activeToolbar === "Launch" ? "Lbm" : this._activeToolbar,
        )
      : null;
    this.renderTree();
  }

  public setActiveToolbar(toolbarName: string): void {
    this._activeToolbar = toolbarName;

    if (this._state !== undefined) {
      this.refresh(this._state);
    }
  }

  public setOnSelection(handler: (selection: ExplorerSelection) => void): void {
    this._selectionHandler = handler;
  }

  public setOnEdit(handler: (target: ExplorerEditTarget) => void): void {
    this._editHandler = handler;
  }

  public setOnLaunch(handler: (lbId: number) => void): void {
    this._launchHandler = handler;
  }

  private getActiveToolbarData(data: unknown): unknown {
    if (!this._activeToolbar || !data || typeof data !== "object") {
      return data;
    }

    const state = data as Record<string, unknown>;
    if (this._activeToolbar === "Launch") {
      const launch = state.launch;
      if (launch && typeof launch === "object" && "Lbm" in launch) {
        return launch.Lbm;
      }
      return {};
    }

    const stateKey: Record<string, string> = {
      Geometry: "geometry",
      Grid: "grid",
      "LB Solver": "solvers",
    };
    const key = stateKey[this._activeToolbar];

    return key ? state[key] : {};
  }

  private renderTree(): void {
    this._body.innerHTML = "";

    if (this._rootNode) {
      this._body.appendChild(
        this.renderNode(this._rootNode, 0, { path: [] }),
      );
    }
  }

  private getEditTarget(
    node: TreeNode,
    context: ExplorerRenderContext,
  ): ExplorerEditTarget | null {
    const lbId = context.lbId;

    if (node.key === "eqn_str" && lbId != null) {
      return {
        entityType: "lb_solver",
        lbId,
        field: "eqn_str",
      };
    }

    if (node.key === "initial_conditions" && lbId != null) {
      return {
        entityType: "lb_solver",
        lbId,
        field: "initial_conditions",
      };
    }

    if (node.key === "run" && lbId != null) {
      return {
        entityType: "lb_solver",
        lbId,
        field: "run",
      };
    }

    if (
      node.key &&
      /^\d+$/.test(String(node.key)) &&
      context.path[context.path.length - 1] === "boundary_conditions" &&
      lbId != null
    ) {
      return {
        entityType: "lb_solver",
        lbId,
        field: "boundary_condition",
        bcId: Number(node.key),
      };
    }

    return null;
  }

  private getSelectionForNode(node: TreeNode): ExplorerSelection | null {
    const typeMap: Record<string, ExplorerSelectionType> = {
      Geometry: "geometry",
      Grid: "grid",
      "LB Solver": "lb_solver",
    };

    const type = this._activeToolbar ? typeMap[this._activeToolbar] : undefined;

    if (!type) {
      return null;
    }

    const rawId =
      node.key && /^\d+$/.test(String(node.key))
        ? Number(node.key)
        : node.children?.reduce<number | null>((value, child) => {
            if (value !== null) {
              return value;
            }

            if (["id", "gridId", "lbId", "blockId"].includes(child.key)) {
              const maybeNumber = Number(child.value);
              return Number.isFinite(maybeNumber) ? maybeNumber : null;
            }

            return null;
          }, null);

    if (typeof rawId !== "number" || Number.isNaN(rawId)) {
      return null;
    }

    return { type, id: rawId };
  }

  private emitSelection(node: TreeNode): void {
    if (!this._selectionHandler) {
      return;
    }

    const selection = this.getSelectionForNode(node);
    if (selection) {
      this._selectionHandler(selection);
    }
  }

  private renderNode(
    node: TreeNode,
    depth: number,
    context: ExplorerRenderContext = { path: [] },
  ): HTMLElement {
    const container = document.createElement("div");
    const nextContext: ExplorerRenderContext = {
      ...context,
      path: [...context.path, node.key],
    };

    if (
      node.key &&
      /^\d+$/.test(String(node.key)) &&
      context.path[context.path.length - 1] !== "boundary_conditions"
    ) {
      nextContext.lbId = Number(node.key);
    }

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

      if (
        this._activeToolbar === "Launch" &&
        depth === 1 &&
        /^\d+$/.test(node.key)
      ) {
        const launchButton = document.createElement("button");
        launchButton.type = "button";
        launchButton.className =
          "ml-auto mr-1 p-1 text-gray-500 hover:text-green-600 transition-colors";
        launchButton.title = `Launch solver ${node.key}`;
        launchButton.setAttribute("aria-label", `Launch solver ${node.key}`);
        launchButton.innerHTML = icons.play();
        launchButton.addEventListener("click", (event) => {
          event.stopPropagation();
          this._launchHandler?.(Number(node.key));
        });
        row.appendChild(launchButton);
      }

      const editTarget = this.getEditTarget(node, context);
      if (editTarget && this._editHandler) {
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className =
          "ml-auto mr-1 p-1 text-gray-500 hover:text-blue-600 transition-colors";
        editButton.title = `Edit ${node.key}`;
        editButton.setAttribute("aria-label", `Edit ${node.key}`);
        editButton.innerHTML = icons.edit();
        editButton.addEventListener("click", (event) => {
          event.stopPropagation();
          this._editHandler?.(editTarget);
        });
        row.appendChild(editButton);
      }

      const children = document.createElement("div");

      const isLaunchRoot = this._activeToolbar === "Launch" && depth === 0;
      children.className = isLaunchRoot ? "" : "hidden";
      if (isLaunchRoot) {
        arrow.classList.add("rotate-90");
      }

      for (const child of node.children ?? []) {
        children.appendChild(
          this.renderNode(
            child,
            depth + 1,
            nextContext,
          ),
        );
      }

      row.addEventListener("click", (event) => {
        event.stopPropagation();
        this.emitSelection(node);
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

    const editTarget = this.getEditTarget(node, context);
    if (editTarget && this._editHandler) {
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className =
        "ml-auto mr-1 p-1 text-gray-500 hover:text-blue-600 transition-colors";
      editButton.title = `Edit ${node.key}`;
      editButton.setAttribute("aria-label", `Edit ${node.key}`);
      editButton.innerHTML = icons.edit();
      editButton.addEventListener("click", (event) => {
        event.stopPropagation();
        this._editHandler?.(editTarget);
      });
      row.appendChild(editButton);
    }

    row.addEventListener("click", (event) => {
      event.stopPropagation();
      this.emitSelection(node);
    });

    container.appendChild(row);

    return container;
  }

  private formatValue(value: unknown): string {
    if (value === "") {
      return "";
    }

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