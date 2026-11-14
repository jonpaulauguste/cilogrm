/*
 * Client-side image preparation. Every photo is redrawn on a canvas before it
 * leaves the device, which does three jobs at once:
 *   - shrinks it (a 12 MP phone photo becomes a few hundred kB);
 *   - converts whatever the camera produced (HEIC, PNG) to JPEG;
 *   - drops all metadata, including GPS coordinates (docs/security.md).
 *
 * The geometry lives in fitWithin() so it can be unit tested without a DOM.
 */

export interface Size {
  width: number;
  height: number;
}

export interface Crop extends Size {
  /** Top-left of the source rectangle to draw. */
  sx: number;
  sy: number;
  /** Size of the source rectangle. */
  sw: number;
  sh: number;
}

/**
 * Output size and source rectangle for an image limited to `maxEdge` on its
 * longest side. `square` centre-crops to 1:1 (avatars). Never upscales.
 */
export function fitWithin(source: Size, maxEdge: number, square = false): Crop {
  if (square) {
    const side = Math.min(source.width, source.height);
    const out = Math.min(side, maxEdge);
    return {
      width: out,
      height: out,
      sx: Math.round((source.width - side) / 2),
      sy: Math.round((source.height - side) / 2),
      sw: side,
      sh: side,
    };
  }
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
  return {
    width: Math.max(1, Math.round(source.width * scale)),
    height: Math.max(1, Math.round(source.height * scale)),
    sx: 0,
    sy: 0,
    sw: source.width,
    sh: source.height,
  };
}

export interface JpegOptions {
  maxEdge: number;
  quality?: number;
  square?: boolean;
}

/** Re-encode a picked file as a metadata-free JPEG. Throws if it isn't an image. */
export async function toJpeg(
  file: Blob,
  { maxEdge, quality = 0.82, square = false }: JpegOptions,
): Promise<Blob> {
  // `from-image` applies the EXIF rotation before we discard the EXIF data.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const crop = fitWithin(bitmap, maxEdge, square);
    const canvas = document.createElement("canvas");
    canvas.width = crop.width;
    canvas.height = crop.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable");
    // JPEG has no alpha channel; without this, transparent PNGs turn black.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, crop.width, crop.height);
    context.drawImage(bitmap, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, crop.width, crop.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode the image"))),
        "image/jpeg",
        quality,
      ),
    );
  } finally {
    bitmap.close();
  }
}

/** Base64 (no data: prefix) for sending a small image through a Server Action. */
export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunk = 0x8000; // String.fromCharCode has an argument limit
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
