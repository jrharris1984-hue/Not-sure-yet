const PREFIX = "ultra-studio:builder-draft:v1:";
const drafts = new Map();
export const builderDraftKey = characterId => `${PREFIX}${characterId || "new"}`;

export function readBuilderDraft(characterId) {
  const key = builderDraftKey(characterId);
  try {
    const raw = drafts.get(key) || window.sessionStorage.getItem(key) || window.localStorage.getItem(key);
    const draft = raw ? JSON.parse(raw) : null;
    return draft?.version === 1 ? draft : null;
  } catch { return null; }
}

export function writeBuilderDraft(characterId, draft) {
  const key = builderDraftKey(characterId);
  const raw = JSON.stringify({ ...draft, version: 1, savedAt: Date.now() });
  drafts.set(key, raw);
  let saved = false;
  try { window.sessionStorage.setItem(key, raw); saved = true; } catch { /* Try durable browser storage below. */ }
  try { window.localStorage.setItem(key, raw); saved = true; } catch { /* Memory/session storage remain available. */ }
  return saved;
}

export function clearBuilderDraft(characterId) {
  const key = builderDraftKey(characterId);
  drafts.delete(key);
  try { window.sessionStorage.removeItem(key); } catch { /* Storage unavailable. */ }
  try { window.localStorage.removeItem(key); } catch { /* Storage unavailable. */ }
}

export function resetWorkspaceDrafts() {
  drafts.clear();
  for (const storageName of ["sessionStorage", "localStorage"]) {
    try {
      const storage = window[storageName];
      Object.keys(storage).filter(key => key.startsWith(PREFIX)).forEach(key => storage.removeItem(key));
    } catch { /* Memory reset still works when storage is unavailable. */ }
  }
}
let description = '';
export const readDescriptionDraft = () => description;
export const writeDescriptionDraft = text => { description = text; };
export function startWorkspaceSession() {
  // Keep the URL and tab-scoped drafts across refreshes. Explicit reset clears drafts.
  drafts.clear();
  description = '';
}
