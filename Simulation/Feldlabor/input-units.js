import {unitName,unitFactor,unitOptions,defaultUnits} from './units.js';
const lengths=new Set(['depth','shape-x','shape-y','shape-width','shape-height','shape-radius','snap','mesh-size','adaptive-min-size','local-size','local-distance','reference-length','far-length']);
export function descriptor(p,id,type=document.getElementById('bc-type')?.value){
  if(lengths.has(id))return {kind:'length',legacy:.001};
  if(['flow-duration','time-step','flow-ramp'].includes(id))return {kind:'time',legacy:1};
  if(['body-potential','contour-spacing','contour-offset'].includes(id))return {kind:'potential',legacy:1};
  if(id==='field-line-spacing')return {kind:'length',legacy:.001};
  if(id==='coefficient'&&p.mode==='flow')return {kind:'viscosity',legacy:1};
  if(['bc-x','bc-y'].includes(id)){if(p.mode==='flow')return {kind:'velocity',legacy:1};if(p.mode==='mechanics')return {kind:['fixed','roller-x','roller-y'].includes(type)?'length':'pressure',legacy:['fixed','roller-x','roller-y'].includes(type)?.001:1};}
  if(id==='bc-value'){if(p.mode==='flow'||p.mode==='mechanics')return {kind:'pressure',legacy:1};if(p.mode==='electrostatic'&&type==='value')return {kind:'potential',legacy:1};}
  return null;
}
export function legacyNumber(p,id,value){const d=descriptor(p,id);return d?value*unitFactor(p,d.kind)/d.legacy:value;}
export function refreshInputUnits(p,fresh=[]){
  for(const kind of Object.keys(defaultUnits)){const field=document.getElementById('unit-'+kind);if(field){if(!field.options.length)field.replaceChildren(...Object.keys(unitOptions[kind]).map(u=>new Option(u,u)));field.value=unitName(p,kind);}}
  for(const input of document.querySelectorAll('input[type="number"]')){const d=descriptor(p,input.id);if(!d)continue;const factor=unitFactor(p,d.kind),previous=fresh.includes(input.id)?d.legacy:Number(input.dataset.unitFactor??d.legacy);if(input.value.trim()&&Number.isFinite(Number(input.value))){if(input.dataset.unitKind&&input.dataset.unitKind!==d.kind&&!fresh.includes(input.id))input.value=0;else input.value=Number((Number(input.value)*previous/factor).toPrecision(12));}input.dataset.unitKind=d.kind;input.dataset.unitFactor=factor;const label=input.closest('label');if(label&&label.firstChild?.nodeType===3){const raw=label.firstChild.textContent;label.firstChild.textContent=raw.replace(/\([^()]*\)(?=[^()]*$)/,match=>'('+unitName(p,d.kind)+(match.includes(';')?';'+match.slice(match.indexOf(';')+1,-1):'')+')');}}
  const vertexLabel=document.getElementById('vertices')?.closest('label');if(vertexLabel?.firstChild?.nodeType===3)vertexLabel.firstChild.textContent='Punkte: x; y in '+unitName(p,'length')+', eine Zeile je Punkt';
}
