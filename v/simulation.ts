import { ControllerSimEngine } from "../c/controllerSimEngine.js";
import { Workbench } from "./workbench.js";

export class Simulation {
  private _container: HTMLDivElement;
  private _createButton: HTMLButtonElement;
  private _workbench: Workbench;
  private _controller: ControllerSimEngine;
  private _onLaunch: () => void;

  constructor(
    controller: ControllerSimEngine,
    workbench: Workbench,
    onLaunch: () => void,
  ) {
    this._controller = controller;
    this._workbench = workbench;
    this._onLaunch = onLaunch;

    this._container = document.createElement("div");
    this._container.className = "flex flex-col h-full w-full min-h-0";

    const header = document.createElement("div");
    header.className =
      "flex items-center gap-3 px-6 py-3 border-b border-gray-300 bg-white";

    this._createButton = document.createElement("button");
    this._createButton.type = "button";
    this._createButton.textContent = "Simulation";
    this._createButton.className =
      "px-5 py-2 rounded-md border border-gray-300 font-medium text-gray-700 bg-white hover:bg-blue-400";
    this._createButton.setAttribute("aria-controls", "simulation-workbench");
    this._createButton.setAttribute("aria-expanded", "false");
    this._createButton.addEventListener("click", () => {
      this.onCreateSimulation();
    });

    const launchButton = document.createElement("button");
    launchButton.type = "button";
    launchButton.textContent = "Launch";
    launchButton.className =
      "px-5 py-2 rounded-md border border-gray-300 font-medium text-gray-700 bg-white hover:bg-blue-400";
    launchButton.addEventListener("click", async () => {
      await this.onLaunchSimulation();
    });

    header.append(this._createButton, launchButton);

    const workbenchElement = this._workbench.getElement();
    workbenchElement.id = "simulation-workbench";
    workbenchElement.classList.add(
      "flex-1",
      "min-h-0",
      "min-w-0",
      "overflow-hidden",
      "hidden",
    );

    this._container.append(header, workbenchElement);
  }

  private onCreateSimulation(): void {
    this._workbench.getElement().classList.remove("hidden");
    this._createButton.setAttribute("aria-expanded", "true");
  }

  private async onLaunchSimulation(): Promise<void> {
    this._onLaunch();

    const lbId = this._controller.model.lbId.getData();

    if (lbId == null || Number.isNaN(lbId)) {
      console.error("Invalid lbId");
      return;
    }

    await this._controller.onClickLaunch(lbId);
  }

  getElement(): HTMLElement {
    return this._container;
  }
}