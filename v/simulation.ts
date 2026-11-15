import { ControllerSimEngine } from "../c/controllerSimEngine.js";
import { Workbench } from "./workbench.js";
import type { Observer } from "../m/modelObserver.js";
import { icons } from "./assets/icons.js";

export class Simulation implements Observer {
  private _container: HTMLDivElement;
  private _simulationSelector: HTMLSelectElement;
  private _workbench: Workbench;
  private _controller: ControllerSimEngine;
  private _onExplorerModeChange: (mode: "Simulation" | "Launch") => void;

  constructor(
    controller: ControllerSimEngine,
    workbench: Workbench,
    onExplorerModeChange: (mode: "Simulation" | "Launch") => void,
  ) {
    this._controller = controller;
    this._workbench = workbench;
    this._onExplorerModeChange = onExplorerModeChange;

    this._container = document.createElement("div");
    this._container.className = "flex flex-col h-full w-full min-h-0";

    const header = document.createElement("div");
    header.className =
      "flex flex-wrap items-center gap-3 px-6 py-3 border-b border-gray-300 bg-white";

    const createButton = document.createElement("button");
    createButton.type = "button";
    createButton.title = "Create Simulation";
    createButton.setAttribute("aria-label", "Create Simulation");
    const createIcon = document.createElement("span");
    createIcon.innerHTML = icons.plus("h-4 w-4");
    createIcon.setAttribute("aria-hidden", "true");
    createButton.append(createIcon);
    createButton.className =
      "inline-flex items-center justify-center p-3 rounded-md bg-blue-600 " +
      "font-medium text-white hover:bg-blue-700 disabled:opacity-50";
    createButton.addEventListener("click", async () => {
      createButton.disabled = true;
      try {
        await this._controller.createSimulation();
      } catch (error) {
        this._controller.model.setOutputMessage(
          `Unable to create simulation: ${this.errorMessage(error)}`,
        );
      } finally {
        createButton.disabled = false;
      }
    });

    const simulationButton = document.createElement("button");
    simulationButton.type = "button";
    simulationButton.textContent = "Simulation";
    simulationButton.className =
      "px-5 py-2 rounded-md border border-gray-300 font-medium text-gray-700 bg-white hover:bg-gray-100";
    simulationButton.addEventListener("click", () => {
      this._onExplorerModeChange("Simulation");
      this._workbench.getElement().classList.remove("hidden");
      this._workbench.getElement().setAttribute("aria-hidden", "false");
    });

    this._simulationSelector = document.createElement("select");
    this._simulationSelector.className =
      "rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-700";
    this._simulationSelector.setAttribute("aria-label", "Select simulation");
    this._simulationSelector.addEventListener("change", async () => {
      const simulationId = Number(this._simulationSelector.value);
      try {
        await this._controller.selectSimulation(simulationId);
        this._onExplorerModeChange("Simulation");
      } catch (error) {
        this._simulationSelector.value = String(this._controller.simulationId);
        this._controller.model.setOutputMessage(
          `Unable to select simulation: ${this.errorMessage(error)}`,
        );
      }
    });

    const openWorkbenchButton = document.createElement("button");
    openWorkbenchButton.type = "button";
    openWorkbenchButton.textContent = "Open Workbench";
    openWorkbenchButton.className =
      "px-5 py-2 rounded-md border border-gray-300 font-medium text-gray-700 bg-white hover:bg-gray-100";
    openWorkbenchButton.addEventListener("click", () => {
      this._workbench.getElement().classList.remove("hidden");
      this._workbench.getElement().setAttribute("aria-hidden", "false");
    });

    const launchButton = document.createElement("button");
    launchButton.type = "button";
    launchButton.textContent = "Launch Simulation";
    launchButton.className =
      "px-5 py-2 rounded-md border border-gray-300 font-medium text-gray-700 bg-white hover:bg-green-100";
    launchButton.addEventListener("click", async () => {
      this._onExplorerModeChange("Launch");
      launchButton.disabled = true;
      await this.onLaunchSimulation();
      launchButton.disabled = false;
    });

    header.append(
      simulationButton,
      createButton,
      this._simulationSelector,
      openWorkbenchButton,
      launchButton,
    );

    const workbenchElement = this._workbench.getElement();
    workbenchElement.id = "simulation-workbench";
    workbenchElement.classList.add(
      "flex-1",
      "min-h-0",
      "min-w-0",
      "overflow-hidden",
      "hidden",
    );
    workbenchElement.setAttribute("aria-hidden", "true");

    this._container.append(header, workbenchElement);
  }

  public update(data: unknown): void {
    const simulations =
      data && typeof data === "object" && "simulations" in data
        ? (data as { simulations?: unknown }).simulations
        : undefined;
    if (!Array.isArray(simulations)) return;

    const selectedId = this._controller.simulationId;
    this._simulationSelector.replaceChildren();
    for (const item of simulations) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const id = Number(record.id ?? record.simulationId);
      if (!Number.isInteger(id)) continue;

      const option = document.createElement("option");
      option.value = String(id);
      option.textContent = `Simulation ${id}`;
      option.selected = id === selectedId;
      this._simulationSelector.appendChild(option);
    }

    if (this._simulationSelector.options.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "No simulations";
      option.disabled = true;
      option.selected = true;
      this._simulationSelector.appendChild(option);
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  private async onLaunchSimulation(): Promise<boolean> {
    return this._controller.onClickLaunch();
  }

  getElement(): HTMLElement {
    return this._container;
  }
}