import {clone,defaultBoundary,modes} from './project.js';
export function applyBody(p,id,kind,potential=0,charge=0){const next=clone(p),r=next.regions.find(r=>r.id===id);if(!r||r.role==='domain')throw new Error('Einen inneren Körper auswählen.');
  if(kind==='dielectric'){r.role='material';delete r.conductor;for(const mode of Object.keys(modes))r.boundaries[mode]=r.points.map(()=>defaultBoundary(mode));}
  else if(kind==='void'){r.role='void';delete r.conductor;}
  else {r.role='void';r.conductor={kind,potential:kind==='ground'?0:potential,charge};r.boundaries.electrostatic=r.points.map(()=>({type:kind==='floating'?'insulated':'value',value:kind==='ground'?0:potential}));}return next;
}
export function physicalProject(p){const next=clone(p);if(p.mode==='electrostatic')for(const r of next.regions)if(r.conductor&&r.conductor.kind!=='floating')r.boundaries.electrostatic=r.points.map(()=>({type:'value',value:r.conductor.kind==='ground'?0:r.conductor.potential}));return next;}
