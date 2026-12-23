import test from 'node:test';
import assert from 'node:assert/strict';
import {example,region,clone} from '../Simulation/Feldlabor/project.js';
import {modelTreeSummary} from '../Simulation/Feldlabor/model-tree.js';
import {captureEdges} from '../Simulation/Feldlabor/selection.js';
import {RECOVERY_KEY,RECOVERY_MAX_BYTES,encodeRecovery,decodeRecovery,createRecoveryStore,mountProjectRecovery} from '../Simulation/Feldlabor/project-recovery.js';

const memoryStorage=()=>{
  const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,val)=>map.set(key,String(val)),removeItem:key=>map.delete(key),map};
};

test('model tree represents effective conductor conditions, materials and ordinary boundaries',()=>{
  const p=example('parallel-plates');
  p.units.potential='kV';p.regions[1].conductor.potential=1000;p.regions[2].conductor.kind='ground';
  let summary=modelTreeSummary(p);
  assert.deepEqual(summary.regions.map(r=>r.role),['Rechengebiet','Elektrode','Erdung']);
  assert.equal(summary.materials.length,1);assert.match(summary.materials[0].value,/εr = 1/);
  assert.match(summary.boundaries.find(b=>b.id==='electrode').whole,/1 kV/);
  assert.match(summary.boundaries.find(b=>b.id==='ground').whole,/0 V/);
  assert.equal(summary.boundaries[0].buckets[0].keys.length,4);
  p.electrostatic.outer='ground';summary=modelTreeSummary(p);assert.match(summary.boundaries[0].whole,/Geerdete Umhüllung/);
  p.electrostatic.outer='far';summary=modelTreeSummary(p);assert.match(summary.boundaries[0].whole,/Robin/);
  const plate=example('heat-plate');summary=modelTreeSummary(plate);
  assert.equal(summary.boundaries[0].buckets.length,3);assert.ok(summary.boundaries[0].buckets.some(b=>b.label.includes('100 °C')));assert.ok(summary.boundaries[0].buckets.some(b=>b.keys.length===2));
});

test('model tree distinguishes stale and valid edge groups instead of presenting incorrect boundary assignments',()=>{
  const p=example('plate'),refs=captureEdges(p,new Set(['domain:1','domain:3']));
  p.edgeGroups.push({id:'group',name:'Beide Seiten',edges:refs});p.regions[0].points[0][0]=.001;
  const summary=modelTreeSummary(p,{mesh:{points:[[0,0],[1,0],[0,1]],triangles:[{nodes:[0,1,2]}],minAngle:45},result:{frames:[{},{}]},issues:[{severity:'warning'},{severity:'error'}]});
  assert.equal(summary.groups[0].count,1);assert.equal(summary.groups[0].stale,1);assert.deepEqual(summary.groups[0].keys,['domain:1']);
  assert.match(summary.mesh,/3 Knoten · 1 Dreieck/);assert.match(summary.results,/2 Zeitzustände/);assert.equal(summary.errors,1);assert.equal(summary.warnings,1);
});

test('recovery snapshot is bounded, validated and stores project schema rather than calculated fields',()=>{
  const p=example('tension-hole');p.result={mesh:'never persist'};p.tempMarkup='<script>no</script>';
  const time=Date.UTC(2026,11,23,9),text=encodeRecovery(p,time),answer=decodeRecovery(text);
  assert.equal(answer.savedAt,time);assert.equal(answer.project.title,p.title);assert.deepEqual(answer.project.regions.map(r=>r.points),p.regions.map(r=>r.points));
  assert.equal('result' in answer.project,false);assert.equal('tempMarkup' in answer.project,false);
  const invalid=clone(p);invalid.regions[0].points[0]=[NaN,0];assert.throws(()=>encodeRecovery(invalid));assert.throws(()=>decodeRecovery('{'),/JSON/);
  assert.throws(()=>decodeRecovery('x'.repeat(RECOVERY_MAX_BYTES+1)),/zu große/);
  assert.throws(()=>decodeRecovery(JSON.stringify({version:2,savedAt:time,project:p})),/unbekannt/);
});

test('recovery only touches one key; rejects invalid updates and reports corrupt/unavailable storage',()=>{
  const storage=memoryStorage();storage.setItem('other-tool','unrelated');const store=createRecoveryStore(storage);
  assert.equal(store.read().state,'empty');const p=example('plate');assert.equal(store.write(p,123).state,'ready');
  const old=storage.getItem(RECOVERY_KEY);assert.equal(store.read().project.title,p.title);
  const invalid=clone(p);invalid.depth=-1;assert.equal(store.write(invalid).state,'unavailable');assert.equal(storage.getItem(RECOVERY_KEY),old);
  const quota=createRecoveryStore({...storage,setItem(){throw Error('quota');}});assert.equal(quota.write(p).state,'unavailable');assert.equal(storage.getItem(RECOVERY_KEY),old);
  storage.setItem(RECOVERY_KEY,'corrupt');assert.equal(store.read().state,'corrupt');assert.equal(store.clear().state,'empty');assert.equal(storage.getItem(RECOVERY_KEY),null);assert.equal(storage.getItem('other-tool'),'unrelated');
  const denied=createRecoveryStore({getItem(){throw Error('denied');},setItem(){throw Error('denied');},removeItem(){throw Error('denied');}});
  assert.equal(denied.read().state,'unavailable');assert.equal(denied.clear().state,'unavailable');assert.equal(denied.write(p).state,'unavailable');
});

// Small DOM double for recovery's explicit decisions. Browser workflow tests
// cover the integrated UI; this tests all overwrite decisions deterministically.
function recoveryRoot(){
  const document={createElement(tag){return {tag,ownerDocument:document,hidden:false,textContent:'',children:[],events:{},setAttribute(){},append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},addEventListener(key,handler){this.events[key]=handler;},click(){if(!this.hidden)this.events.click?.();}};}};
  return document.createElement('section');
}
test('restore is explicit and blocked restore never overwrites a previous backup',()=>{
  const storage=memoryStorage(),old=example('parallel-plates');old.title='Alte Sicherung';storage.setItem(RECOVERY_KEY,encodeRecovery(old));const raw=storage.getItem(RECOVERY_KEY);
  let project=example('plate'),allowRestore=false,restoreCount=0;const root=recoveryRoot();
  const ctrl=mountProjectRecovery({root,storage,getProject:()=>project,restoreProject:p=>{restoreCount++;if(!allowRestore)return false;project=p;return true;}});
  const [status,actions]=root.children,[restore,discard]=actions.children;
  assert.equal(restoreCount,0);assert.match(status.textContent,/Alte Sicherung/);assert.equal(restore.hidden,false);
  project.title='Neu bearbeitet';assert.equal(ctrl.save(),false);assert.equal(storage.getItem(RECOVERY_KEY),raw);
  restore.click();assert.equal(restoreCount,1);assert.equal(project.title,'Neu bearbeitet');assert.equal(storage.getItem(RECOVERY_KEY),raw);assert.equal(restore.hidden,false);
  allowRestore=true;restore.click();assert.equal(project.title,'Alte Sicherung');assert.equal(restore.hidden,true);assert.equal(storage.getItem(RECOVERY_KEY),raw);
  project.title='Wieder bearbeitet';assert.equal(ctrl.save(),true);assert.equal(decodeRecovery(storage.getItem(RECOVERY_KEY)).project.title,'Wieder bearbeitet');
  discard.click();assert.equal(storage.getItem(RECOVERY_KEY),null);
});

test('discard chooses between removing an old backup and securing edits made while the decision was pending',()=>{
  const storage=memoryStorage();let project=example('plate'),root=recoveryRoot();
  storage.setItem(RECOVERY_KEY,encodeRecovery(example('heat-plate')));
  let ctrl=mountProjectRecovery({root,storage,getProject:()=>project,restoreProject:()=>true});
  root.children[1].children[1].click();assert.equal(storage.getItem(RECOVERY_KEY),null);
  project.title='Meine Elektrostatik';assert.equal(ctrl.save(),true);
  root=recoveryRoot();ctrl=mountProjectRecovery({root,storage,getProject:()=>project,restoreProject:()=>true});project.title='Meine neue Bearbeitung';assert.equal(ctrl.save(),false);
  root.children[1].children[1].click();assert.equal(decodeRecovery(storage.getItem(RECOVERY_KEY)).project.title,project.title);
  // A second tab overwrites the single slot. Save must stop and present it.
  storage.setItem(RECOVERY_KEY,encodeRecovery(example('convection')));const other=storage.getItem(RECOVERY_KEY);project.title='Weitere Änderung';assert.equal(ctrl.save(),false);assert.equal(storage.getItem(RECOVERY_KEY),other);assert.match(root.children[0].textContent,/gefunden/);
});
