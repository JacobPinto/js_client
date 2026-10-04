export const icons = {
  chevronRight: (cls = "") =>
    svg(
      '<polyline points="9 6 15 12 9 18"/>',
      14,
      cls
    ),

  chevronLeft: (cls = "") =>
    svg(
      '<polyline points="15 6 9 12 15 18"/>',
      16,
      cls
    ),

  search: (cls = "") =>
    svg(
      '<circle cx="11" cy="11" r="8"/>' +
      '<line x1="21" y1="21" x2="16.65" y2="16.65"/>',
      15,
      cls
    ),

  plus: (cls = "") =>
    svg(
      '<line x1="12" y1="5" x2="12" y2="19"/>' +
      '<line x1="5" y1="12" x2="19" y2="12"/>',
      16,
      cls
    ),

  play: (cls = "") =>
    svg(
      '<polygon points="6 3 20 12 6 21 6 3"/>',
      16,
      cls
    ),

  edit: (cls = "") =>
    svg(
      '<path d="M12 20h9"/>' +
      '<path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
      16,
      cls
    ),

  refresh: (cls = "") =>
    svg(
      '<polyline points="23 4 23 10 17 10"/>' +
      '<polyline points="1 20 1 14 7 14"/>' +
      '<path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10"/>' +
      '<path d="M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
      16,
      cls
    ),

  moreVertical: (cls = "") =>
    svg(
      '<circle cx="12" cy="12" r="1"/>' +
      '<circle cx="12" cy="5" r="1"/>' +
      '<circle cx="12" cy="19" r="1"/>',
      16,
      cls
    ),

  folder: (cls = "") =>
    svg(
      '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
      15,
      cls
    ),

  file: (cls = "") =>
    svg(
      '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>' +
      '<polyline points="14 2 14 8 20 8"/>',
      15,
      cls
    ),
};


/**
 * Creates a small inline SVG icon.
 */
function svg(
  inner: string,
  size = 14,
  extraClass = ""
): string {
  return `
    <svg
      width="${size}"
      height="${size}"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="${extraClass}"
    >
      ${inner}
    </svg>
  `;
}