// POST-based PDF endpoints return a Blob, not a URL we can just link to.
// Open a blank tab synchronously (before the await) so browsers don't treat
// it as an unrequested popup, then point it at the blob once it's ready.
export function openBlobWindow(): Window | null {
  return window.open('about:blank', '_blank');
}

export function fillBlobWindow(win: Window | null, blob: Blob) {
  const url = URL.createObjectURL(blob);
  if (win) {
    win.location.href = url;
  } else {
    // Popup was blocked — fall back to a same-tab download link.
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document.pdf';
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
