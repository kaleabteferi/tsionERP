import { ApiError } from '../api/client';
import { downloadFile, exportFile } from '../localApi/exports';

// Generated PDFs are Blobs, not URLs we can just link to. Open a blank tab
// synchronously (before the await) so browsers don't treat it as an
// unrequested popup, then point it at the blob once it's ready.
export function openBlobWindow(): Window | null {
  const win = window.open('about:blank', '_blank');
  // The first PDF can take a while on a slow connection; say so instead of
  // leaving an empty tab that looks broken.
  try {
    win?.document.write(
      '<!doctype html><title>Preparing PDF…</title><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<body style="margin:0;height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#111714;color:#e5ebe6">' +
        '<div style="text-align:center;padding:24px"><div style="width:34px;height:34px;margin:0 auto 16px;border:3px solid #3b6a51;border-top-color:#d9ea8a;border-radius:50%;animation:s 1s linear infinite"></div>' +
        '<div style="font-size:17px;font-weight:600">Preparing your PDF…</div>' +
        '<div style="font-size:13px;color:#a8b4ac;margin-top:6px">The first one can take up to a minute on a slow connection.</div></div>' +
        '<style>@keyframes s{to{transform:rotate(360deg)}}</style></body>',
    );
    win?.document.close();
  } catch {
    /* cosmetic only */
  }
  return win;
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
