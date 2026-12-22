// Contour-constrained, advancing-front/off-centre Delaunay refinement.
// Interior vertices are inserted in physical coordinates, without a background grid.
// The initial polygon triangulation and all material/boundary identities survive.
const key=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function inCircle(a,b,c,p){
  const x=a[0]-p[0],y=a[1]-p[1],u=b[0]-p[0],v=b[1]-p[1],s=c[0]-p[0],t=c[1]-p[1];
  const A=(x*x+y*y)*(u*t-v*s),B=(u*u+v*v)*(x*t-y*s),C=(s*s+t*t)*(x*v-y*u);
  return A-B+C>1e-13*(Math.abs(A)+Math.abs(B)+Math.abs(C));
}
function minAngle(ns,points){let m=180;for(let i=0;i<3;i++){const a=points[ns[i]],b=points[ns[(i+1)%3]],c=points[ns[(i+2)%3]];m=Math.min(m,Math.atan2(Math.abs(cross(a,b,c)),(b[0]-a[0])*(c[0]-a[0])+(b[1]-a[1])*(c[1]-a[1]))*180/Math.PI);}return m;}
class Heap {
  data=[];
  push(item){let i=this.data.length;this.data.push(item);while(i){const j=(i-1)>>1;if(this.data[j].score>=item.score)break;this.data[i]=this.data[j];i=j;}this.data[i]=item;}
  pop(){const top=this.data[0],last=this.data.pop();if(this.data.length){let i=0;while(i*2+1<this.data.length){let j=i*2+1;if(j+1<this.data.length&&this.data[j+1].score>this.data[j].score)j++;if(this.data[j].score<=last.score)break;this.data[i]=this.data[j];i=j;}this.data[i]=last;}return top;}
}
export function freeRefine(points,triangles,boundaries,scale,add,sizing,minTarget=20,maxTriangles=32000,variableSize=false){
  const cells=new Map(),edges=new Map(),constraints=new Map(),heap=new Heap();let serial=0,inserted=0,flips=0;
  for(const b of boundaries){const k=key(...b.nodes);if(!constraints.has(k))constraints.set(k,[]);constraints.get(k).push(b);}
  const oriented=ns=>cross(...ns.map(n=>points[n]))>0?ns:[ns[0],ns[2],ns[1]];
  const edgePairs=t=>t.nodes.map((a,i)=>[a,t.nodes[(i+1)%3]]);
  function priority(t){const vs=t.nodes.map(n=>points[n]),center=[0,1].map(d=>vs.reduce((s,p)=>s+p[d]/3,0)),lens=vs.map((a,i)=>length(a,vs[(i+1)%3])),ratio=Math.max(...lens.map((l,i)=>l/(1.0*sizing([(vs[i][0]+vs[(i+1)%3][0])/2,(vs[i][1]+vs[(i+1)%3][1])/2]))));
    let angle=180;for(let i=0;i<3;i++){const a=vs[i],b=vs[(i+1)%3],c=vs[(i+2)%3];if(constraints.has(key(t.nodes[i],t.nodes[(i+1)%3]))&&constraints.has(key(t.nodes[i],t.nodes[(i+2)%3])))continue;angle=Math.min(angle,Math.atan2(Math.abs(cross(a,b,c)),(b[0]-a[0])*(c[0]-a[0])+(b[1]-a[1])*(c[1]-a[1]))*180/Math.PI);}const quality=minTarget/Math.max(angle,1e-6);return Math.max(ratio,quality);}
  function put(ns,region){ns=oriented(ns);if(cross(...ns.map(n=>points[n]))<=scale*scale*1e-20)throw Error('Freie Vernetzung: entartetes Dreieck. Kontur oder Zielgröße prüfen.');const t={nodes:ns,region,id:serial++};cells.set(t.id,t);for(const [a,b] of edgePairs(t)){const k=key(a,b);if(!edges.has(k))edges.set(k,new Set());edges.get(k).add(t.id);}heap.push({id:t.id,score:priority(t)});return t;}
  function remove(t){cells.delete(t.id);for(const [a,b] of edgePairs(t)){const k=key(a,b),set=edges.get(k);set.delete(t.id);if(!set.size)edges.delete(k);}}
  function legalize(stack){let work=0;while(stack.length){if(++work>500000)throw Error('Freie Vernetzung: Diagonalwechsel erreichen die Arbeitsgrenze.');const k=stack.pop(),set=edges.get(k);if(constraints.has(k)||set?.size!==2)continue;const [t,u]=[...set].map(id=>cells.get(id));if(t.region!==u.region)continue;const [a,b]=k.split(':').map(Number),c=t.nodes.find(n=>n!==a&&n!==b),d=u.nodes.find(n=>n!==a&&n!==b);
      if(cross(points[c],points[d],points[a])*cross(points[c],points[d],points[b])>=0)continue;
      const ns=oriented([a,b,c]);if(!inCircle(...ns.map(n=>points[n]),points[d]))continue;
      remove(t);remove(u);const one=put([c,d,a],t.region),two=put([d,c,b],t.region);flips++;for(const v of [one,two])for(const [x,y] of edgePairs(v))if(key(x,y)!==key(c,d))stack.push(key(x,y));
    }}
  for(const t of triangles)put(t.nodes,t.region);
  function split(k){const refs=constraints.get(k),[a,b]=k.split(':').map(Number),m=add([(points[a][0]+points[b][0])/2,(points[a][1]+points[b][1])/2]);if(m===a||m===b)throw Error('Freie Vernetzung: Punktabstand unterhalb der geometrischen Auflösung.');const adjacent=[...(edges.get(k)||[])].map(id=>cells.get(id));constraints.delete(k);for(const ref of refs){for(const ns of [[ref.nodes[0],m],[m,ref.nodes[1]]]){const nk=key(...ns);if(!constraints.has(nk))constraints.set(nk,[]);constraints.get(nk).push({...ref,nodes:ns});}}
    const stack=[];for(const t of adjacent){const c=t.nodes.find(n=>n!==a&&n!==b);remove(t);for(const ns of [[a,m,c],[m,b,c]]){const u=put(ns,t.region);for(const pair of edgePairs(u))stack.push(key(...pair));}}inserted++;legalize(stack);return m;}
  // Boundary spacing is prescribed by geometry and the continuous size field.
  const pending=[...constraints.keys()];while(pending.length){const k=pending.pop();if(!constraints.has(k))continue;const [a,b]=k.split(':').map(Number),mid=[0,1].map(d=>(points[a][d]+points[b][d])/2);
    if(length(points[a],points[b])>1.0*Math.min(sizing(points[a]),sizing(points[b]),sizing(mid))){budget();const m=split(k);pending.push(key(a,m),key(m,b));}}
  legalize([...edges.keys()]);
  function budget(){if(cells.size>=Math.min(31990,maxTriangles-2)||points.length>=(variableSize||maxTriangles!==32000?14990:18000))throw Error('Freie Vernetzung überschreitet das Netzbudget. Größere Elementgröße oder kleinere lokale Verfeinerung wählen.');}
  function locate(p,start,region){let t=start;const seen=new Set();for(let i=0;t&&i<cells.size;i++){if(seen.has(t.id))return null;seen.add(t.id);let exit=null;for(const [a,b] of edgePairs(t))if(cross(points[a],points[b],p)<-scale*scale*1e-14){exit=key(a,b);break;}if(!exit)return t;if(constraints.has(exit))return null;t=[...(edges.get(exit)||[])].map(id=>cells.get(id)).find(u=>u.id!==t.id&&u.region===region);}return null;}
  function candidate(t){const ns=t.nodes,vs=ns.map(n=>points[n]),lens=vs.map((a,i)=>length(a,vs[(i+1)%3])),i=lens.indexOf(Math.min(...lens)),a=vs[i],b=vs[(i+1)%3],c=vs[(i+2)%3],dx=b[0]-a[0],dy=b[1]-a[1],ux=c[0]-a[0],uy=c[1]-a[1],det=2*(dx*uy-dy*ux),aa=dx*dx+dy*dy,bb=ux*ux+uy*uy,cc=[a[0]+(uy*aa-dy*bb)/det,a[1]+(dx*bb-ux*aa)/det],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],normal=[-dy/lens[i],dx/lens[i]],distance=(cc[0]-mid[0])*normal[0]+(cc[1]-mid[1])*normal[1],height=Math.sqrt(3)/2*lens[i];
    // The old fixed equilateral off-center propagates small boundary edges
    // much farther into coarse zones than requested by the size field. For
    // variable sizing, use the circumcenter instead; boundary encroachment
    // checks and constrained Delaunay insertion below remain unchanged.
    return variableSize?cc:distance>height?[mid[0]+height*normal[0],mid[1]+height*normal[1]]:cc;}
  while(heap.data.length){const entry=heap.pop(),t=cells.get(entry.id);if(!t||entry.score<=1+1e-8)continue;budget();let p=candidate(t),encroached=null,encroach=0;
    for(const [k,refs] of constraints){const [a,b]=refs[0].nodes.map(n=>points[n]),dot=(p[0]-a[0])*(p[0]-b[0])+(p[1]-a[1])*(p[1]-b[1]);if(dot<-scale*scale*1e-16&&-dot>encroach){encroached=k;encroach=-dot;}}
    if(encroached){split(encroached);continue;}
    let containing=locate(p,t,t.region);
    if(!containing){p=[0,1].map(d=>t.nodes.reduce((s,n)=>s+points[n][d]/3,0));containing=t;}
    const n=add(p);if(containing.nodes.includes(n))throw Error('Freie Vernetzung stagniert an einer kleinen Konturstruktur. Zielgröße oder Kontur prüfen.');
    // Bowyer-Watson cavity; a contour or material edge is never crossed.
    const cavity=new Set(),queue=[containing];while(queue.length){const u=queue.pop();if(cavity.has(u.id))continue;if(u!==containing&&!inCircle(...u.nodes.map(i=>points[i]),p))continue;cavity.add(u.id);for(const pair of edgePairs(u)){const k=key(...pair);if(constraints.has(k))continue;for(const id of edges.get(k)||[])if(!cavity.has(id)&&cells.get(id).region===t.region)queue.push(cells.get(id));}}
    const border=[];for(const id of cavity){const u=cells.get(id);for(const pair of edgePairs(u)){const k=key(...pair);if(constraints.has(k)||![...(edges.get(k)||[])].some(other=>other!==id&&cavity.has(other)))border.push(pair);}}
    for(const id of cavity)remove(cells.get(id));const stack=[];for(const [a,b] of border){if(Math.abs(cross(points[a],points[b],p))<=scale*scale*1e-20)continue;const u=put([a,b,n],t.region);for(const pair of edgePairs(u))stack.push(key(...pair));}inserted++;legalize(stack);
    // Bound the lazy heap without changing which active cells need refinement.
    if(heap.data.length>cells.size*12+10000){heap.data=[];for(const u of cells.values())heap.push({id:u.id,score:priority(u)});}
  }
  // Quality-monotone relaxation of interior nodes; preserve all contours.
  const fixed=new Set([...constraints.values()].flat(1).flatMap(b=>b.nodes));let moved=0;
  for(let pass=0;pass<5;pass++){const adjacent=new Map(),neighbours=new Map();for(const t of cells.values())for(const n of t.nodes){if(!adjacent.has(n)){adjacent.set(n,[]);neighbours.set(n,new Set());}adjacent.get(n).push(t);for(const m of t.nodes)if(m!==n)neighbours.get(n).add(m);}
    for(const [n,list] of adjacent){if(fixed.has(n))continue;const old=points[n],nb=[...neighbours.get(n)],p=[0,1].map(d=>old[d]*.5+nb.reduce((s,m)=>s+points[m][d],0)/nb.length*.5),before=Math.min(...list.map(t=>minAngle(t.nodes,points)));points[n]=p;if(list.some(t=>cross(...t.nodes.map(i=>points[i]))<=scale*scale*1e-20)||Math.min(...list.map(t=>minAngle(t.nodes,points)))<before-1e-8)points[n]=old;else moved++;}
  }
  legalize([...edges.keys()]);const out=[...cells.values()].map(({nodes,region})=>({nodes,region})),achieved=Math.min(...out.map(t=>minAngle(t.nodes,points)));
  if(achieved<8-1e-6)throw Error(`Netzqualität nicht ausreichend: ${achieved.toFixed(2)}° statt mindestens 8°. Konturwinkel, enge Spalte oder Netzbudget prüfen.`);
  if(out.length>maxTriangles)throw Error('Freie Vernetzung überschreitet das Netzbudget.');
  return {triangles:out,boundaries:[...constraints.values()].flat(),qualityInserted:inserted,qualityPasses:1,smoothedNodes:moved,achievedAngle:achieved,delaunayFlips:flips,meshMethod:'Freie konturtreue Delaunay-Vernetzung'};
}
