// Fonts and stamp for generated PDFs. Kept apart from pdf.ts (which pulls in
// the large pdfkit bundle) so pages can start these downloads early, in
// parallel with the PDF code, before anyone presses a button.
import { HttpError } from './store';

const ASSET_BASE = `${import.meta.env.BASE_URL}pdf-assets/`;

export const ASSETS: { regular: ArrayBuffer | null; bold: ArrayBuffer | null; stamp: ArrayBuffer | null } = {
  regular: null,
  bold: null,
  stamp: null,
};

async function fetchAsset(name: string, optional = false): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(ASSET_BASE + name);
    if (!res.ok) throw new Error(String(res.status));
    return await res.arrayBuffer();
  } catch {
    if (optional) return null;
    throw new HttpError(0, `Couldn't load ${name} for the PDF. Check your connection.`);
  }
}

let fontsLoading: Promise<unknown> | null = null;
let stampLoading: Promise<unknown> | null = null;

// Fonts are needed by every document; the stamp image only by the price
// letter, so it's fetched on its own.
export function loadAssets({ stamp = false } = {}) {
  if (!fontsLoading) {
    fontsLoading = Promise.all([
      fetchAsset('NotoSansEthiopic_400Regular.ttf'),
      fetchAsset('NotoSansEthiopic_700Bold.ttf'),
    ])
      .then(([regular, bold]) => Object.assign(ASSETS, { regular, bold }))
      .catch((err) => {
        fontsLoading = null;
        throw err;
      });
  }
  if (stamp && !stampLoading) {
    stampLoading = fetchAsset('company-stamp.png', true).then((img) => {
      ASSETS.stamp = img;
    });
  }
  return Promise.all([fontsLoading, stamp ? stampLoading : null]);
}
