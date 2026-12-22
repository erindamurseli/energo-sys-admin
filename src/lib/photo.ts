import { MAX_FILE_TEXT, uploadWidths } from '../../shared/photo-sizes.ts';
import type { MediaUpload } from '../../shared/schemas.ts';

const MAX_FILE = 40 * 1024 * 1024;

function draw(source: ImageBitmap, width: number, height: number, background?: string) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
  }
  context.imageSmoothingQuality = 'high';
  // Fills the canvas and crops what does not fit, like object-fit: cover.
  const scale = Math.max(width / source.width, height / source.height);
  const [w, h] = [source.width * scale, source.height * scale];
  context.drawImage(source, (width - w) / 2, (height - h) / 2, w, h);
  return canvas;
}

/** A cut-out has a clear share of see-through pixels, not just soft edges. */
function hasTransparency(source: ImageBitmap) {
  const side = 64;
  const { data } = draw(source, side, side).getContext('2d')!.getImageData(0, 0, side, side);
  let clear = 0;
  for (let index = 3; index < data.length; index += 4) if (data[index]! < 128) clear++;
  return clear > side * side * 0.01;
}

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]!);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

async function toFile(canvas: HTMLCanvasElement, name: string, type: 'image/webp' | 'image/jpeg', transparent: boolean): Promise<MediaUpload['files'][number]> {
  for (const quality of [0.8, 0.65, 0.5]) {
    let blob = await encode(canvas, type, quality);
    // Safari cannot write WebP and answers with PNG, which is only worth keeping for a cut-out.
    if (blob && blob.type !== type && !transparent) blob = await encode(canvas, 'image/jpeg', quality);
    if (!blob) break;
    const data = await toBase64(blob);
    if (data.length <= MAX_FILE_TEXT) return { name, type: blob.type as MediaUpload['files'][number]['type'], data };
  }
  throw new Error('Fotoja nuk u zvogëlua dot. Provoni një foto tjetër.');
}

/**
 * Makes every size the website needs, in the browser. The original never leaves the computer,
 * and hidden data in it, such as the GPS position, is dropped.
 */
export async function preparePhoto(file: File): Promise<Omit<MediaUpload, 'alt' | 'illustrative'>> {
  if (file.size > MAX_FILE) throw new Error('Fotoja është më e madhe se 40 MB.');
  const source = await createImageBitmap(file).catch(() => {
    throw new Error('Ky skedar nuk hapet si foto. Përdorni JPG, PNG, WebP ose AVIF.');
  });
  try {
    const { width, height } = source;
    const transparent = hasTransparency(source);
    const files = [];
    for (const step of uploadWidths(width)) {
      files.push(await toFile(draw(source, step, Math.max(1, Math.round((height * step) / width))), `${step}.webp`, 'image/webp', transparent));
    }
    files.push(await toFile(draw(source, 1200, 630, '#fff'), 'og.jpg', 'image/jpeg', false));
    return { fileName: file.name.slice(-200), width, height, transparent, files };
  } finally {
    source.close();
  }
}
