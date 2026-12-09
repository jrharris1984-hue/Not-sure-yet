const KEY='ultra-studio-canvas-draft-v2';
const LEGACY_KEY='ultra-studio-canvas-draft-v1';
const REFERENCE_DB='ultra-studio-canvas-reference-v1';
const REFERENCE_STORE='images';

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

function openReferenceDb() {
  return new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(new Error('IndexedDB is unavailable'));return;}
    const request=indexedDB.open(REFERENCE_DB,1);
    request.onupgradeneeded=()=>request.result.createObjectStore(REFERENCE_STORE);
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}

export async function saveStudioReference(file) {
  if(!file)return false;
  try {
    const db=await openReferenceDb();
    return await new Promise(resolve=>{
      const transaction=db.transaction(REFERENCE_STORE,'readwrite');
      transaction.objectStore(REFERENCE_STORE).put({blob:file,name:file.name,type:file.type,lastModified:file.lastModified},'source');
      transaction.oncomplete=()=>{db.close();resolve(true);};
      transaction.onerror=transaction.onabort=()=>{db.close();resolve(false);};
    });
  } catch {return false;}
}

export async function loadStudioReference() {
  try {
    const db=await openReferenceDb();
    return await new Promise(resolve=>{
      const transaction=db.transaction(REFERENCE_STORE,'readonly');
      const request=transaction.objectStore(REFERENCE_STORE).get('source');
      request.onsuccess=()=>{
        const entry=request.result;
        db.close();
        try {resolve(entry?.blob?new File([entry.blob],entry.name || 'studio-reference',{
          type:entry.type || entry.blob.type || 'image/jpeg',lastModified:entry.lastModified || Date.now(),
        }):null);} catch {resolve(null);}
      };
      request.onerror=()=>{db.close();resolve(null);};
    });
  } catch {return null;}
}

export async function clearStudioReference() {
  try {
    const db=await openReferenceDb();
    return await new Promise(resolve=>{
      const transaction=db.transaction(REFERENCE_STORE,'readwrite');
      transaction.objectStore(REFERENCE_STORE).delete('source');
      transaction.oncomplete=()=>{db.close();resolve(true);};
      transaction.onerror=transaction.onabort=()=>{db.close();resolve(false);};
    });
  } catch {return false;}
}
