/**
 * CameraState Interface
 * Represents the 3D camera state captured from mouse interactions on the canvas.
 * This data is sent to the server to write camera.json.
 */
export interface CameraState {
  pan: { x: number; y: number };
  zoom: number;
  rotate: { azimuth: number; elevation: number };
}

/**
 * Canvas Component - Client-side rendering.
 * Implements Step 1 & 3 of the rendering pipeline:
 * Step 1: Captures mouse interactions (pan, zoom, rotate)
 * Step 3: Renders output.jpeg from server with 80ms refresh
 * The canvas size is fixed.
 *
 * Data flow:
 * User mouse input -> Canvas captures -> CameraState
 * -> Controller -> Server -> camera.json
 */
export class Canvas {
  private _container: HTMLElement;
  private _canvas: HTMLCanvasElement;
  private _ctx: CanvasRenderingContext2D;
  private _img: HTMLImageElement | null = null;

  private _writeTimer: ReturnType<typeof setTimeout> | null = null;

  public static readonly WIDTH = 1378;
  public static readonly HEIGHT = 500;

  private _state: CameraState = {
    pan: { x: 0, y: 0 },
    zoom: 1.0,
    rotate: { azimuth: 0.0, elevation: 0.0 },
  };

  private _drag: {
    type: "pan" | "rotate";
    startX: number;
    startY: number;
    startPanX?: number;
    startPanY?: number;
    startRot?: number;
    startElev?: number;
  } | null = null;

  private _onStateChange: ((state: CameraState) => void) | null = null;

  constructor() {
    /*
     * The container itself is fixed-size.
     * Explorer is mounted INSIDE this container, so Explorer can
     * occupy the left side without affecting the canvas.
     */
    this._container = document.createElement("div");

    this._container.className =
      "relative flex-shrink-0 overflow-hidden bg-[#dfe7f2]";

    this._container.style.width = `${Canvas.WIDTH}px`;
    this._container.style.height = `${Canvas.HEIGHT}px`;

    this._canvas = document.createElement("canvas");

    this._canvas.className =
      "block cursor-crosshair bg-[#dfe7f2]";

    this._canvas.style.display = "block";
    this._canvas.style.width = `${Canvas.WIDTH}px`;
    this._canvas.style.height = `${Canvas.HEIGHT}px`;

    const ctx = this._canvas.getContext("2d");

    if (!ctx) {
      throw new Error("Failed to get canvas context");
    }

    this._ctx = ctx;

    /*
     * IMPORTANT:
     *
     * canvas.width / canvas.height are the actual pixel buffer.
     * They are set ONCE and are never changed.
     */
    this._canvas.width = Canvas.WIDTH;
    this._canvas.height = Canvas.HEIGHT;

    this._container.appendChild(this._canvas);

    this._setupMouseHandlers();
    this._loadImage();
    this._startImageRefresh();
  }

  private _loadImage(): void {
    const img = new Image();

    img.onload = () => {
      this._img = img;
      this._drawImage();
    };

    img.onerror = () => {
      console.error("Unable to load output.jpeg");
    };

    // Cache-busting: always request the latest server-rendered image.
    img.src = "v/output.jpeg?t=" + Date.now();
  }

  private _startImageRefresh(): void {
    // Server render engine generates a new output.jpeg after camera.json changes.
    setInterval(() => {
      this._loadImage();
    }, 80);
  }

  private _drawImage(): void {
    if (!this._img) return;

    /*
     * Always draw into the fixed computational pixel buffer.
     */
    this._ctx.clearRect(
      0,
      0,
      Canvas.WIDTH,
      Canvas.HEIGHT,
    );

    this._ctx.drawImage(
      this._img,
      0,
      0,
      Canvas.WIDTH,
      Canvas.HEIGHT,
    );
  }

  private _setupMouseHandlers(): void {
    this._canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });

    // Mouse down: start pan or rotate based on button.
    this._canvas.addEventListener("mousedown", (e) => {
      e.preventDefault();

      if (e.button === 0) {
        // Left button -> pan.
        this._drag = {
          type: "pan",
          startX: e.clientX,
          startY: e.clientY,
          startPanX: this._state.pan.x,
          startPanY: this._state.pan.y,
        };

        this._canvas.style.cursor = "grab";
      } else if (e.button === 2) {
        // Right button -> rotate.
        this._drag = {
          type: "rotate",
          startX: e.clientX,
          startY: e.clientY,
          startRot: this._state.rotate.azimuth,
          startElev: this._state.rotate.elevation,
        };

        this._canvas.style.cursor = "move";
      }
    });

    // Mouse move: update pan or rotate values while dragging.
    window.addEventListener("mousemove", (e) => {
      if (!this._drag) return;

      if (this._drag.type === "pan") {
        this._state.pan.x =
          this._drag.startPanX! +
          (e.clientX - this._drag.startX);

        this._state.pan.y =
          this._drag.startPanY! +
          (e.clientY - this._drag.startY);
      } else if (this._drag.type === "rotate") {
        // 1 px horizontal drag = 0.3 degrees azimuth.
        // 1 px vertical drag = 0.3 degrees elevation.
        this._state.rotate.azimuth =
          this._drag.startRot! +
          (e.clientX - this._drag.startX) * 0.3;

        this._state.rotate.elevation =
          this._drag.startElev! +
          (e.clientY - this._drag.startY) * 0.3;
      }

      this._scheduleWrite();
    });

    // Mouse up: stop dragging.
    window.addEventListener("mouseup", () => {
      this._drag = null;
      this._canvas.style.cursor = "crosshair";
    });

    // Scroll -> zoom.
    this._canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();

        const factor =
          e.deltaY < 0
            ? 1.05
            : 1 / 1.05;

        this._state.zoom = Math.max(
          0.01,
          Math.min(100, this._state.zoom * factor),
        );

        this._scheduleWrite();
      },
      { passive: false },
    );
  }

  private _scheduleWrite(): void {
    if (this._writeTimer) {
      clearTimeout(this._writeTimer);
    }

    this._writeTimer = setTimeout(() => {
      /*
       * Send a snapshot rather than the mutable object itself.
       */
      this._onStateChange?.({
        pan: {
          x: this._state.pan.x,
          y: this._state.pan.y,
        },
        zoom: this._state.zoom,
        rotate: {
          azimuth: this._state.rotate.azimuth,
          elevation: this._state.rotate.elevation,
        },
      });
    }, 80);
  }

  public getState(): CameraState {
    return {
      pan: {
        x: this._state.pan.x,
        y: this._state.pan.y,
      },
      zoom: this._state.zoom,
      rotate: {
        azimuth: this._state.rotate.azimuth,
        elevation: this._state.rotate.elevation,
      },
    };
  }

  public setState(state: Partial<CameraState>): void {
    this._state = {
      ...this._state,
      ...state,
    };

    this._drawImage();
  }

  public reset(): void {
    this._state = {
      pan: { x: 0, y: 0 },
      zoom: 1.0,
      rotate: { azimuth: 0.0, elevation: 0.0 },
    };

    this._scheduleWrite();
  }

  public onStateChange(
    callback: (state: CameraState) => void,
  ): void {
    this._onStateChange = callback;
  }

  public getElement(): HTMLElement {
    return this._container;
  }

  /**
   * Exposes the actual canvas only if another component needs it.
   * Its dimensions must not be changed.
   */
  public getCanvasElement(): HTMLCanvasElement {
    return this._canvas;
  }
}
