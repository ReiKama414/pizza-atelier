import Dexie, { type Table } from 'dexie';
import { normalizeRecipe } from '../engine/recipe';
import type { Recipe, SavedRecipe } from '../engine/types';

export interface ChallengeRun {
  id: string;
  at: number;
  orderSeed: number;
  score: number;
  recipePoints: number;
  bakePoints: number;
  timePoints: number;
  timeSec: number;
  burnt: boolean;
}

class AtelierDB extends Dexie {
  recipes!: Table<SavedRecipe, string>;
  runs!: Table<ChallengeRun, string>;
  constructor() {
    super('pizza-atelier');
    this.version(1).stores({ recipes: 'id, name, updatedAt', runs: 'id, at, score' });
  }
}

let db: AtelierDB | null = null;
const get = (): AtelierDB => (db ??= new AtelierDB());

export const EXPORT_VERSION = 1;
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export class ImportError extends Error {}

export async function listRecipes(): Promise<SavedRecipe[]> {
  return get().recipes.orderBy('updatedAt').reverse().toArray();
}

export async function saveRecipe(name: string, recipe: Recipe): Promise<SavedRecipe> {
  const now = Date.now();
  const item: SavedRecipe = { id: uid(), name: name.trim() || 'Pizza', recipe, createdAt: now, updatedAt: now };
  await get().recipes.add(item);
  return item;
}

export async function updateRecipe(id: string, patch: { name?: string; recipe?: Recipe }): Promise<void> {
  const cur = await get().recipes.get(id);
  if (!cur) return;
  await get().recipes.put({
    ...cur,
    name: patch.name?.trim() || cur.name,
    recipe: patch.recipe ?? cur.recipe,
    updatedAt: Date.now(),
  });
}

export async function duplicateRecipe(id: string, suffix: string): Promise<SavedRecipe | null> {
  const cur = await get().recipes.get(id);
  if (!cur) return null;
  const now = Date.now();
  const copy: SavedRecipe = { ...cur, id: uid(), name: `${cur.name} (${suffix})`, createdAt: now, updatedAt: now };
  await get().recipes.add(copy);
  return copy;
}

export async function deleteRecipe(id: string): Promise<void> {
  await get().recipes.delete(id);
}

export function buildExport(items: { name: string; recipe: Recipe; createdAt?: number; updatedAt?: number }[]): string {
  return JSON.stringify(
    { app: 'pizza-atelier', version: EXPORT_VERSION, exportedAt: new Date().toISOString(), recipes: items },
    null,
    2,
  );
}

export function parseImport(text: string): { items: { name: string; recipe: Recipe; createdAt: number; updatedAt: number }[]; skipped: number } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportError('json');
  }
  if (!data || typeof data !== 'object') throw new ImportError('shape');
  const d = data as { app?: unknown; version?: unknown; recipes?: unknown };
  if (d.app !== 'pizza-atelier' || typeof d.version !== 'number' || d.version > EXPORT_VERSION || !Array.isArray(d.recipes)) {
    throw new ImportError('shape');
  }
  const items: { name: string; recipe: Recipe; createdAt: number; updatedAt: number }[] = [];
  let skipped = 0;
  const now = Date.now();
  for (const raw of d.recipes as unknown[]) {
    const r = raw as { name?: unknown; recipe?: unknown; createdAt?: unknown; updatedAt?: unknown } | null;
    const recipe = r ? normalizeRecipe(r.recipe) : null;
    if (!r || !recipe) {
      skipped++;
      continue;
    }
    items.push({
      name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 60) : 'Pizza',
      recipe,
      createdAt: typeof r.createdAt === 'number' ? r.createdAt : now,
      updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : now,
    });
  }
  return { items, skipped };
}

export async function importRecipes(text: string): Promise<{ added: number; skipped: number }> {
  const { items, skipped } = parseImport(text);
  if (!items.length && skipped === 0) throw new ImportError('empty');
  await get().recipes.bulkAdd(items.map((i) => ({ ...i, id: uid() })));
  return { added: items.length, skipped };
}

export async function addRun(run: Omit<ChallengeRun, 'id' | 'at'>): Promise<ChallengeRun> {
  const full: ChallengeRun = { ...run, id: uid(), at: Date.now() };
  await get().runs.add(full);
  return full;
}

export async function listRuns(limit = 30): Promise<ChallengeRun[]> {
  return get().runs.orderBy('at').reverse().limit(limit).toArray();
}

export async function bestScore(): Promise<number> {
  const top = await get().runs.orderBy('score').last();
  return top?.score ?? 0;
}

export async function clearRuns(): Promise<void> {
  await get().runs.clear();
}
