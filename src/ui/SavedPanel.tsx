import { useEffect, useMemo, useRef, useState } from 'react';
import { priceRecipe } from '../engine/pricing';
import type { SavedRecipe } from '../engine/types';
import * as db from '../store/db';
import { currentRecipe, useStore } from '../store/useStore';
import { Icon, money } from './common';
import { download, useT } from './hooks';

export function SavedPanel() {
  const t = useT();
  const saved = useStore((s) => s.saved);
  const refresh = useStore((s) => s.refreshSaved);
  const notify = useStore((s) => s.notify);
  const loadRecipe = useStore((s) => s.loadRecipe);
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? saved.filter((s) => s.name.toLowerCase().includes(q)) : saved;
  }, [saved, query]);

  const guard = async (fn: () => Promise<void>) => {
    try {
      await fn();
      await refresh();
    } catch {
      notify(t('saved.storageError'), 'error');
    }
  };

  const snapshot = () => currentRecipe(useStore.getState());

  const onSave = () =>
    guard(async () => {
      const finalName = name.trim() || t('saved.defaultName', { n: saved.length + 1 });
      await db.saveRecipe(finalName, snapshot());
      setName('');
      notify(t('saved.saved', { name: finalName }));
    });

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const res = await db.importRecipes(await f.text());
      await refresh();
      notify(t('saved.importOk', { n: res.added }) + (res.skipped ? ` · ${t('saved.skipped', { n: res.skipped })}` : ''));
    } catch (e) {
      notify(e instanceof db.ImportError ? t('saved.importBad') : t('saved.storageError'), 'error');
    }
    if (file.current) file.current.value = '';
  };

  const onExport = () =>
    download(db.buildExport(saved.map((s) => ({ name: s.name, recipe: s.recipe, createdAt: s.createdAt, updatedAt: s.updatedAt }))), 'pizza-atelier-recipes.json');

  const summary = (s: SavedRecipe) =>
    `${t(`size.${s.recipe.size}`)} · ${t(`crust.${s.recipe.crust}`)} · ${t('tp.count', { n: Object.keys(s.recipe.toppings).length })} · ${money(priceRecipe(s.recipe).total)}`;

  return (
    <div className="panel__section" data-testid="saved-panel">
      <section>
        <h3>{t('saved.saveCurrent')}</h3>
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave();
          }}
        >
          <input
            className="input"
            value={name}
            maxLength={60}
            placeholder={t('saved.name')}
            aria-label={t('saved.name')}
            onChange={(e) => setName(e.target.value)}
            data-testid="recipe-name"
          />
          <button type="submit" className="btn btn--primary" data-testid="recipe-save">
            <Icon name="heart" /> {t('saved.save')}
          </button>
        </form>
      </section>
      <section>
        <div className="row">
          <h3>{t('saved.title')}</h3>
          <div className="btnrow btnrow--tight">
            <button type="button" className="link-btn" onClick={() => file.current?.click()} data-testid="recipes-import">
              <Icon name="upload" size={16} /> {t('saved.import')}
            </button>
            <button type="button" className="link-btn" onClick={onExport} disabled={!saved.length} data-testid="recipes-export">
              <Icon name="download" size={16} /> {t('saved.export')}
            </button>
          </div>
        </div>
        <input ref={file} type="file" accept="application/json,.json" hidden data-testid="recipes-import-input" onChange={(e) => void onImport(e.target.files?.[0])} />
        <label className="search">
          <Icon name="search" size={18} />
          <input className="input" type="search" value={query} placeholder={t('saved.search')} aria-label={t('saved.search')} onChange={(e) => setQuery(e.target.value)} data-testid="recipe-search" />
        </label>
        {saved.length === 0 ? <p className="hint" data-testid="recipes-empty">{t('saved.empty')}</p> : null}
        {saved.length > 0 && shown.length === 0 ? <p className="hint">{t('saved.noMatch')}</p> : null}
        <ul className="recipes" data-testid="recipes-list">
          {shown.map((s) => (
            <li key={s.id} className="recipe" data-testid="recipe-item">
              {editing === s.id ? (
                <form
                  className="inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void guard(async () => {
                      await db.updateRecipe(s.id, { name: editName });
                      setEditing(null);
                      notify(t('saved.updated', { name: editName.trim() || s.name }));
                    });
                  }}
                >
                  <input className="input" value={editName} maxLength={60} aria-label={t('saved.name')} onChange={(e) => setEditName(e.target.value)} data-testid="recipe-edit-name" autoFocus />
                  <button type="submit" className="btn btn--primary" data-testid="recipe-edit-save">{t('saved.save')}</button>
                  <button
                    type="button"
                    className="btn"
                    data-testid="recipe-edit-replace"
                    onClick={() =>
                      void guard(async () => {
                        await db.updateRecipe(s.id, { name: editName, recipe: snapshot() });
                        setEditing(null);
                        notify(t('saved.updated', { name: editName.trim() || s.name }));
                      })
                    }
                  >
                    {t('bar.save')}
                  </button>
                </form>
              ) : (
                <>
                  <div className="recipe__info">
                    <b data-testid="recipe-title">{s.name}</b>
                    <span className="muted">{summary(s)}</span>
                  </div>
                  <div className="btnrow btnrow--tight">
                    <button type="button" className="btn btn--sm" data-testid="recipe-load" onClick={() => { loadRecipe(s.recipe); notify(t('saved.loaded', { name: s.name })); useStore.getState().setTab('build'); }}>{t('saved.load')}</button>
                    <button type="button" className="btn btn--sm" data-testid="recipe-edit" onClick={() => { setEditing(s.id); setEditName(s.name); }}>{t('saved.edit')}</button>
                    <button type="button" className="btn btn--sm" data-testid="recipe-duplicate" onClick={() => void guard(async () => { await db.duplicateRecipe(s.id, t('saved.copySuffix')); })}>{t('saved.duplicate')}</button>
                    {confirm === s.id ? (
                      <>
                        <span className="muted">{t('saved.confirmDelete', { name: s.name })}</span>
                        <button type="button" className="btn btn--sm btn--danger" data-testid="recipe-delete-confirm" onClick={() => void guard(async () => { await db.deleteRecipe(s.id); setConfirm(null); notify(t('saved.deleted')); })}>{t('saved.delete')}</button>
                        <button type="button" className="btn btn--sm" onClick={() => setConfirm(null)}>{t('common.cancel')}</button>
                      </>
                    ) : (
                      <button type="button" className="btn btn--sm" data-testid="recipe-delete" onClick={() => setConfirm(s.id)}>{t('saved.delete')}</button>
                    )}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
