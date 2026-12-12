// Isolines use the solved P1 potential; field lines follow E=-grad(phi) cell by cell.
// Neither diagnostic changes the solution or traces through unmeshed conductors.
const key=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const cache=new WeakMap();
export function potentialLevels(min,max,spacing=0,offset=0){
  if(![min,max,spacing,offset].every(Number.isFinite)||spacing<0)throw Error('Δφ muss endlich und größer als 0 sein; 0 wählt den automatischen Abstand.');
  const span=max-min;if(span<=1e-12*Math.max(Math.abs(min),Math.abs(max),1e-100))return {levels:[],spacing:0};
  if(!spacing){const raw=span/10,power=10**Math.floor(Math.log10(raw));spacing=[1,2,5,10].map(v=>v*power).find(v=>v>=raw);}
  const first=Math.floor((min-offset)/spacing+1e-10)+1,last=Math.ceil((max-offset)/spacing-1e-10)-1,count=last-first+1;
  if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last))throw Error('Potentialversatz oder Abstand außerhalb der numerischen Auflösung.');
  if(count>120)throw Error('Mehr als 120 Äquipotentialwerte: Δφ erhöhen.');
  return {levels:Array.from({length:Math.max(0,count)},(_,i)=>offset+(first+i)*spacing),spacing};
}
export function equipotentials(result,spacing=0,offset=0){
  const {levels,spacing:actual}=potentialLevels(result.min,result.max,spacing,offset),contours=[];
  for(const level of levels){const segments=new Map(),vertices=new Map(),links=new Map();
    for(const t of result.mesh.triangles){const hits=[];for(let i=0;i<3;i++){const a=t.nodes[i],b=t.nodes[(i+1)%3],va=result.values[a],vb=result.values[b];if(!((va<=level&&vb>level)||(vb<=level&&va>level)))continue;const f=(level-va)/(vb-va),id=f<1e-10?'n'+a:f>1-1e-10?'n'+b:key(a,b),pa=result.mesh.points[a],pb=result.mesh.points[b];vertices.set(id,[pa[0]+f*(pb[0]-pa[0]),pa[1]+f*(pb[1]-pa[1])]);if(!hits.includes(id))hits.push(id);}
      if(hits.length!==2)continue;const [a,b]=hits,k=[a,b].sort().join('|');if(a===b||segments.has(k))continue;segments.set(k,[a,b]);for(const [x,y] of [[a,b],[b,a]]){if(!links.has(x))links.set(x,[]);links.get(x).push({k,to:y});}
    }
    const unused=new Set(segments.keys()),paths=[];
    function walk(start){const path=[vertices.get(start)];let n=start;while(true){const next=links.get(n).find(e=>unused.has(e.k));if(!next)break;unused.delete(next.k);n=next.to;path.push(vertices.get(n));if(n===start)break;}return path;}
    for(const [id,list] of links)if(list.length!==2&&list.some(e=>unused.has(e.k)))paths.push(walk(id));while(unused.size){const [id]=segments.get(unused.values().next().value);paths.push(walk(id));}
    contours.push({level,paths});
  }
  return {contours,potentialSpacing:actual};
}
export function fieldLines(result,spacing=0){
  if(!Number.isFinite(spacing)||spacing<0)throw Error('Feldlinienabstand muss endlich und positiv sein; 0 wählt automatisch.');
  const {mesh}=result,xs=mesh.points.map(p=>p[0]),ys=mesh.points.map(p=>p[1]),scale=Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)),h=spacing||scale/22,edges=new Map();
  mesh.triangles.forEach((t,i)=>{for(let j=0;j<3;j++){const a=t.nodes[j],b=t.nodes[(j+1)%3],k=key(a,b);if(!edges.has(k))edges.set(k,[]);edges.get(k).push(i);}});
  const starts=[],paths=[],groups=new Map();let attempts=0;
  // Order subdivided segments along each original contour edge. Sampling each
  // tiny mesh segment separately would make spacing depend on the mesh order.
  for(const b of mesh.boundaries){const adjacent=edges.get(key(...b.nodes));if(adjacent?.length!==1)continue;const group=b.region+':'+b.edge;if(!groups.has(group))groups.set(group,[]);groups.get(group).push({...b,cell:adjacent[0]});}
  for(const list of groups.values()){const first=list[0].nodes.map(n=>mesh.points[n]),direction=[first[1][0]-first[0][0],first[1][1]-first[0][1]];list.sort((a,b)=>{const x=mesh.points[a.nodes[0]],y=mesh.points[b.nodes[0]];return (x[0]-y[0])*direction[0]+(x[1]-y[1])*direction[1];});const lengths=list.map(b=>{const [a,c]=b.nodes.map(n=>mesh.points[n]);return Math.hypot(c[0]-a[0],c[1]-a[1]);}),total=lengths.reduce((a,b)=>a+b,0);let j=0,before=0;
    for(let s=h/2;s<total;s+=h){if(++attempts>10000)throw Error('Feldlinienabstand zu klein: Abstand am Startrand erhöhen.');while(j+1<list.length&&s>before+lengths[j])before+=lengths[j++];const boundary=list[j],[a,c]=boundary.nodes.map(n=>mesh.points[n]),len=lengths[j],f=(s-before)/len,p=[a[0]+f*(c[0]-a[0]),a[1]+f*(c[1]-a[1])],i=boundary.cell,t=mesh.triangles[i],center=[0,1].map(d=>t.nodes.reduce((v,n)=>v+mesh.points[n][d]/3,0)),E=result.fields[i].vector;
      if(cross([c[0]-a[0],c[1]-a[1]],E)*Math.sign(cross([c[0]-a[0],c[1]-a[1]],[center[0]-p[0],center[1]-p[1]]))>1e-7*Math.hypot(...E)*len)starts.push({p,i});if(starts.length>180)throw Error('Mehr als 180 Feldlinien: Abstand am Startrand erhöhen.');}}
  const maxE=Math.max(...result.fields.map(f=>Math.hypot(...f.vector)));
  function trace(start,direction=1){let p=start.p.slice(),i=start.i,travel=0,previousEdge=null;const path=[p.slice()],seen=new Map();
    for(let step=0;step<1500&&travel<scale*10;step++){const t=mesh.triangles[i],v=result.fields[i].vector,norm=Math.hypot(...v);if(norm<maxE*1e-10||norm===0)break;const d=v.map(x=>direction*x/norm);let best=Infinity,exit=null;
      for(let j=0;j<3;j++){const a=mesh.points[t.nodes[j]],b=mesh.points[t.nodes[(j+1)%3]],e=[b[0]-a[0],b[1]-a[1]],rel=[a[0]-p[0],a[1]-p[1]],den=cross(d,e),k=key(t.nodes[j],t.nodes[(j+1)%3]);if(Math.abs(den)<1e-14*Math.hypot(...e))continue;const distance=cross(rel,e)/den,u=cross(rel,d)/den;if(distance>=-scale*1e-12&&u>=-1e-10&&u<=1+1e-10&&distance<best&&cross(e,d)<-1e-12*Math.hypot(...e)){best=Math.max(0,distance);exit=k;}}
      if(!exit||!Number.isFinite(best))break;const next=[p[0]+d[0]*best,p[1]+d[1]*best];travel+=best;if(best>scale*1e-12)path.push(next);const other=(edges.get(exit)||[]).find(n=>n!==i);if(other===undefined)break;
      const state=i+':'+exit;if(seen.has(state)||exit===previousEdge)break;seen.set(state,true);previousEdge=exit;p=next;i=other;
      // Discontinuous P1 gradients may point back at the crossed edge. Stop rather
      // than invent a smoothed trajectory or allow cycling across material jumps.
      const vs=mesh.triangles[i].nodes.map(n=>mesh.points[n]),centroid=[0,1].map(d=>vs.reduce((s,p)=>s+p[d]/3,0)),nv=result.fields[i].vector,edge=exit.split(':').map(n=>mesh.points[Number(n)]),tangent=[edge[1][0]-edge[0][0],edge[1][1]-edge[0][1]],sign=cross(tangent,[centroid[0]-p[0],centroid[1]-p[1]]);
      if(direction*cross(tangent,nv)*sign<=0)break;
    }return path;
  }
  for(const start of starts){const path=trace(start);if(path.length>1)paths.push(path);}
  // Pure volume-charge problems need interior seeds when no boundary emits E.
  if(!starts.length&&maxE>0){const stride=Math.max(1,Math.ceil(mesh.triangles.length/40));for(let i=0;i<mesh.triangles.length;i+=stride){const p=[0,1].map(d=>mesh.triangles[i].nodes.reduce((s,n)=>s+mesh.points[n][d]/3,0)),start={p,i},a=trace(start,-1).reverse(),b=trace(start);paths.push([...a.slice(0,-1),...b]);}}
  return {paths,lineSpacing:h};
}
export function electroLines(result,{contours=false,contourSpacing=0,contourOffset=0,lines=false,lineSpacing=0}={}){
  if(result?.mode!=='electrostatic')return {contours:[],paths:[],warnings:[]};let entries=cache.get(result);if(!entries){entries=new Map();cache.set(result,entries);}const k=JSON.stringify([contours,contourSpacing,contourOffset,lines,lineSpacing]);if(entries.has(k))return entries.get(k);const out={contours:[],paths:[],warnings:[]};
  if(contours)try{Object.assign(out,equipotentials(result,contourSpacing,contourOffset));}catch(e){out.warnings.push(e.message);}
  if(lines)try{Object.assign(out,fieldLines(result,lineSpacing));}catch(e){out.warnings.push(e.message);}
  if(entries.size>8)entries.clear();entries.set(k,out);return out;
}
