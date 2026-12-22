/** Widths the website offers visitors (energo-sys-ui/src/lib/media.ts). */
export const UPLOAD_WIDTHS = [480, 850, 1400];

/** Never enlarges: a photo narrower than a step is stored once at its own width. */
export const uploadWidths = (width: number) => [...UPLOAD_WIDTHS.filter((step) => step < width), width].slice(0, UPLOAD_WIDTHS.length);

/** Base64 characters in one file. D1 allows 2 MB per row. */
export const MAX_FILE_TEXT = 1_900_000;
