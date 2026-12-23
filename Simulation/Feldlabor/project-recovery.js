import {readProject} from './project.js';
import {validateGeometry} from './geometry.js';
import {validatePhysics} from './solver.js';

export const RECOVERY_KEY='werkzeugdeck/fem-labor-2d/recovery-v1';
export const RECOVERY_MAX_BYTES=2_000_000;
const bytes=text=>new TextEncoder().encode(text).length;

function verifiedProject(project){
  // Whitelist the project schema and never retain meshes/results, provisional
  // drawing states, arbitrary imported markup or unrelated localStorage data.
  const clean=readProject(JSON.stringify(project));
  validateGeometry(clean);validatePhysics(clean);return clean;
}
export function encodeRecovery(project,savedAt=Date.now()){
  if(!Number.isFinite(savedAt)||savedAt<=0||savedAt>8.64e15)throw new Error('Ungültiger Sicherungszeitpunkt.');
  const clean=verifiedProject(project),text=JSON.stringify({version:1,savedAt,project:clean});
  if(bytes(text)>RECOVERY_MAX_BYTES)throw new Error('Lokale Sicherung ist größer als 2 MB.');
  return text;
}
export function decodeRecovery(text){
  if(typeof text!=='string'||text.length>RECOVERY_MAX_BYTES||bytes(text)>RECOVERY_MAX_BYTES)throw new Error('Ungültige oder zu große lokale Sicherung.');
  let value;try{value=JSON.parse(text);}catch{throw new Error('Lokale Sicherung enthält kein gültiges JSON.');}
  if(value?.version!==1||!Number.isFinite(value.savedAt)||value.savedAt<=0||value.savedAt>8.64e15||!value.project)throw new Error('Lokales Sicherungsformat ist unbekannt.');
  return {savedAt:value.savedAt,project:verifiedProject(value.project)};
}

// Small, synchronous storage abstraction to test quota, corrupt data and absent
// localStorage without a browser. Never touch any key other than RECOVERY_KEY.
export function createRecoveryStore(storage){
  function read(){
    try{
      const raw=storage.getItem(RECOVERY_KEY);if(raw===null)return {state:'empty',raw:null};
      try{return {state:'ready',raw,...decodeRecovery(raw)};}catch(error){return {state:'corrupt',raw,message:error.message};}
    }catch(error){return {state:'unavailable',message:error?.message};}
  }
  function write(project,savedAt=Date.now()){
    try{const raw=encodeRecovery(project,savedAt);storage.setItem(RECOVERY_KEY,raw);return {state:'ready',raw,...decodeRecovery(raw)};}
    catch(error){return {state:'unavailable',message:error?.message};}
  }
  function clear(){try{storage.removeItem(RECOVERY_KEY);return {state:'empty',raw:null};}catch(error){return {state:'unavailable',message:error?.message};}}
  return {read,write,clear};
}

export function mountProjectRecovery({root,getProject,restoreProject,onStatus=()=>{},storage}){
  const doc=root.ownerDocument;
  let local=storage;try{if(!local)local=doc.defaultView.localStorage;}catch{local=null;}
  const store=createRecoveryStore(local),first=store.read();let current=first,pending=['ready','corrupt'].includes(first.state),dirtyWhilePending=false,lastRaw=first.raw??null,readyJSON=first.state==='ready'?JSON.stringify(first.project):null;
  const status=doc.createElement('p');status.className='hint recovery-status';status.setAttribute('role','status');
  const actions=doc.createElement('div');actions.className='row recovery-actions';
  const restore=doc.createElement('button');restore.type='button';restore.textContent='Wiederherstellen';
  const discard=doc.createElement('button');discard.type='button';discard.textContent='Lokale Sicherung verwerfen';
  actions.append(restore,discard);root.replaceChildren(status,actions);
  const date=time=>new Date(time).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'});
  const refresh=()=>{
    restore.hidden=!(pending&&current.state==='ready');discard.hidden=!(current.state==='ready'||current.state==='corrupt');
    discard.textContent=pending?'Lokale Sicherung verwerfen':'Lokale Sicherung löschen';actions.hidden=restore.hidden&&discard.hidden;
    if(current.state==='unavailable')status.textContent='Lokale Wiederherstellung nicht verfügbar. Projekt bei Bedarf als JSON-Datei speichern.';
    else if(current.state==='corrupt')status.textContent='Eine lokale Sicherung ist ungültig. Verwerfen, um neue Änderungen lokal zu sichern.';
    else if(current.state==='ready'&&pending)status.textContent=`Lokale Sicherung „${current.project.title}“ vom ${date(current.savedAt)} gefunden. Wiederherstellen oder verwerfen; bis dahin bleibt die Sicherung unverändert.`;
    else if(current.state==='ready')status.textContent=`Letztes gültiges Modell lokal gesichert: ${date(current.savedAt)}. Keine berechneten Felder gespeichert.`;
    else status.textContent='Übernommene Modelländerungen werden lokal in diesem Browser gesichert. Für dauerhafte Dateien „Projekt speichern“ nutzen.';
  };
  const clear=()=>{
    const outcome=store.clear();if(outcome.state==='unavailable'){onStatus('Lokale Sicherung konnte nicht gelöscht werden. Projektdatei nutzen.',true);return false;}
    current=outcome;pending=false;dirtyWhilePending=false;lastRaw=null;readyJSON=null;refresh();return true;
  };
  function save(){
    if(pending){dirtyWhilePending=true;return false;}
    // A second tab may have created or changed the one available snapshot.
    // Do not silently overwrite it; present the conflict for explicit resolution.
    const before=store.read();if(before.state==='unavailable'){current=before;refresh();return false;}
    if(before.raw!==lastRaw&&['ready','corrupt'].includes(before.state)){current=before;pending=true;dirtyWhilePending=true;lastRaw=before.raw;readyJSON=null;refresh();return false;}
    let clean;try{clean=verifiedProject(getProject());}catch{return false;}
    const json=JSON.stringify(clean);if(before.state==='ready'&&json===readyJSON&&before.raw===lastRaw)return true;
    current=store.write(clean);if(current.state==='ready'){lastRaw=current.raw;readyJSON=JSON.stringify(current.project);}
    refresh();return current.state==='ready';
  }
  restore.addEventListener('click',()=>{
    if(!pending||current.state!=='ready')return;
    try{if(restoreProject(structuredClone(current.project))===false)return;pending=false;dirtyWhilePending=false;readyJSON=JSON.stringify(current.project);refresh();onStatus('Gültiges Modell aus der lokalen Sicherung wiederhergestellt. Ergebnisse bitte neu berechnen.');}
    catch(error){onStatus(`Wiederherstellung nicht möglich: ${error.message}`,true);}
  });
  discard.addEventListener('click',()=>{
    const wasPending=pending,hadEdits=dirtyWhilePending;
    const before=store.read();if(before.raw!==lastRaw&&['ready','corrupt'].includes(before.state)){current=before;pending=true;lastRaw=before.raw;readyJSON=null;refresh();onStatus('Die Sicherung wurde in einem anderen Tab geändert. Vor dem Verwerfen bitte prüfen.',true);return;}
    if(!clear())return;
    // Once the conflicting/previous backup is deliberately discarded, persist
    // the current committed model if the user was editing during that decision.
    // Deleting an already active backup instead leaves it empty until next edit.
    if(wasPending&&hadEdits){const saved=save();onStatus(saved?'Vorherige lokale Sicherung verworfen; aktuelles gültiges Modell lokal gesichert.':'Vorherige lokale Sicherung verworfen. Aktuelles Modell nicht lokal gespeichert; Projektdatei nutzen.',!saved);}
    else onStatus('Lokale Sicherung gelöscht. Neue übernommene Änderungen werden wieder lokal gesichert.');
  });
  refresh();return {save,refresh,clear};
}
