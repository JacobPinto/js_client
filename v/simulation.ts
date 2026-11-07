import { ControllerSimEngine } from "../c/controllerSimEngine.js";
import { Workbench } from "./workbench.js";
import type { Observer } from "../m/modelObserver.js";

export class Simulation implements Observer {
  private _container: HTMLDivElement;
  private _simulationSelector: HTMLSelectElement;
  private _status: HTMLSpanElement;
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
    createButton.textContent = "Create Simulation";
    createButton.className =
      "px-5 py-2 rounded-md bg-blue-600 font-medium text-white hover:bg-blue-700 disabled:opacity-50";
    createButton.addEventListener("click", async () => {
      createButton.disabled = true;
      this.setStatus("Creating simulation...");
      try {
        await this._controller.createSimulation();
        this._workbench.getElement().classList.remove("hidden");
        this._workbench.getElement().setAttribute("aria-hidden", "false");
        this._onExplorerModeChange("Simulation");
        this.setStatus(`Simulation ${this._controller.simulationId} created`);
      } catch (error) {
        this.setStatus(`Unable to create simulation: ${this.errorMessage(error)}`);
      } finally {
        createButton.disabled = false;
      }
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
        this.setStatus(`Simulation ${simulationId} selected`);
      } catch (error) {
        this._simulationSelector.value = String(this._controller.simulationId);
        this.setStatus(`Unable to select simulation: ${this.errorMessage(error)}`);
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
      this.setStatus(`Launching simulation ${this._controller.simulationId}...`);
      const launched = await this.onLaunchSimulation();
      this.setStatus(
        launched
          ? `Simulation ${this._controller.simulationId} launched`
          : "Simulation launch failed",
      );
      launchButton.disabled = false;
    });

    this._status = document.createElement("span");
    this._status.className = "text-sm text-gray-600";
    this._status.setAttribute("aria-live", "polite");

    header.append(
      createButton,
      this._simulationSelector,
      openWorkbenchButton,
      launchButton,
      this._status,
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

  private setStatus(message: string): void {
    this._status.textContent = message;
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