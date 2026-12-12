import {bounds} from './geometry.js';
export function flowReference(p,maximum=0){
  const f=p.flow,root=p.regions.find(r=>r.role==='domain'),box=bounds(root.points);let length,label;
  const inlets=p.regions.filter(r=>r.role!=='material').flatMap(r=>r.points.map((a,i)=>{const b=r.boundaries.flow[i],c=r.points[(i+1)%r.points.length];return {bc:b,length:Math.hypot(c[0]-a[0],c[1]-a[1])};})).filter(e=>e.bc.type==='inlet');
  const weight=inlets.reduce((s,e)=>s+e.length,0),mean=weight?inlets.reduce((s,e)=>s+e.length*Math.hypot(e.bc.x,e.bc.y)*(e.bc.profile==='parabolic'?2/3:1),0)/weight:maximum,peak=inlets.reduce((s,e)=>Math.max(s,Math.hypot(e.bc.x,e.bc.y)),0);
  const kind=f.referenceKind??'auto',objects=p.regions.filter(r=>r.role==='void'),object=objects.find(r=>r.id===f.referenceBody)||objects[0];
  if(kind==='custom'){length=f.referenceLength;label='frei gewählte Bezugslänge';}
  else if((kind==='obstacle'||kind==='auto')&&object){const b=bounds(object.points);length=Math.max(b.xmax-b.xmin,b.ymax-b.ymin);label=object.name+' – größte Körperabmessung';}
  else if(inlets.length){length=Math.max(...inlets.map(e=>e.length));label='Länge des Geschwindigkeitsrandes (Kanalhöhe bei geradem Einlass)';}
  else {length=Math.min(box.xmax-box.xmin,box.ymax-box.ymin);label='kleinere Gebietsabmessung';}
  const speed=f.referenceSpeed==='peak'?(peak||maximum):mean;
  return {length,speed,mean,peak,maximum,label,speedLabel:inlets.length?(f.referenceSpeed==='peak'?'Einlass-Scheitelwert':'gemittelter Geschwindigkeitsrand'):'berechnetes Geschwindigkeitsmaximum',reynolds:p.flow.density*speed*length/p.flow.viscosity,reynoldsMaximum:p.flow.density*maximum*length/p.flow.viscosity};
}
