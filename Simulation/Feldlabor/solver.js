import {meshProject} from './geometry.js';
import {solveMechanics,mechanicsFieldAt} from './mechanics.js';
import {solveFlow,quadraticBasis} from './flow.js';
import {triangle} from './linalg.js';
export const EPS0=8.8541878128e-12;
function finite(v,label){if(!Number.isFinite(v))throw new Error(`${label}: endlicher Zahlenwert erforderlich.`);}
export function validatePhysics(p) {
  if(![1,2].includes(p.mechanics?.order??1))throw new Error('Mechanik: Elementordnung muss 1 oder 2 sein.');
  if(p.meshing){const m=p.meshing;if(!['quality','uniform'].includes(m.mode)||!Number.isFinite(m.size)||m.size<0||m.size>10000||!Number.isFinite(m.minAngle)||m.minAngle<5||m.minAngle>30||!Array.isArray(m.local)||m.local.length>40)throw new Error('Ungültige Netzparameter: Größe ≥ 0 m, Zielwinkel 5 bis 30°.');for(const rule of m.local)if(!Number.isFinite(rule.size)||rule.size<1e-10||rule.size>10000||!Number.isFinite(rule.distance)||rule.distance<=0||rule.distance>10000)throw new Error('Lokale Netzgröße und Übergangsweite müssen positiv sein.');}
  if(!['heat','electrostatic','mechanics','flow'].includes(p.mode))throw new Error('Unbekanntes Physikmodul.');
  finite(p.depth,'Modelltiefe');if(p.depth<1e-9||p.depth>1000)throw new Error('Modelltiefe muss zwischen 10⁻⁹ und 1000 m liegen.');
  for(const r of p.regions)for(const mode of ['heat','electrostatic']) {
    const coef=mode==='heat'?r.k:r.epsilonR;finite(coef,`${r.name}: Materialwert`);
    if(coef<(mode==='heat'?1e-12:1e-8)||coef>1e8)throw new Error(`${r.name}: Materialwert außerhalb des unterstützten Bereichs (${mode==='heat'?'10⁻¹²':'10⁻⁸'} bis 10⁸).`);
    finite(r.source?.[mode],`${r.name}: Quelle`);
    if(Math.abs(r.source[mode])>1e20)throw new Error(`${r.name}: Quelle außerhalb des unterstützten Zahlenbereichs (±10²⁰).`);
    if(!Array.isArray(r.boundaries?.[mode])||r.boundaries[mode].length!==r.points.length)throw new Error(`${r.name}: Randbedingungen fehlen.`);
    for(const b of r.boundaries[mode]) {
      if(!(mode==='heat'?['insulated','value','flux','convection']:['insulated','value','flux']).includes(b.type))throw new Error('Unbekannte Randbedingung.');
      if(b.type!=='insulated')finite(b.value,'Randwert');
      if(b.type!=='insulated'&&Math.abs(b.value)>1e15)throw new Error('Randwert außerhalb des unterstützten Zahlenbereichs (±10¹⁵).');
      if(mode==='heat'&&b.type==='value'&&b.value< -273.15)throw new Error('Temperatur liegt unter dem absoluten Nullpunkt.');
      if(b.type==='convection'){finite(b.ambient,'Umgebungstemperatur');if(b.value<1e-12||b.ambient< -273.15||b.ambient>1e15)throw new Error('Wärmeübergang benötigt h ≥ 10⁻¹² und eine gültige Umgebungstemperatur.');}
      if(r.role==='material'&&b.type!=='insulated')throw new Error('Innenmaterialien erhalten automatisch stetige Übergänge. Randbedingungen nur außen und an Ausschnitten setzen.');
    }
  }
  if(!['plane-stress','plane-strain'].includes(p.mechanics?.assumption))throw new Error('Mechanik: ebenen Spannungs- oder Dehnungszustand wählen.');
  for(const key of ['density','viscosity']){finite(p.flow?.[key],key);if(p.flow[key]<(key==='density'?1e-6:1e-9)||p.flow[key]>(key==='density'?1e5:100))throw new Error('Dichte oder Viskosität außerhalb des unterstützten Bereichs.');}
  if(!['stokes','navier-stokes'].includes(p.flow.model))throw new Error('Unbekanntes Strömungsmodell.');
  for(const r of p.regions){
    finite(r.young,'Elastizitätsmodul');finite(r.poisson,'Querkontraktionszahl');finite(r.bodyX,'Volumenkraft x');finite(r.bodyY,'Volumenkraft y');
    if(r.young<1||r.young>1e13||r.poisson<=-1||r.poisson>=.49)throw new Error('Mechanik: 1 Pa ≤ E ≤ 10¹³ Pa und −1 < ν < 0,49 erforderlich. Nahezu inkompressible Materialien sind nicht unterstützt.');
    if(Math.max(Math.abs(r.bodyX),Math.abs(r.bodyY))>1e15)throw new Error('Volumenkraft außerhalb des unterstützten Zahlenbereichs.');
    for(const mode of ['mechanics','flow']){
      if(r.boundaries[mode]?.length!==r.points.length)throw new Error('Randbedingungen passen nicht zur Kontur.');
      for(const b of r.boundaries[mode]){
        const types=mode==='mechanics'?['free','fixed','roller-x','roller-y','traction','pressure']:['wall','inlet','outlet'];if(!types.includes(b.type))throw new Error('Unbekannte Randbedingung für '+mode+'.');
        for(const key of ['x','y','value']){finite(b[key],key);if(Math.abs(b[key])>1e15)throw new Error('Randbedingung außerhalb des Zahlenbereichs.');}
        if(mode==='flow'&&!['constant','parabolic'].includes(b.profile))throw new Error('Unbekanntes Einlassprofil.');
        if(r.role==='material'&&b.type!==(mode==='mechanics'?'free':'wall'))throw new Error('Innenmaterialien erhalten automatische Übergangsbedingungen.');
      }
    }
  }
}
function element(mesh,t) {
  const [a,b,c]=t.nodes.map(i=>mesh.points[i]);
  const twice=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  return {area:twice/2,g:[[b[1]-c[1],c[0]-b[0]],[c[1]-a[1],a[0]-c[0]],[a[1]-b[1],b[0]-a[0]]].map(v=>v.map(x=>x/twice))};
}
export function solve(p, progress=()=>{}) {
  validatePhysics(p);
  if(p.mode==='mechanics')return solveMechanics(p,progress);
  if(p.mode==='flow')return solveFlow(p,progress);
  progress('Geometrie prüfen und Netz erzeugen');const mesh=meshProject(p),n=mesh.points.length;
  if(n>15000)throw new Error('Höchstens 15.000 Knoten in dieser Version.');
  const rows=Array.from({length:n},()=>new Map()),rhs=new Float64Array(n),fixed=new Map(),anchors=new Set(),regions=new Map(p.regions.map(r=>[r.id,r]));
  const factor=p.mode==='electrostatic'?EPS0:1,depth=p.depth;
  const add=(i,j,v)=>{finite(v,'Matrixeintrag');rows[i].set(j,(rows[i].get(j)||0)+v);};
  let volumeInput=0,fluxInput=0;
  for(const t of mesh.triangles) {
    const r=regions.get(t.region),coef=p.mode==='heat'?r.k:r.epsilonR,{area,g}=element(mesh,t),load=r.source[p.mode]/factor*area*depth;
    volumeInput+=load*factor;
    for(let i=0;i<3;i++){rhs[t.nodes[i]]+=load/3;for(let j=0;j<3;j++)add(t.nodes[i],t.nodes[j],coef*area*depth*(g[i][0]*g[j][0]+g[i][1]*g[j][1]));}
  }
  for(const edge of mesh.boundaries) {
    const r=regions.get(edge.region),bc=r.boundaries[p.mode][edge.edge],[a,b]=edge.nodes;
    if(bc.type==='insulated')continue;
    const length=Math.hypot(mesh.points[a][0]-mesh.points[b][0],mesh.points[a][1]-mesh.points[b][1]),w=length*depth;
    if(bc.type==='value')for(const i of [a,b]) {
      if(fixed.has(i)&&Math.abs(fixed.get(i)-bc.value)>1e-10*Math.max(1,Math.abs(bc.value),Math.abs(fixed.get(i))))throw new Error('Widersprüchliche Vorgaben an einem gemeinsamen Eckpunkt. Angrenzende feste Randwerte müssen dort übereinstimmen.');
      fixed.set(i,bc.value);anchors.add(i);
    }
    if(bc.type==='flux'){for(const i of [a,b])rhs[i]+=bc.value/factor*w/2;fluxInput+=bc.value*w;}
    if(bc.type==='convection') {
      for(const i of [a,b]){anchors.add(i);rhs[i]+=bc.value*bc.ambient*w/2;for(const j of [a,b])add(i,j,bc.value*w*(i===j?2:1)/6);}
    }
  }
  // Every connected component needs a reference; an isolated hole is not a component.
  const seen=new Set();for(let start=0;start<n;start++)if(!seen.has(start)) {
    const todo=[start];seen.add(start);let anchored=false;
    while(todo.length){const i=todo.pop();anchored ||= anchors.has(i);for(const j of rows[i].keys())if(!seen.has(j)){seen.add(j);todo.push(j);}}
    if(!anchored)throw new Error('Eine zusammenhängende Fläche hat keinen festen Randwert'+(p.mode==='heat'?' oder Wärmeübergang':'')+'. Eine eindeutige Lösung ist nicht bestimmt.');
  }
  const free=[],index=new Int32Array(n).fill(-1);for(let i=0;i<n;i++)if(!fixed.has(i)){index[i]=free.length;free.push(i);}
  const m=free.length,diag=new Float64Array(m),bvec=new Float64Array(m),sparse=[];
  for(let k=0;k<m;k++) {
    const i=free[k],entries=[];bvec[k]=rhs[i];
    for(const [j,v] of rows[i])if(fixed.has(j))bvec[k]-=v*fixed.get(j);else entries.push([index[j],v]);
    diag[k]=rows[i].get(i);if(!(diag[k]>0))throw new Error('Matrix ist nicht positiv definit. Materialwerte und Netz prüfen.');sparse.push(entries);
  }
  const mul=x=>Float64Array.from(sparse,row=>row.reduce((s,[j,v])=>s+v*x[j],0));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),x=new Float64Array(m),res=Float64Array.from(bvec),z=Float64Array.from(res,(v,i)=>v/diag[i]),dir=Float64Array.from(z);
  const normB=Math.sqrt(dot(bvec,bvec));let rz=dot(res,z),relative=normB?1:0,iteration=0;
  progress(`Gleichungssystem lösen (${n} Knoten)`);
  while(relative>1e-10&&iteration<5000) {
    const ad=mul(dir),denom=dot(dir,ad);if(!(denom>0)||!Number.isFinite(denom))throw new Error('Solver kann keine stabile Lösung bestimmen. Netz oder Materialkontrast prüfen.');
    const alpha=rz/denom;
    for(let i=0;i<m;i++){x[i]+=alpha*dir[i];res[i]-=alpha*ad[i];z[i]=res[i]/diag[i];}
    relative=Math.sqrt(dot(res,res))/normB;const next=dot(res,z),beta=next/rz;for(let i=0;i<m;i++)dir[i]=z[i]+beta*dir[i];rz=next;iteration++;
    if(iteration%100===0)progress(`Lösen: ${iteration} Iterationen, relatives Residuum ${relative.toExponential(1)}`);
  }
  if(relative>1e-10||!Number.isFinite(relative))throw new Error('Solver hat die Konvergenztoleranz nicht erreicht. Netz und Materialkontrast prüfen.');
  const values=Array.from({length:n},(_,i)=>fixed.has(i)?fixed.get(i):x[index[i]]);
  if(values.some(v=>!Number.isFinite(v)))throw new Error('Nichtendliche Ergebniswerte.');
  const residual=values.map((_,i)=>[...rows[i]].reduce((s,[j,v])=>s+v*values[j],-rhs[i]));
  const reactions=Array.from(fixed.keys()).reduce((s,i)=>s+residual[i]*factor,0);
  let convectionOut=0;for(const edge of mesh.boundaries){const bc=regions.get(edge.region).boundaries[p.mode][edge.edge];if(bc.type==='convection'){const [a,b]=edge.nodes,len=Math.hypot(mesh.points[a][0]-mesh.points[b][0],mesh.points[a][1]-mesh.points[b][1]);convectionOut+=bc.value*((values[a]+values[b])/2-bc.ambient)*len*depth;}}
  const fields=mesh.triangles.map(t=>{const {area,g}=element(mesh,t),r=regions.get(t.region),gradient=[0,1].map(d=>t.nodes.reduce((s,i,j)=>s+values[i]*g[j][d],0)),coef=p.mode==='heat'?r.k:EPS0*r.epsilonR;return {area,gradient,vector:gradient.map(v=>-v*(p.mode==='heat'?r.k:1)),flux:gradient.map(v=>-v*coef),mean:t.nodes.reduce((s,i)=>s+values[i]/3,0)};});
  const energy=fields.reduce((s,f,i)=>{const r=regions.get(mesh.triangles[i].region),coef=p.mode==='heat'?r.k:EPS0*r.epsilonR;return s+coef*(f.gradient[0]**2+f.gradient[1]**2)*f.area*depth;},0)*(p.mode==='electrostatic'?.5:1);
  const balance=reactions+volumeInput+fluxInput-convectionOut;
  const reactionMagnitude=Array.from(fixed.keys()).reduce((s,i)=>s+Math.abs(residual[i]*factor),0);
  const scale=Math.max(reactionMagnitude,Math.abs(volumeInput)+Math.abs(fluxInput)+Math.abs(convectionOut));
  return {mesh,values,fields,mode:p.mode,refinement:p.refinement,iterations:iteration,relativeResidual:relative,min:Math.min(...values),max:Math.max(...values),mean:fields.reduce((s,f)=>s+f.mean*f.area,0)/mesh.area,energy,balance,balanceRelative:scale>1e-100?Math.abs(balance)/scale:0,reactions,volumeInput,fluxInput,convectionOut,boundaryResults:p.regions.filter(r=>r.role!=='material').flatMap(r=>r.points.map((_,edge)=>({region:r.id,edge,type:r.boundaries[p.mode][edge].type,reaction:mesh.boundaries.filter(e=>e.region===r.id&&e.edge===edge).reduce((s,e)=>{const bc=r.boundaries[p.mode][edge];if(bc.type!=='value')return s;return s+e.nodes.reduce((v,i)=>v+residual[i]*factor/mesh.boundaries.filter(e=>e.nodes.includes(i)&&regions.get(e.region).boundaries[p.mode][e.edge].type==='value').length,0);},0)})))};
}
const queryCache=new WeakMap();
function candidates(mesh,point){let q=queryCache.get(mesh);if(!q){const xs=mesh.points.map(p=>p[0]),ys=mesh.points.map(p=>p[1]),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys),n=Math.max(1,Math.min(128,Math.ceil(Math.sqrt(mesh.triangles.length/2)))),cells=Array.from({length:n*n},()=>[]),index=(v,min,max)=>Math.max(0,Math.min(n-1,Math.floor((v-min)/(max-min)*n)));q={xmin,xmax,ymin,ymax,n,cells,index};mesh.triangles.forEach((t,i)=>{const pts=t.nodes.map(n=>mesh.points[n]),ax=index(Math.min(...pts.map(p=>p[0])),xmin,xmax),bx=index(Math.max(...pts.map(p=>p[0])),xmin,xmax),ay=index(Math.min(...pts.map(p=>p[1])),ymin,ymax),by=index(Math.max(...pts.map(p=>p[1])),ymin,ymax);for(let y=ay;y<=by;y++)for(let x=ax;x<=bx;x++)cells[y*n+x].push(i);});queryCache.set(mesh,q);}return q.cells[q.index(point[1],q.ymin,q.ymax)*q.n+q.index(point[0],q.xmin,q.xmax)];}
export function probe(result,point) {
  for(const i of candidates(result.mesh,point)) {
    const t=result.mesh.triangles[i],[a,b,c]=t.nodes.map(n=>result.mesh.points[n]);
    const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]),u=((b[1]-c[1])*(point[0]-c[0])+(c[0]-b[0])*(point[1]-c[1]))/den,v=((c[1]-a[1])*(point[0]-c[0])+(a[0]-c[0])*(point[1]-c[1]))/den;
    if(u>=-1e-9&&v>=-1e-9&&u+v<=1+1e-9){
      const weights=[u,v,1-u-v];let value=weights.reduce((s,w,k)=>s+w*result.values[t.nodes[k]],0),field=result.fields[i];
      if(result.mode==='mechanics'){field=mechanicsFieldAt(result,i,weights);value=field.mean;}
      if(result.mode==='flow'){const basis=quadraticBasis(weights,triangle(result.mesh,t).g),vector=[0,1].map(d=>basis.N.reduce((s,w,k)=>s+w*result.velocity[result.velocityCells[i][k]][d],0));field={...field,vector,indicator:Math.hypot(...vector)};}
      return {value,field,triangle:i};
    }
  }return null;
}
export function compareMeshes(coarse,fine) {
  const lookup=new Map(fine.mesh.points.map((p,i)=>[p.map(v=>v.toPrecision(12)).join(':'),i]));
  const differences=coarse.mesh.points.map((p,i)=>{const j=lookup.get(p.map(v=>v.toPrecision(12)).join(':'));return j===undefined?null:Math.abs(coarse.values[i]-fine.values[j]);}).filter(v=>v!==null);
  if(differences.length!==coarse.mesh.points.length){differences.length=0;for(let i=0;i<coarse.mesh.points.length;i++){const at=probe(fine,coarse.mesh.points[i]);if(!at)throw new Error('Netzvergleich: Ein Auswertepunkt liegt außerhalb des feineren Netzes.');differences.push(Math.abs(coarse.values[i]-at.value));}}
  const out={maxDifference:Math.max(...differences),relative:Math.max(...differences)/Math.max(fine.max-fine.min,1e-12),coarse:coarse.mesh.triangles.length,fine:fine.mesh.triangles.length};
  const av=coarse.displacements||coarse.nodeVelocity,bv=fine.displacements||fine.nodeVelocity;
  if(av&&bv){const factor=coarse.mode==='mechanics'?1000:1;out.vectorMaxDifference=Math.max(...coarse.mesh.points.map((p,i)=>{const j=lookup.get(p.map(v=>v.toPrecision(12)).join(':'));const v=j===undefined?probe(fine,p)?.field.vector.map(v=>v/factor):bv[j];if(!v)throw new Error('Netzvergleich: Vektor außerhalb des Netzes.');return Math.hypot(av[i][0]-v[0],av[i][1]-v[1])*factor;}));out.vectorUnit=coarse.mode==='mechanics'?'mm':'m/s';out.vectorRelative=out.vectorMaxDifference/Math.max(...bv.map(v=>Math.hypot(...v)*factor),1e-20);}
  return out;
}
