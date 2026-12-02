import { ApiError } from '../api/client';
import { downloadFile, exportFile } from '../localApi/exports';

// Generated PDFs are Blobs, not URLs we can just link to. Open a blank tab
// synchronously (before the await) so browsers don't treat it as an
// unrequested popup, then point it at the blob once it's ready.
export function openBlobWindow(): Window | null {
  return window.open('about:blank', '_blank');
}

export function fillBlobWindow(win: Window | null, blob: Blob, filename = 'document.pdf') {
  const url = URL.createObjectURL(blob);
  if (win) {
    win.location.href = url;
  } else {
    // Popup was blocked — fall back to a same-tab download link.
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

type Notify = (message: string, kind: 'success' | 'error') => void;

/** Opens a generated PDF in a new tab; reports failures through `notify`. */
export async function openPdf(make: () => Promise<Blob>, notify: Notify, failMessage = 'Could not generate the document') {
  const win = openBlobWindow();
  try {
    fillBlobWindow(win, await make());
  } catch (err) {
    win?.close();
    notify(err instanceof ApiError ? err.message : failMessage, 'error');
  }
}

/** Builds an Excel/CSV export (same paths as the old server) and downloads it. */
export async function downloadExport(path: string, notify: Notify) {
  try {
    downloadFile(await exportFile(path));
  } catch (err) {
    notify(err instanceof Error ? err.message : 'Export failed', 'error');
  }
}
