export const entryDuration = 1.4;
export function cupZoom(width: number, height: number) {
  // Leave enough physical space for the controls on short landscape screens.
  const available = Math.max(height * 0.54, height - 122);
  return Math.min((width * 0.99) / 930, (height * 0.84) / 930, available / 816);
}

// Start with the rim just below the lower edge, even on a tall phone.
export function cupEntry(seconds: number, viewHeight: number) {
  const remaining = Math.max(0, 1 - seconds / entryDuration) ** 3;
  return { scale: 1 + 2.6 * remaining, y: -(viewHeight / 2 + 390 * 3.6) * remaining };
}
