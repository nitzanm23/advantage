/**
 * AdVantage: images and URLs.
 *
 * Checks and resizes uploaded images before they enter browser storage, and cleans every saved URL
 * and metadata object (no javascript: URLs, no __proto__ keys).
 */

/** Raster uploads are bounded and resized before entering browser storage. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
/** Throws unless the file is a JPG, PNG, WebP, or GIF smaller than 2 MB. */
export function validateImageFile(file) {
  if (
    !file ||
    !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)
  ) {
    throw new Error("Choose a JPG, PNG, WebP or GIF image.");
  }
  if (file.size > MAX_IMAGE_BYTES)
    throw new Error("Choose an image smaller than 2 MB.");
}

/** Validates an uploaded image, scales it to at most 1280 px, and returns it as a WebP data URL. */
export async function readImageUpload(file) {
  validateImageFile(file);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (
      !image.naturalWidth ||
      !image.naturalHeight ||
      image.naturalWidth * image.naturalHeight > 40000000
    ) {
      throw new Error(
        "This image is too large to process. Choose a smaller image.",
      );
    }
    const scale = Math.min(
      1,
      1280 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot process the image.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * The URL if it is safe to save and render, otherwise "". Allows web, mail, phone, and relative
 * links. With `image`, only http(s) and base64 raster images.
 */
export function safeUrl(value, { image = false } = {}) {
  const text = String(value || "").trim();
  if (!text) return "";
  if (
    image &&
    /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(text)
  )
    return text;
  if (/^[\u0000-\u0020]*[a-z][a-z0-9+.-]*:/i.test(text)) {
    return (image ? /^https?:/i : /^(?:https?:|mailto:|tel:)/i).test(text)
      ? text
      : "";
  }
  if (/[\u0000-\u001f\\]/.test(text) || text.startsWith("//")) return "";
  return text;
}

/**
 * A copy of asset metadata that holds only plain JSON values, within limits on nesting, size, and
 * entries. Every field whose name ends in "url" passes through safeUrl. Throws for anything else.
 */
export function sanitizeMetadata(value, depth = 0, key = "") {
  if (depth > 12) throw new Error("Asset metadata is too deeply nested.");
  if (typeof value === "string") {
    if (value.length > 2500000) throw new Error("Asset content is too large.");
    return /url$/i.test(key)
      ? safeUrl(value, { image: /image|logo/i.test(key) })
      : value;
  }
  if (
    value === null ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  )
    return value;
  if (Array.isArray(value)) {
    if (value.length > 100) throw new Error("Too many metadata entries.");
    return value.map((item) => sanitizeMetadata(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const result = {};
    for (const [name, item] of Object.entries(value)) {
      if (["__proto__", "constructor", "prototype"].includes(name))
        throw new Error("Unsupported metadata property.");
      result[name] = sanitizeMetadata(item, depth + 1, name);
    }
    return result;
  }
  throw new Error("Unsupported asset metadata.");
}
