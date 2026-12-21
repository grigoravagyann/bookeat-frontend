/** The launch's white ground, the logo's burgundy, and the peach of its plate. */
export const LAUNCH_GROUND = '#FFFFFF';
export const LAUNCH_INK = '#6B1121';
export const LAUNCH_PLATE = '#F6AE8E';

/**
 * The Book[eat] mark as strokes, in the app icon's own 1024 × 1024 coordinates, so each line can be
 * drawn in turn: the two brackets, the plate, the fork and the knife. `MARK_TRANSFORM` places them
 * in the logo's frame. `assets/images/source/render-brand.cjs` draws `splash-mark.png` from the same
 * shapes, so the drawing gives way to that raster without a jump: change one, change both.
 *
 * `length` is each stroke's path length, used as its dash so it can be drawn from nothing.
 */
interface StrokeStyle {
  readonly length: number;
  readonly width: number;
  readonly colour: string;
  readonly cap: 'butt' | 'round';
  readonly join: 'miter' | 'round';
}
export type MarkStroke = StrokeStyle &
  (
    | {
        readonly id: 'bracketLeft' | 'bracketRight' | 'fork' | 'knife';
        readonly kind: 'path';
        readonly d: string;
      }
    | {
        readonly id: 'plate';
        readonly kind: 'circle';
        readonly cx: number;
        readonly cy: number;
        readonly r: number;
      }
  );

const BRACKET = { length: 622, width: 49, colour: LAUNCH_INK, cap: 'butt', join: 'miter' } as const;
const CUTLERY = { width: 21, colour: LAUNCH_INK, cap: 'round', join: 'round' } as const;

export const MARK_TRANSFORM = 'translate(128 0.5) scale(0.75)';

export const MARK_STROKES: readonly MarkStroke[] = [
  { id: 'bracketLeft', kind: 'path', d: 'M 374 294.5 H 280.5 V 729.5 H 374', ...BRACKET },
  { id: 'bracketRight', kind: 'path', d: 'M 650 729.5 H 743.5 V 294.5 H 650', ...BRACKET },
  {
    id: 'plate',
    kind: 'circle',
    cx: 509,
    cy: 512,
    r: 92,
    length: 579,
    width: 23,
    colour: LAUNCH_PLATE,
    cap: 'butt',
    join: 'round',
  },
  {
    id: 'fork',
    kind: 'path',
    // The outer tines and their base in one line, then the middle tine down into the handle.
    d: 'M 337 410 V 493 H 389 V 410 M 363 410 V 630',
    length: 438,
    ...CUTLERY,
  },
  // The blade's curved edge down to the bolster, then the handle.
  { id: 'knife', kind: 'path', d: 'M 658 410 Q 720 480 658 547 V 630', length: 236, ...CUTLERY },
];

/** The logo's box on screen, in points. */
export const LAUNCH_LOGO_SIZE = 260;

/**
 * The ink's vertical extent in the 1024 frame (printed by render-brand.cjs):
 * the mark alone, and the whole logo with the wordmark. While the mark is drawn
 * alone it sits on the screen's optical centre, then rises to make room for the
 * wordmark.
 */
export const MARK_INK = { top: 203, bottom: 566 } as const;
export const LOGO_INK = { top: 203, bottom: 821 } as const;

/** How far below its place in the logo the mark is drawn, in points. */
export const MARK_DROP =
  (((LOGO_INK.top + LOGO_INK.bottom) / 2 - (MARK_INK.top + MARK_INK.bottom) / 2) / 1024) *
  LAUNCH_LOGO_SIZE;
