/**
 * Pure client-side image processing via HTML5 Canvas.
 * Resizes and compresses uploaded photos right in the browser so they fit
 * safely inside localStorage without ever uploading to a server.
 */

export interface ProcessedImageResult {
  ok: true;
  dataUrl: string;
}

export interface ProcessedImageError {
  ok: false;
  error: string;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image file."));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("That file does not appear to be a valid image."));
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

/** Center-crops an uploaded portrait to a crisp 320x320 square JPEG/WebP data URL. */
export async function processAvatarImage(
  file: File
): Promise<ProcessedImageResult | ProcessedImageError> {
  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "Please choose a photo (JPG, PNG, or WebP)." };
  }
  if (file.size > 15 * 1024 * 1024) {
    return { ok: false, error: "Photo is over 15 MB—please pick a smaller image." };
  }

  try {
    const img = await loadImageFromFile(file);
    const size = 320;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { ok: false, error: "Browser canvas is unavailable." };

    const minSide = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - minSide) / 2;
    const sy = (img.naturalHeight - minSide) / 2;

    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
    return { ok: true, dataUrl };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not process photo.",
    };
  }
}

/** Scales a custom background image down to max 1280px wide for fast local storage. */
export async function processBackgroundImage(
  file: File
): Promise<ProcessedImageResult | ProcessedImageError> {
  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "Please choose a photo (JPG, PNG, or WebP)." };
  }
  if (file.size > 20 * 1024 * 1024) {
    return { ok: false, error: "Background image is over 20 MB—please pick a smaller image." };
  }

  try {
    const img = await loadImageFromFile(file);
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { ok: false, error: "Browser canvas is unavailable." };

    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
    return { ok: true, dataUrl };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not process background.",
    };
  }
}
