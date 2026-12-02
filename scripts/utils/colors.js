/**
 * AdVantage: color contrast.
 *
 * WCAG contrast helpers: the contrast ratio of two hex colors, and black or white text for a
 * background.
 */

/** Choose the stronger black/white contrast for a solid sRGB background. */
export function readableText(color = "#ffffff") {
  return (contrastRatio("#172b2b", color) || 0) >=
    (contrastRatio("#ffffff", color) || 0)
    ? "#172b2b"
    : "#ffffff";
}

/** WCAG contrast ratio of two hex colors (1 to 21), or null if either color is invalid. */
export function contrastRatio(first, second) {
  const luminance = (color) => {
    let hex = String(color).replace("#", "");
    if (hex.length === 3) hex = [...hex].map((c) => c + c).join("");
    if (!/^[\da-f]{6}$/i.test(hex)) return null;
    const channels = [0, 2, 4].map((index) => {
      const c = parseInt(hex.slice(index, index + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  const a = luminance(first),
    b = luminance(second);
  if (a === null || b === null) return null;
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
