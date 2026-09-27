import {
  InputElement,
  RadioButton,
  TextEntryWithButton,
  TextEntryWithDropdownAndButton,
  FileEntry,
  ActionButton,
  Dropdown,
} from "./button.js";
import { ButtonBuilder } from "./buttonBuilder.js";
import { Toolbar } from "./toolbar.js";
import { Workbench } from "./workbench.js";
import { Canvas } from "./canvas.js";
import { OverlayPanel } from "./overlayPanel.js";
import { Dimensions, ShaderType, VertexFormat } from "../m/modelEnums.js";
import { SpeedUnit, AccelerationUnit } from "../m/quantities.js";
import { OutputPanel } from "./outputPanel.js";
import { MouseHelpPanel } from "./mouseHelpPanel.js";
import { BottomPanel } from "./bottomPanel.js";
import { ControllerSimEngine } from "../c/controllerSimEngine.js";
import { ExplorerView } from "./explorerView.js";

export class ViewSimEngine {
  private _controller: ControllerSimEngine;
  private _workbench: Workbench;
  private _buttons: InputElement[] = [];
  private _explorerView: ExplorerView;
  private _canvas: Canvas | null = null;
  private _output: OutputPanel | null = null;
  private _log: OutputPanel | null = null;
  private _mouseHelp: MouseHelpPanel | null = null;
  private _bottomPanel: BottomPanel | null = null;
  private _overlay: OverlayPanel | null = null;
  private _explorerEditForms: Partial<
    Record<
      "eqn_str" | "initial_conditions" | "run" | "boundary_condition",
      TextEntryWithButton | TextEntryWithDropdownAndButton
    >
  >;

  constructor(controller: ControllerSimEngine) {
    this._controller = controller;

    // Create ButtonBuilder
    let buttonBuilder = new ButtonBuilder(controller);

    //  Dimensions Button
    const dimensionsButton = buttonBuilder
      .setButtonType(RadioButton)
      .setButtonName("Dimensions")
      .setButtonDisplayName("Dimensions")
      .setQuestions({ d2: Dimensions.D2, d3: Dimensions.D3 })
      .setOnClick(function (this: RadioButton) {
        const selected = this.getValue() as Dimensions;
        this._controller?.onClickDimensions(selected);
      })
      .build() as RadioButton;

    //  Shader Button
    const shaderButton = buttonBuilder
      .setButtonType(RadioButton)
      .setButtonName("ShaderType")
      .setButtonDisplayName("Shader")
      .setQuestions({ flat: ShaderType.Flat, smooth: ShaderType.Smooth })
      .setOnClick(function (this: RadioButton) {
        const selected = this.getValue() as ShaderType;
        this._controller?.onClickShaderType?.(selected);
      })
      .setUpdate(function (this: RadioButton, dim: Dimensions) {
        if (!this._controller) return;
        if (!this._form) return;

        console.log(`[ShaderButton] Reacting to dimension: ${dim}`);
        const radios = this._form.querySelectorAll(
          'input[type="radio"]',
        ) as NodeListOf<HTMLInputElement>;
        const targetShader =
          dim === Dimensions.D2 ? ShaderType.Flat : ShaderType.Smooth;

        radios.forEach((r) => {
          r.disabled = false;
          if (r.value === targetShader) {
            r.checked = true;
            this._controller.onClickShaderType(targetShader);
            console.log(`Shader auto-selected: ${targetShader}`);
          } else if (dim === Dimensions.D2 && r.value === ShaderType.Smooth) {
            r.disabled = true;
          }
        });
      })
      .build() as RadioButton;

    // Vertex Button
    const vertexButton = buttonBuilder
      .setButtonType(RadioButton)
      .setButtonName("VertexFormat")
      .setButtonDisplayName("Vertex Format")
      .setQuestions({
        list: VertexFormat.List,
        strip: VertexFormat.Strip,
        index: VertexFormat.Index,
      })
      .setOnClick(function (this: RadioButton) {
        const selected = this.getValue() as VertexFormat;
        this._controller?.onClickVertexFormat?.(selected);
      })
      .build() as RadioButton;


    const physicalParams = buttonBuilder
      .setButtonType(TextEntryWithDropdownAndButton)
      .setButtonName("PhysicalParams")
      .setButtonDisplayName("Physical Params")
      .setSubmitLabel("Submit")
      .setQuestions({
        speed: "Speed",
        acceleration: "Acceleration",
      })
      .setContextObj({
        speed: {
          options: {
            kmh: "Km/h",
            ms: "m/s",
            mph: "mph",
          },
        },
        acceleration: {
          options: {
            ms2: "m/s^2",
            cms2: "cm/s^2",
            mis2: "mi/hr^2",
          },
        },
      })
      .setUpdate(function (this: TextEntryWithDropdownAndButton) {
        const speed = Number(this.getTextValue("speed"));
        const speedUnit = this.getDropdownValue("speed");

        const acc = Number(this.getTextValue("acceleration"));
        const accUnit = this.getDropdownValue("acceleration");

        if (!Number.isNaN(speed)) {
          this._controller.onSpeedValueChange(speed);
        }

        if (!Number.isNaN(acc)) {
          this._controller.onAccelerationValueChange(acc);
        }

        // map units here if needed
        const speedUnitMap: Record<string, SpeedUnit> = {
          kmh: SpeedUnit.KmPerHour,
          ms: SpeedUnit.MeterPerSecond,
          mph: SpeedUnit.MilePerHour,
        };
        const accUnitMap: Record<string, AccelerationUnit> = {
          ms2: AccelerationUnit.MeterPerSecondSquared,
          cms2: AccelerationUnit.CmPerSecondSquared,
          mis2: AccelerationUnit.MilePerHourSquared,
        };

        this._controller.onSpeedUnitChange(speedUnitMap[speedUnit]);
        this._controller.onAccelerationUnitChange(accUnitMap[accUnit]);
      })
      .setOnClick(function (this: TextEntryWithDropdownAndButton) {
        this._controller.submitPhysicalParams();
      })
      .build();

    const loadfilebutton = buttonBuilder
      .setButtonType(FileEntry)
      .setButtonName("LoadFile")
      .setButtonDisplayName("Load File")
      .setQuestions({
        file: "Select a file",
      })
      .setOnClick(function (this: FileEntry, file?: File) {
        if (file) {
          this._controller.onFileUpload(file);
        } else {
          console.warn("No file selected.");
        }
      })
      .build();

    const gridButton = buttonBuilder
      .setButtonType(TextEntryWithButton)
      .setButtonName("CreateGrid")
      .setButtonDisplayName("Create Grid")
      .setSubmitLabel("Create")
      .setQuestions({
        gridId: "Grid ID",
        blockId: "Block ID",
        nbx: "Nb Points X",
        nby: "Nb Points Y",
        startx1: "Start X",
        starty1: "Start Y",
        endx2: "End X",
        endy2: "End Y",
      })

      .setUpdate(function (this: TextEntryWithButton) {
        const gridId = Number(this.getFieldValue("gridId"));
        const blockId = Number(this.getFieldValue("blockId"));

        const nbx = Number(this.getFieldValue("nbx"));
        const nby = Number(this.getFieldValue("nby"));

        const x1 = Number(this.getFieldValue("startx1"));
        const y1 = Number(this.getFieldValue("starty1"));

        const x2 = Number(this.getFieldValue("endx2"));
        const y2 = Number(this.getFieldValue("endy2"));

        if (!Number.isNaN(gridId)) {
          this._controller.onGridIdChange(gridId);
        }

        if (!Number.isNaN(blockId)) {
          this._controller.onBlockIdChange(blockId);
        }

        if (!Number.isNaN(nbx) && !Number.isNaN(nby)) {
          this._controller.onNbPointsChange([nbx, nby]);
        }

        if (!Number.isNaN(x1) && !Number.isNaN(y1)) {
          this._controller.onStartCoordsChange([x1, y1]);
        }

        if (!Number.isNaN(x2) && !Number.isNaN(y2)) {
          this._controller.onEndCoordsChange([x2, y2]);
        }
      })

      .setOnClick(function (this: TextEntryWithButton, e: Event) {
        e.preventDefault();
        this._controller.submitGrid();
      })

      .build();

    const solverButton = buttonBuilder
      .setButtonType(TextEntryWithButton)
      .setButtonName("CreateSolver")
      .setButtonDisplayName("Create Solver")
      .setSubmitLabel("Create")
      .setQuestions({
        lbId: "LB Solver ID",
      })
      .setUpdate(function (this: TextEntryWithButton) {
        const lbId = Number(this.getFieldValue("lbId"));
        if (!Number.isNaN(lbId)) {
          this._controller.onLbIdChange(lbId);
        }
      })
      .setOnClick(function (this: TextEntryWithButton, e: Event) {
        e.preventDefault();
        const lbId = Number(this.getFieldValue("lbId"));

        if (Number.isNaN(lbId)) {
          console.error("Invalid lbId");
          return;
        }
        this._controller.onLbIdChange(lbId);
        this._controller.createSolver();
      })
      .build();

    const initialConditionsButton = buttonBuilder
      .setButtonType(TextEntryWithButton)
      .setButtonName("InitialConditions")
      .setButtonDisplayName("Initial Conditions")
      .setSubmitLabel("Submit")
      .setQuestions({
        velocity: "Velocity",
        viscosity: "Viscosity",
      })
      .setUpdate(function (this: TextEntryWithButton) {
        const velocity = Number(this.getFieldValue("velocity"));
        const viscosity = Number(this.getFieldValue("viscosity"));

        if (!Number.isNaN(velocity)) {
          this._controller.onVelocityChange(velocity);
        }

        if (!Number.isNaN(viscosity)) {
          this._controller.onViscosityChange(viscosity);
        }
      })
      .setOnClick(function (this: TextEntryWithButton, e: Event) {
        e.preventDefault();
        this._controller.submitInitialConditions();
      })
      .build();

    const eqbutton1 = buttonBuilder
      .setButtonType(TextEntryWithButton)
      .setButtonName("Equation")
      .setButtonDisplayName("Equation String")
      .setSubmitLabel("Submit")
      .setQuestions({
        eqn_str: "Equation String",
      })
      .setUpdate(function (this: TextEntryWithButton) {
        const eqn_str = this.getFieldValue("eqn_str");
        if (eqn_str) {
          this._controller.onEqn_strChange(eqn_str);
        }
      })
      .setOnClick(function (this: TextEntryWithButton, e: Event) {
        e.preventDefault();
        this._controller.submitEqnStr();
      })
      .build();

    const boundaryConditionButton = buttonBuilder
      .setButtonType(TextEntryWithDropdownAndButton)
      .setButtonName("BoundaryConditions")
      .setButtonDisplayName("Boundary Conditions")
      .setSubmitLabel("Submit")

      .setQuestions({
        bcId: "ID (auto-assigned for new)",
        type: "Type",
        norm: "Normal",
        data: "Data",
      })

      .setContextObj({
        bcId: {},
        type: {
          options: {
            constant_velocity_wall: "Constant Velocity Wall",
            bounce_back: "Bounce Back",
          },
        },
        norm: {},
        data: {},
      })

      .setUpdate(function (this: TextEntryWithDropdownAndButton) {
        const bcId = this.getTextValue("bcId");
        const type = this.getDropdownValue("type");
        const norm = this.getTextValue("norm");
        const data = this.getTextValue("data");

        // Helper parser
        const parseVector = (value: string): number[] => {
          return value
            .split(",")
            .map((v) => v.trim())
            .filter((v) => v !== "")
            .map((v) => {
              const num = Number(v);

              if (isNaN(num)) {
                throw new Error(`Invalid vector value: ${v}`);
              }

              return num;
            });
        };

        // Hide/show data field
        const rows = this._form.querySelectorAll("div");
        const dataRow = rows[3];

        if (dataRow) {
          (dataRow as HTMLElement).style.display =
            type === "constant_velocity_wall" ? "flex" : "none";
        }

        // Boundary condition id
        if (bcId.trim() === "") {
          this._controller.onBcIdChange(Number.NaN);
        } else if (!Number.isNaN(Number(bcId))) {
          this._controller.onBcIdChange(Number(bcId));
        }

        // Boundary type
        if (type) {
          this._controller.onBcTypeChange(type);
        }

        // Normal vector
        if (norm) {
          this._controller.onBcNormChange(parseVector(norm));
        }

        // Data vector
        if (type === "constant_velocity_wall" && data) {
          this._controller.onBcDataChange(parseVector(data));
        }
      })

      .setOnClick(async function (this: TextEntryWithDropdownAndButton) {
        const bcId = await this._controller.submitBoundaryConditions();
        if (typeof bcId === "number") {
          this.setFieldValues({ bcId: String(bcId) });
        }
      })

      .build();

    const runButton = buttonBuilder
      .setButtonType(TextEntryWithButton)
      .setButtonName("Run")
      .setButtonDisplayName("Run Parameters")
      .setSubmitLabel("Submit")
      .setQuestions({
        run: "Iteration Count",
      })
      .setUpdate(function (this: TextEntryWithButton) {
        const run = Number(this.getFieldValue("run"));
        if (!Number.isNaN(run)) {
          this._controller.onRunChange(run);
        }
      })
      .setOnClick(function (this: TextEntryWithButton, e: Event) {
        e.preventDefault();
        this._controller.submitRun();
      })
      .build();

      const launchButton = buttonBuilder
      .setButtonType(ActionButton)
      .setButtonName("Launch")
      .setButtonDisplayName("Launch")
      .setOnClick(async function (this: ActionButton) {
        const lbId = this._controller.model.lbId.getData();
        if (lbId == null || Number.isNaN(lbId)) {
          console.error("Invalid lbId");
          return;
        }
        await this._controller.onClickLaunch(lbId);
      })
      .build();

    // Create canvas and wire state changes to controller.
    // Canvas displays server-rendered output.jpeg and captures mouse interactions
    // Canvas is a fixed .
    this._canvas = new Canvas();

    /*
     * Explorer is mounted INSIDE the fixed canvas
     * It therefore occupies the left side 
     * without becoming a separate application column.
     *
     */
    this._explorerView = new ExplorerView();
    this._explorerView.setOnSelection((selection) => {
      controller.onExplorerSelection(selection);
    });
    this._explorerView.setOnEdit((target) => {
      controller.onExplorerEdit(target);
    });

    // Subscribe the explorer to state changes. When the model
    // receives new JSON, it calls ExplorerView.update(), which rebuilds the tree.
    controller.model.state.register(this._explorerView);
    void controller.refreshState().catch((error: unknown) => {
      console.error("Failed to load explorer data:", error);
    });
    this._explorerEditForms = {
      eqn_str: eqbutton1 as TextEntryWithButton,
      initial_conditions: initialConditionsButton as TextEntryWithButton,
      run: runButton as TextEntryWithButton,
      boundary_condition: boundaryConditionButton as TextEntryWithDropdownAndButton,
    };

    this._canvas.getElement().appendChild(
      this._explorerView.getElement(),
    );

    this._canvas.onStateChange((state) => {
      // When user interacts with canvas (pan/zoom/rotate), send state to controller
      // Controller will POST to /camera endpoint, which writes camera.json
      // Server render engine reads camera.json and generates new output.jpeg
      controller.onCameraStateChange(state);
    });

    // Create overlay panel for displaying forms on top of canvas
    this._overlay = new OverlayPanel();

    // Create toolbars
    const grid = new Toolbar("Grid", [gridButton]);

    const geometry = new Toolbar("Geometry", [loadfilebutton]);

    const LBSolver = new Toolbar("LB Solver", [
      initialConditionsButton,
      boundaryConditionButton,
      eqbutton1,
      runButton,
      solverButton,
    ]);

    const launch = new Toolbar("Launch", [launchButton]);

    // Output panel
    this._output = new OutputPanel("Output");

    // Log panel
    this._log = new OutputPanel("Log");

    // Mouse help panel
    this._mouseHelp = new MouseHelpPanel();

    // Bottom dock
    this._bottomPanel = new BottomPanel(
      this._output,
      this._mouseHelp,
      this._log,
    );

    // Create workbench with canvas and overlay
    this._workbench = new Workbench(
      "mainWorkbench",
      [geometry, grid, LBSolver, launch],
      this._canvas,
      this._overlay,
      this._bottomPanel,
      (toolbarName) => this._explorerView.setActiveToolbar(toolbarName),
    );

    controller.setExplorerSelectionHandler(({ selection, data }) => {
      if (selection.type !== "lb_solver") {
        return;
      }

      const solver = (data ?? {}) as Record<string, unknown>;
      const initialConditions =
        (solver.initial_conditions as Record<string, unknown>) ?? {};
      const run = (solver.run as Record<string, unknown>) ?? {};
      const boundaryConditions = Array.isArray(solver.boundary_conditions)
        ? solver.boundary_conditions
        : [];
      const firstBoundaryCondition =
        (boundaryConditions[0] as Record<string, unknown> | undefined) ?? {};

      initialConditionsButton.setFieldValues({
        velocity:
          typeof initialConditions.velocity === "number"
            ? String(initialConditions.velocity)
            : "",
        viscosity:
          typeof initialConditions.viscosity === "number"
            ? String(initialConditions.viscosity)
            : "",
      });
      eqbutton1.setFieldValues({
        eqn_str: typeof solver.eqn_str === "string" ? solver.eqn_str : "",
      });
      runButton.setFieldValues({
        run:
          typeof run.iteration_count === "number"
            ? String(run.iteration_count)
            : "",
      });
      boundaryConditionButton.setFieldValues({
        bcId:
          typeof firstBoundaryCondition.id === "number"
            ? String(firstBoundaryCondition.id)
            : "",
        type:
          typeof firstBoundaryCondition.type === "string"
            ? firstBoundaryCondition.type
            : "",
        norm: Array.isArray(firstBoundaryCondition.norm)
          ? firstBoundaryCondition.norm.join(",")
          : "",
        data: Array.isArray(firstBoundaryCondition.data)
          ? firstBoundaryCondition.data.join(",")
          : "",
      });
    });
    controller.setExplorerEditHandler(({ target, data }) => {
      this.openExplorerEditForm(target, data);
    });

    // register output as observer for model notifications
    controller.model.outputMessage.register(this._output);
    controller.model.logMessage.register(this._log);
  } // end constructor

  public openExplorerEditForm(
    target: { field: string; bcId?: number; lbId: number },
    data: unknown,
  ): void {
    const form = this._explorerEditForms[
      target.field as keyof typeof this._explorerEditForms
    ] as TextEntryWithButton | TextEntryWithDropdownAndButton | undefined;
    if (!form || !this._overlay) {
      return;
    }

    if (target.field === "eqn_str") {
      form.setFieldValues({
        eqn_str: typeof data === "string" ? data : "",
      });
      this._overlay.show("Equation String", form.getView());
      return;
    }

    if (target.field === "initial_conditions") {
      const initialConditions = (data as Record<string, unknown>) ?? {};
      form.setFieldValues({
        velocity:
          typeof initialConditions.velocity === "number"
            ? String(initialConditions.velocity)
            : "",
        viscosity:
          typeof initialConditions.viscosity === "number"
            ? String(initialConditions.viscosity)
            : "",
      });
      this._overlay.show("Initial Conditions", form.getView());
      return;
    }

    if (target.field === "run") {
      const run = (data as Record<string, unknown>) ?? {};
      form.setFieldValues({
        run:
          typeof run.iteration_count === "number"
            ? String(run.iteration_count)
            : "",
      });
      this._overlay.show("Run Parameters", form.getView());
      return;
    }

    if (target.field === "boundary_condition") {
      const boundaryCondition = (data as Record<string, unknown>) ?? {};
      form.setFieldValues({
        bcId:
          typeof boundaryCondition.id === "number"
            ? String(boundaryCondition.id)
            : typeof target.bcId === "number"
              ? String(target.bcId)
              : "",
        type:
          typeof boundaryCondition.type === "string"
            ? boundaryCondition.type
            : "",
        norm: Array.isArray(boundaryCondition.norm)
          ? boundaryCondition.norm.join(",")
          : "",
        data: Array.isArray(boundaryCondition.data)
          ? boundaryCondition.data.join(",")
          : "",
      });
      this._overlay.show("Boundary Conditions", form.getView());
    }
  }

  render(): void {
    const root = document.getElementById("app");

    if (!root) {
      return;
    }

    root.innerHTML = "";

    /*
     * Workbench owns :
     *
     *   Toolbar
     *   Fixed Canvas 
     *   BottomPanel
     *
     * Explorer has already been mounted inside the Canvas
     * container in the constructor.
     */
    const container = document.createElement("div");

    container.className =
      "flex h-screen w-full overflow-hidden";

    const workbenchContainer =
      this._workbench.getElement();

    workbenchContainer.classList.add(
      "flex-1",
      "min-w-0",
      "h-full",
      "overflow-hidden",
    );

    container.appendChild(
      workbenchContainer,
    );

    root.appendChild(container);
  }
}
