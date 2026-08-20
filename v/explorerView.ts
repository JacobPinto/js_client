import {icons} from "./assets/icons.js";

export class ExplorerView {
  private _container: HTMLDivElement;
  private _panel: HTMLDivElement;
  private _body!: HTMLDivElement;
  private _collapseButton!: HTMLButtonElement;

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
  }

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

    /* Search */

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

    this._panel.classList.remove("w-[260px]");
    this._panel.classList.add("w-10");

    this._body.classList.add("hidden");

    const search = this._panel.children[1] as HTMLElement;
    const footer = this._panel.children[3] as HTMLElement;
    const title = this._panel.children[0].querySelector("span");

    search.classList.add("hidden");
    footer.classList.add("hidden");

    if (title) {
      title.classList.add("hidden");
    }

    this._collapseButton.innerHTML = icons.chevronRight();
    this._collapseButton.title = "Expand Explorer";
  }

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

    this._collapseButton.innerHTML = icons.chevronLeft();
    this._collapseButton.title = "Collapse Explorer";
  }
}