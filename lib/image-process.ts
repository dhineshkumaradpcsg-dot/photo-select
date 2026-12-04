// Makes the preview (about 1600px) and thumbnail (about 400px) from an original photo.
import sharp from "sharp";

sharp.cache(false);      // do not keep images in memory between calls
sharp.concurrency(1);    // be gentle on small serverless machines

export async function makeVariants(input: Buffer) {
  // rotate() with no value = fix orientation using EXIF. sharp drops EXIF/GPS in the output by default.
  const base = sharp(input, { failOn: "none" }).rotate();
  const preview = await base
    .clone()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
  const thumb = await base
    .clone()
    .resize({ width: 400, height: 400, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 75, mozjpeg: true })
    .toBuffer();
  return { preview, thumb };
}
