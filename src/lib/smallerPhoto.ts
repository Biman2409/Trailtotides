// Photos are made smaller in the browser before they're sent. Our host turns away anything over
// about 4.5 MB, which is most phone photos, and redrawing the picture also leaves behind what the
// phone wrote into it, like the exact spot it was taken.

/** The most that gets through in one go, with room for the rest of the form */
export const MAX_SENT = 4 * 1024 * 1024;
/** Past this a phone may run out of memory opening it */
export const MAX_PICKED = 40 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Width and height that fit inside `max`, keeping the shape and never growing */
export function fitWithin(width: number, height: number, max: number) {
  const k = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** The photo as a JPEG no longer than `max` on its longest side, or null when it can't be opened */
export async function smallerPhoto(file: File, max = 2400): Promise<File | null> {
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const canvas = document.createElement("canvas");
    Object.assign(canvas, fitWithin(picture.width, picture.height, max));
    const pen = canvas.getContext("2d")!;
    // JPEG has no see-through parts: they'd turn black
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    for (const quality of [0.86, 0.7, 0.5]) {
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
      if (blob && blob.size <= MAX_SENT) return new File([blob], "photo.jpg", { type: "image/jpeg" });
    }
  } catch { /* not a picture this browser can open */ }
  return null;
}
