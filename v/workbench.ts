import { Toolbar } from "./toolbar.js";
import { Canvas } from "./canvas.js";
import { OverlayPanel } from "./overlayPanel.js";
import { BottomPanel } from "./bottomPanel.js";

export class Workbench {
  private _toolbars: Toolbar[];

  private _container: HTMLDivElement;
  private _toolbarSelector: HTMLDivElement;
  private _toolbarContainer: HTMLDivElement;
  private _workspace: HTMLDivElement;

  private _canvas: Canvas | null;
  private _overlay: OverlayPanel | null;
  private _bottomPanel: BottomPanel | null;

  private _activeToolbar: Toolbar | null = null;
  private _toolbarExpanded: boolean = false;

  constructor(
    name: string,
    toolbars: Toolbar[],
    canvas?: Canvas,
    overlay?: OverlayPanel,
    bottomPanel?: BottomPanel,
    onToolbarChange?: (toolbarName: string) => void,
    onToolbarAdd?: (toolbarName: string) => void,
  ) {
    this._toolbars = toolbars;

    this._canvas = canvas ?? null;
    this._overlay = overlay ?? null;
    this._bottomPanel = bottomPanel ?? null;

    //
    // Root
    //

    this._container = document.createElement("div");

    this._container.className =
      "grid h-full w-full min-h-0 bg-[#eef2f7]";
    this._container.style.gridTemplateRows = "auto minmax(0, 1fr) auto";

    //
    // Toolbar selector
    //

    this._toolbarSelector = document.createElement("div");

    this._toolbarSelector.className =
      "flex items-center border-b border-gray-300 bg-white";

    //
    // Toolbar container
    //

    this._toolbarContainer = document.createElement("div");

    this._toolbarContainer.className =
      "flex flex-wrap gap-3 p-4 border-b border-gray-300 bg-white hidden";

    //
    // Workspace
    //

    this._workspace = document.createElement("div");

    this._workspace.className =
      "relative min-h-0 overflow-hidden bg-[#e9edf6]";

    const canvasWrapper = document.createElement("div");
    canvasWrapper.className =
      "absolute inset-0 flex items-start justify-start";
    canvasWrapper.style.minHeight = "0";

    if (this._canvas) {
      const canvasElement = this._canvas.getElement();
      canvasWrapper.appendChild(canvasElement);
    }

    if (this._overlay) {
      canvasWrapper.appendChild(this._overlay.getElement());
    }

    this._workspace.appendChild(canvasWrapper);

    //
    // Toolbar selector buttons
    //

    this._toolbars.forEach((toolbar) => {
      const button = document.createElement("button");

      button.textContent = toolbar.getName();

      button.className =
        "px-6 py-3 border-b-2 border-transparent font-medium text-gray-700 hover:bg-gray-50";
      button.dataset.toolbarSelector = "true";

      button.onclick = () => {
        if (this._activeToolbar === toolbar) {
          this._toolbarExpanded = !this._toolbarExpanded;

          this.updateToolbarVisibility();

          if (!this._toolbarExpanded) {
            this._overlay?.hide();
          }

          return;
        }
        this._toolbarSelector
          .querySelectorAll<HTMLButtonElement>("[data-toolbar-selector]")
          .forEach((b) => {
            b.classList.remove(
              "border-blue-500",
              "text-blue-600",
              "bg-blue-50",
            );

            b.classList.add("border-transparent", "text-gray-700");
          });

        button.classList.remove("border-transparent", "text-gray-700");

        button.classList.add("border-blue-500", "text-blue-600", "bg-blue-50");

        this.showToolbar(toolbar, onToolbarAdd);
        onToolbarChange?.(toolbar.getName());
      };

      this._toolbarSelector.appendChild(button);
    });

    //
    // Assemble
    //

    this._container.append(
      this._toolbarSelector,
      this._toolbarContainer,
      this._workspace,
    );

    if (this._bottomPanel) {
      this._container.appendChild(this._bottomPanel.getElement());
    }
  }

  private showToolbar(
    toolbar: Toolbar,
    onToolbarAdd?: (toolbarName: string) => void,
  ): void {
    this._activeToolbar = toolbar;
    this._toolbarExpanded = true;

    toolbar.renderButtons((title, view) => {
      this._overlay?.show(title, view);
    });

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.textContent = "+";
    addButton.title = `Add ${toolbar.getName()}`;
    addButton.setAttribute("aria-label", `Add ${toolbar.getName()}`);
    addButton.className =
      "px-4 py-2 rounded-md bg-gray-100 text-gray-700 " +
      "border border-gray-200 hover:bg-white hover:shadow-md " +
      "transition-all duration-200 text-sm font-medium";
    addButton.addEventListener("click", () => {
      onToolbarAdd?.(toolbar.getName());
    });
    toolbar.getElement().prepend(addButton);

    this._toolbarContainer.replaceChildren(toolbar.getElement());

    this.updateToolbarVisibility();

    this._overlay?.hide();
  }

  private updateToolbarVisibility(): void {
    if (this._toolbarExpanded) {
      this._toolbarContainer.classList.remove("hidden");
      this._container.style.gridTemplateRows =
        "auto auto minmax(0, 1fr) auto";
    } else {
      this._toolbarContainer.classList.add("hidden");
      this._container.style.gridTemplateRows = "auto minmax(0, 1fr) auto";
    }
  }

  getElement(): HTMLElement {
    return this._container;
  }
}
