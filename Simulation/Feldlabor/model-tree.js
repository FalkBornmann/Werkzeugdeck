import {modes} from './project.js';
import {boundarySignature,edgeKey,resolveEdges} from './selection.js';
import {fromSI,unitName} from './units.js';
import {regionColor,format} from './render.js';

const count=(n,singular,plural)=>`${n.toLocaleString('de-DE')} ${n===1?singular:plural}`;
const quantity=(p,kind,value)=>`${format(fromSI(p,kind,value))} ${unitName(p,kind)}`;

export function regionRole(p,r){
  if(p.mode==='electrostatic'&&r.conductor)return r.conductor.kind==='ground'?'Erdung':r.conductor.kind==='floating'?'Potentialfreier Leiter':'Elektrode';
  return r.role==='domain'?'Rechengebiet':r.role==='material'?'Innenmaterial':p.mode==='flow'?'Hindernis':'Ausschnitt';
}
function conditionLabel(p,b){
  if(p.mode==='heat')return ({insulated:'Isoliert',value:`T = ${format(b.value)} °C`,flux:`Wärmestromdichte ${format(b.value)} W/m²`,convection:`h = ${format(b.value)} W/(m² K), T∞ = ${format(b.ambient)} °C`})[b.type]??b.type;
  if(p.mode==='electrostatic')return ({insulated:'Isoliert',value:`φ = ${quantity(p,'potential',b.value)}`,flux:`Ladungsfluss ${format(b.value)} C/m²`})[b.type]??b.type;
  if(p.mode==='mechanics'){
    const u=d=>`${format(fromSI(p,'length',b[d]))} ${unitName(p,'length')}`;
    return ({free:'Freier Rand',fixed:`Fest: uₓ ${u('x')}, uᵧ ${u('y')}`, 'roller-x':`uₓ = ${u('x')}`, 'roller-y':`uᵧ = ${u('y')}`,traction:`Flächenlast (${format(b.x/1e6)}; ${format(b.y/1e6)}) MPa`,pressure:`Druck ${format(b.value/1e6)} MPa`})[b.type]??b.type;
  }
  return ({wall:'Haftwand',inlet:`Einlass ${b.profile==='parabolic'?'parabolisch':'konstant'}: (${format(fromSI(p,'velocity',b.x))}; ${format(fromSI(p,'velocity',b.y))}) ${unitName(p,'velocity')}`,outlet:`Auslass p = ${quantity(p,'pressure',b.value)}`})[b.type]??b.type;
}
function effectiveWholeCondition(p,r){
  if(p.mode!=='electrostatic')return null;
  if(r.conductor)return r.conductor.kind==='floating'?`Gesamtladung Q = ${format(r.conductor.charge)} C`:r.conductor.kind==='ground'?'Gesamter Körper: 0 V':`Gesamter Körper: φ = ${quantity(p,'potential',r.conductor.potential)}`;
  if(r.role==='domain'&&p.electrostatic?.outer==='ground')return 'Geerdete Umhüllung: 0 V';
  if(r.role==='domain'&&p.electrostatic?.outer==='far')return 'Robin-Fernfeldnäherung';
  return null;
}
function materialLabel(p,r){
  if(r.role==='void')return null;
  if(p.mode==='heat')return `k = ${format(r.k)} W/(m K)`;
  if(p.mode==='electrostatic')return `εr = ${format(r.epsilonR)}`;
  if(p.mode==='mechanics')return `E = ${format(r.young/1e9)} GPa · ν = ${format(r.poisson)}`;
  return `ρ = ${format(p.flow.density)} kg/m³ · μ = ${quantity(p,'viscosity',p.flow.viscosity)}`;
}

// Pure summary of the *active* physics. Groups are references, not extra boundary
// conditions; stale geometry is kept visible but never treated as a valid edge.
export function modelTreeSummary(project,{mesh=null,result=null,issues=[]}={}){
  const p=project,groups=(p.edgeGroups||[]).map(g=>{
    const refs=resolveEdges(p,g.edges),ids=[...refs.selection];
    return {id:g.id,name:g.name,keys:ids,count:ids.length,stale:refs.stale.length};
  });
  const regions=p.regions.map((r,i)=>({id:r.id,name:r.name,role:regionRole(p,r),pointCount:r.points.length,color:regionColor(i)}));
  const materials=p.regions.filter(r=>r.role!=='void'&&(p.mode!=='flow'||r.role==='domain')).map(r=>({id:r.id,name:r.name,value:materialLabel(p,r)}));
  const boundaries=p.regions.filter(r=>r.role!=='material').map(r=>{
    const whole=effectiveWholeCondition(p,r);if(whole)return {id:r.id,name:r.name,whole,buckets:[]};
    const map=new Map();for(let i=0;i<r.points.length;i++){
      const b=r.boundaries[p.mode][i],sig=boundarySignature(b,p.mode);
      if(!map.has(sig))map.set(sig,{label:conditionLabel(p,b),keys:[]});
      map.get(sig).keys.push(edgeKey({region:r.id,edge:i}));
    }
    return {id:r.id,name:r.name,whole:null,buckets:[...map.values()]};
  });
  const m=mesh||result?.mesh;
  return {title:p.title,mode:modes[p.mode].title,regions,materials,boundaries,groups,
    mesh:m?`${count(m.points.length,'Knoten','Knoten')} · ${count(m.triangles.length,'Dreieck','Dreiecke')} · ∠ min ${format(m.minAngle)}°`:'Noch nicht vernetzt',
    results:result?'Feld berechnet'+(result.frames?.length>1?` · ${count(result.frames.length,'Zeitzustand','Zeitzustände')}`:''):'Noch keine Ergebnisse',
    errors:issues.filter(i=>i.severity==='error').length,warnings:issues.filter(i=>i.severity==='warning').length};
}

// Native buttons/details keep the tree keyboard-accessible. Re-render only when
// the semantic model changes; preserve open branches and the focused control.
export function mountModelTree({root,getProject,getSelected,getSelection,getStage,getMesh,getResult,getIssues,selectRegion,selectGroup,setStage,selectEdges,isLocked=()=>false}){
  const doc=root.ownerDocument;let last='',oldStage='';
  const element=(tag,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  function refresh(){
    const stage=getStage(),selected=getSelected(),selection=new Set(getSelection()||[]),locked=isLocked(),data=modelTreeSummary(getProject(),{mesh:getMesh(),result:getResult(),issues:getIssues()||[]});
    const signature=JSON.stringify([stage,selected,[...selection].sort(),locked,data]);if(signature===last)return;last=signature;
    const focused=root.contains(doc.activeElement)?doc.activeElement.dataset.treeKey:null;
    const opened=new Map([...root.querySelectorAll('details[data-tree-branch]')].map(e=>[e.dataset.treeBranch,e.open]));
    const frag=doc.createDocumentFragment(),changedStage=stage!==oldStage;oldStage=stage;
    const button=(key,label,meta,action,{active=false,disabled=locked}={})=>{
      const b=element('button','model-tree-item');b.type='button';b.dataset.treeKey=key;b.disabled=disabled;
      b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));
      b.append(element('span','model-tree-label',label));if(meta)b.append(element('small','model-tree-meta',meta));
      b.addEventListener('click',action);return b;
    };
    const branch=(id,label,autoOpen=false)=>{
      const section=element('details','model-tree-section');section.dataset.treeBranch=id;section.open=autoOpen&&(changedStage||!opened.has(id))||opened.get(id)===true;
      const title=element('summary','',label);title.dataset.treeKey='branch-'+id;section.append(title);const list=element('div','model-tree-list');section.append(list);frag.append(section);return list;
    };
    const heading=element('div','model-tree-title',data.mode);frag.append(heading);
    const geometries=branch('geometry',`Geometrie · ${data.regions.length}`,true);geometries.id='region-list';geometries.classList.add('region-list');geometries.setAttribute('aria-label','Bereiche');
    for(const r of data.regions){const b=button('region-'+r.id,r.name,`${r.role} · ${r.pointCount} Punkte`,()=>selectRegion(r.id),{active:selected===r.id});b.dataset.id=r.id;b.style.setProperty('--region-color',r.color);geometries.append(b);}
    const materials=branch('materials',`Materialien · ${data.materials.length}`);
    for(const m of data.materials)materials.append(button('material-'+m.id,m.name,m.value,()=>selectRegion(m.id,'geometry'),{active:selected===m.id}));
    const bounds=branch('boundary','Randbedingungen',stage==='boundary');
    if(data.groups.length){bounds.append(element('div','model-tree-subtitle','Kantengruppen'));
      for(const g of data.groups){const active=g.keys.length>0&&g.keys.every(k=>selection.has(k))&&g.keys.length===selection.size;
        bounds.append(button('group-'+g.id,g.name,count(g.count,'Kante','Kanten')+(g.stale?` · ${g.stale} nicht zugeordnet`:''),()=>selectGroup(g.id,'boundary'),{active,disabled:locked||g.count===0}));}}
    for(const r of data.boundaries){
      if(r.whole){bounds.append(button('whole-'+r.id,r.name,r.whole,()=>selectRegion(r.id,'boundary'),{active:selected===r.id&&stage==='boundary'}));continue;}
      bounds.append(element('div','model-tree-subtitle',r.name));
      for(const [i,b] of r.buckets.entries())bounds.append(button(`boundary-${r.id}-${i}`,b.label,count(b.keys.length,'Kante','Kanten'),()=>selectEdges?selectEdges(new Set(b.keys),r.id,'boundary'):selectRegion(r.id,'boundary'),{active:stage==='boundary'&&b.keys.every(k=>selection.has(k))&&b.keys.length===selection.size}));
    }
    const net=button('stage-mesh','Netz',data.mesh,()=>setStage('mesh'),{active:stage==='mesh'});frag.append(net);
    const res=button('stage-results','Ergebnisse',data.results,()=>setStage('results'),{active:stage==='results'});frag.append(res);
    if(data.errors||data.warnings){const note=element('div','model-tree-meta',`${count(data.errors,'Fehler','Fehler')} · ${count(data.warnings,'Hinweis','Hinweise')} in Modellprüfung`);frag.append(note);}
    root.replaceChildren(frag);
    if(focused){const next=[...root.querySelectorAll('[data-tree-key]')].find(e=>e.dataset.treeKey===focused&&!e.disabled);if(next)next.focus({preventScroll:true});}
  }
  refresh();return {refresh};
}
