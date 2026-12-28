// The normal site loads .glb files. The share build (tools/share.mjs) carries the same models as JSON page data,
// because the preview host does not hand .glb files to people who open a public link.
const SHARE = import.meta.env.MODE === 'share', CAR_BYTES = 1.9e6;

function bytes(b64) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64).buffer;
  const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer;
}

/** name: path in models/ without the extension · onProgress({ loaded, total }) */
export async function loadCar(loader, name, onProgress) {
  if (!SHARE) return loader.loadAsync(`models/${name}.glb`, onProgress);
  const r = await fetch(`models/${name}.json`); if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const parts = [], rd = r.body.getReader(); let loaded = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); loaded += value.length; onProgress?.({ loaded: Math.min(loaded, CAR_BYTES), total: CAR_BYTES }); }
  const { data } = JSON.parse(await new Blob(parts).text());
  return loader.parseAsync(bytes(data), '');
}
