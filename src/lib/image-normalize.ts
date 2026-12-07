/**
 * Client-side image normalisation for Tour highlight cards.
 *
 * Every highlight image is centre-cropped and scaled into one fixed frame so all
 * cards share the same dimensions and aspect ratio. Nothing is stretched: the
 * image keeps its proportions and only the overflow is trimmed from the edges.
 */
export const HIGHLIGHT_IMAGE_WIDTH = 1600;
export const HIGHLIGHT_IMAGE_HEIGHT = 1200; // 4:3
export const HIGHLIGHT_IMAGE_ASPECT_LABEL = "4:3 (1600 × 1200)";

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("The selected file is not a readable image."));
    };
    image.src = url;
  });
}

/**
 * Returns a new File cropped to the highlight frame. Non-raster formats (SVG,
 * animated GIF) and unreadable files are returned untouched so uploads never
 * fail because of the resize step.
 */
export async function normalizeHighlightImage(file: File): Promise<File> {
  if (typeof document === "undefined" || typeof File === "undefined") return file;
  if (!file.type.startsWith("image/")) return file;
  if (file.type === "image/svg+xml" || file.type === "image/gif") return file;

  try {
    const image = await loadImage(file);
    const sourceWidth = image.naturalWidth || HIGHLIGHT_IMAGE_WIDTH;
    const sourceHeight = image.naturalHeight || HIGHLIGHT_IMAGE_HEIGHT;
    if (!sourceWidth || !sourceHeight) return file;

    const alreadyFramed =
      sourceWidth === HIGHLIGHT_IMAGE_WIDTH &&
      sourceHeight === HIGHLIGHT_IMAGE_HEIGHT &&
      file.size <= 1.5 * 1024 * 1024;
    if (alreadyFramed) return file;

    const canvas = document.createElement("canvas");
    canvas.width = HIGHLIGHT_IMAGE_WIDTH;
    canvas.height = HIGHLIGHT_IMAGE_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) return file;

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    // Cover-fit: scale by the larger factor, then centre the overflow.
    const scale = Math.max(
      HIGHLIGHT_IMAGE_WIDTH / sourceWidth,
      HIGHLIGHT_IMAGE_HEIGHT / sourceHeight
    );
    const drawWidth = sourceWidth * scale;
    const drawHeight = sourceHeight * scale;
    context.drawImage(
      image,
      (HIGHLIGHT_IMAGE_WIDTH - drawWidth) / 2,
      (HIGHLIGHT_IMAGE_HEIGHT - drawHeight) / 2,
      drawWidth,
      drawHeight
    );

    const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outputType, 0.9)
    );
    if (!blob) return file;

    const extension = outputType === "image/png" ? "png" : "jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "highlight";
    return new File([blob], `${baseName}.${extension}`, {
      type: outputType,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
