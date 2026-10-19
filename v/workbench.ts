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
  private _simulationId = 0;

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

    const createSimulationButton = document.createElement("button");
    createSimulationButton.type = "button";
    createSimulationButton.className =
      "m-2 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white shadow-sm hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
    createSimulationButton.setAttribute("aria-label", "Create simulation");

    const createIcon = document.createElement("span");
    createIcon.textContent = "+";
    createIcon.className = "text-2xl leading-none";
    createIcon.setAttribute("aria-hidden", "true");

    const createLabel = document.createElement("span");
    createLabel.textContent = "New Simulation";
    createSimulationButton.append(createIcon, createLabel);

    const simulationIdLabel = document.createElement("span");
    simulationIdLabel.className =
      "mr-3 text-sm font-medium text-gray-600";
    simulationIdLabel.setAttribute("aria-live", "polite");
    simulationIdLabel.textContent = "Simulation ID: —";

    createSimulationButton.addEventListener("click", () => {
      this._simulationId += 1;
      simulationIdLabel.textContent = `Simulation ID: ${this._simulationId}`;
    });

    this._toolbarSelector.append(createSimulationButton, simulationIdLabel);

    this._toolbars.forEach((toolbar) => {
      const selectorGroup = document.createElement("div");
      selectorGroup.className = "inline-flex items-stretch";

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

        this.showToolbar(toolbar);
        onToolbarChange?.(toolbar.getName());
      };

      const addButton = document.createElement("button");
      addButton.type = "button";
      addButton.textContent = "+";
      addButton.title = `Add ${toolbar.getName()}`;
      addButton.setAttribute("aria-label", `Add ${toolbar.getName()}`);
      addButton.className =
        "px-3 py-3 border-b-2 border-transparent text-gray-600 hover:bg-gray-50 hover:text-blue-600";
      addButton.addEventListener("click", (event) => {
        event.stopPropagation();
        onToolbarAdd?.(toolbar.getName());
      });

      selectorGroup.append(button, addButton);
      this._toolbarSelector.appendChild(selectorGroup);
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

  private showToolbar(toolbar: Toolbar): void {
    this._activeToolbar = toolbar;
    this._toolbarExpanded = true;

    toolbar.renderButtons((title, view) => {
      this._overlay?.show(title, view);
    });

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
