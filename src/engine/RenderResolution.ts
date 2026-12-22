export type RenderScale = 1 | 0.8 | 0.6

/** Preserve the original native/DPR-capped rendering baseline. */
export function backingSize(cssWidth: number, cssHeight: number, devicePixelRatio: number, scale: RenderScale) {
  const ratio = Math.min(2, devicePixelRatio || 1) * scale
  return {
    width: Math.round(cssWidth * ratio),
    height: Math.round(cssHeight * ratio),
  }
}

export function backingRatio(
  width: number,
  height: number,
  cssWidth: number,
  cssHeight: number,
) {
  return {
    x: cssWidth > 0 ? width / cssWidth : 1,
    y: cssHeight > 0 ? height / cssHeight : 1,
  }
}
