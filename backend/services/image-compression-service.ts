"use client";

export const MAX_IMAGE_EDGE = 2560;
export const JPEG_COMPRESSION_QUALITY = 0.88;

/** Compress supported raster images in the browser; keep the original on any failure or size regression. */
export async function compressImageForUpload(file: File): Promise<File> {
  if (file.type !== "image/jpeg" && file.type !== "image/png") return file;
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) return file;
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, file.type, JPEG_COMPRESSION_QUALITY));
      if (!blob || blob.size >= file.size || blob.type !== file.type) return file;
      return new File([blob], file.name, { type: file.type, lastModified: file.lastModified });
    } finally {
      bitmap.close();
    }
  } catch {
    return file;
  }
}
