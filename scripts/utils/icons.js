/**
 * AdVantage: icons.
 *
 * Every icon is a symbol in one SVG sprite (assets/icons/icons.svg, built from Boxicons). Icons are
 * decorative: the button or link around them carries the accessible name.
 */

const SPRITE_URL = "./assets/icons/icons.svg";
const SVG_NS = "http://www.w3.org/2000/svg";

/** Creates <svg class="icon"><use href="…#name"></use></svg>. */
export function createIcon(name, className = "") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className ? `icon ${className}` : "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");

  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `${SPRITE_URL}#${name}`);
  svg.append(use);

  return svg;
}

/** Points an existing icon at another symbol in the sprite. */
export function setIcon(svg, name) {
  svg?.querySelector("use")?.setAttribute("href", `${SPRITE_URL}#${name}`);
}
