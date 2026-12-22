import { ApiFailure } from './errors.ts';

/** Widths the site asks for. Keep equal to energo-sys-ui/db/photo-sizes.mjs. */
const VARIANT_WIDTHS = [480, 850, 1400, 2000];
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX_SIDE = 12_000;

const unreadable = () =>
  new ApiFailure(422, 'bad_image', 'Fotoja nuk u lexua dot. Përdorni JPG, PNG, WebP ose AVIF.');

export interface PreparedPhoto {
  mimeType: string;
  width: number;
  height: number;
  widths: number[];
  /** Has a see-through background. */
  transparent: boolean;
  files: { name: string; type: string; data: ArrayBuffer }[];
}

/** Reads the alpha flag that the WebP encoder writes into the file header. */
function hasAlpha(webp: ArrayBuffer): boolean {
  const bytes = new Uint8Array(webp, 0, 25);
  const kind = String.fromCharCode(...bytes.subarray(12, 16));
  if (kind === 'VP8X') return (bytes[20]! & 0x10) !== 0;
  return kind === 'VP8L' && (bytes[24]! & 0x10) !== 0;
}

/**
 * Resizes once at upload, so visitors never trigger image processing. The format comes from
 * the bytes, not from the name. Re-encoding also drops hidden data such as the GPS position.
 */
export async function preparePhoto(images: ImagesBinding, original: ArrayBuffer): Promise<PreparedPhoto> {
  const stream = () => new Blob([original]).stream();
  const info = await images.info(stream()).catch(() => {
    throw unreadable();
  });
  if (!('width' in info) || !ACCEPTED.includes(info.format)) throw unreadable();
  if (Math.max(info.width, info.height) > MAX_SIDE) {
    throw new ApiFailure(422, 'bad_image', `Fotoja është shumë e madhe. Kufiri është ${MAX_SIDE} piksel për anë.`);
  }

  const resize = async (options: ImageTransform, format: 'image/webp' | 'image/jpeg') => {
    const result = await images.input(stream()).transform(options).output({ format, quality: 80 });
    return result.response().arrayBuffer();
  };

  const largest = await resize({ width: VARIANT_WIDTHS.at(-1)!, fit: 'scale-down' }, 'image/webp');
  // Measured after conversion, because phone photos may be stored sideways.
  const size = await images.info(new Blob([largest]).stream());
  if (!('width' in size)) throw unreadable();

  const smaller = VARIANT_WIDTHS.filter((width) => width < size.width);
  const [preview, ...variants] = await Promise.all([
    resize({ width: 1200, height: 630, fit: 'cover' }, 'image/jpeg'),
    ...smaller.map((width) => resize({ width, fit: 'scale-down' }, 'image/webp')),
  ]);
  return {
    mimeType: info.format,
    width: size.width,
    height: size.height,
    widths: [...smaller, size.width],
    transparent: hasAlpha(largest),
    files: [
      ...variants.map((data, index) => ({ name: `${smaller[index]}.webp`, type: 'image/webp', data })),
      { name: `${size.width}.webp`, type: 'image/webp', data: largest },
      { name: 'og.jpg', type: 'image/jpeg', data: preview! },
    ],
  };
}
