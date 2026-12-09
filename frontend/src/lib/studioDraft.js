const KEY='ultra-studio-canvas-draft-v2';
const LEGACY_KEY='ultra-studio-canvas-draft-v1';

function validDraft(draft) {
  return !!draft && [1,2].includes(draft.version) &&
    ['character','describe','image'].includes(draft.mode) &&
    Array.isArray(draft.people) && draft.people.length>0 && draft.people.length<=4 &&
    !draft.people.some(person=>!person?.dna || typeof person.dna!=='object' || typeof person.name!=='string');
}

export function loadStudioDraft() {
  try {
    const current=JSON.parse(localStorage.getItem(KEY));
    if(validDraft(current))return {...current,version:2};
    const legacy=JSON.parse(sessionStorage.getItem(LEGACY_KEY));
    if(!validDraft(legacy))return null;
    const migrated={...legacy,version:2};
    localStorage.setItem(KEY,JSON.stringify(migrated));
    return migrated;
  } catch {return null;}
}

export function saveStudioDraft(draft) {
  try {localStorage.setItem(KEY,JSON.stringify({...draft,version:2}));return true;}catch{return false;}
}

export function clearStudioDraft() {
  try {localStorage.removeItem(KEY);sessionStorage.removeItem(LEGACY_KEY);return true;}catch{return false;}
}
