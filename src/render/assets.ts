/**
 * Optional image asset pipeline. Assets listed in ASSET_MANIFEST.json with
 * `delivered: true` are loaded once and used instead of procedural fallbacks.
 * Everything else renders procedurally, and dev mode reports what is missing.
 */
export interface AssetEntry {
  file: string;
  category: string;
  purpose: string;
  width: number;
  height: number;
  alpha: boolean;
  view: string;
  aspect: string;
  prompt: string;
  negative: string;
  delivered: boolean;
}

const images = new Map<string, HTMLImageElement>();
let entries: AssetEntry[] = [];
let ready: Promise<void> | null = null;

export function initAssets(base = import.meta.env.BASE_URL): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    try {
      const res = await fetch(`${base}assets/ASSET_MANIFEST.json`);
      if (!res.ok) return;
      const json = (await res.json()) as { assets?: AssetEntry[] };
      entries = Array.isArray(json.assets) ? json.assets : [];
    } catch {
      entries = [];
    }
    await Promise.all(
      entries
        .filter((e) => e.delivered)
        .map(
          (e) =>
            new Promise<void>((resolve) => {
              if (images.has(e.file)) return resolve();
              const img = new Image();
              img.onload = () => {
                images.set(e.file, img);
                resolve();
              };
              img.onerror = () => resolve();
              img.src = `${base}assets/${e.file}`;
            }),
        ),
    );
    if (import.meta.env.DEV) {
      const missing = missingAssets();
      if (missing.length) console.info(`[assets] ${missing.length} assets missing, using procedural fallback.`);
    }
  })();
  return ready;
}

export function getAsset(file: string): HTMLImageElement | null {
  return images.get(file) ?? null;
}

export function missingAssets(): string[] {
  return entries.filter((e) => !images.has(e.file)).map((e) => e.file);
}

export function assetCount(): { total: number; loaded: number } {
  return { total: entries.length, loaded: images.size };
}
