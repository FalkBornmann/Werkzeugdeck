// Constrained Delaunay refinement of an existing conforming mesh. Boundary
// segments carry their original region/edge identities through every split.
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const key=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
export function minimumAngle(nodes,points){let min=180;for(let i=0;i<3;i++){const a=points[nodes[i]],b=points[nodes[(i+1)%3]],c=points[nodes[(i+2)%3]],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-a[0],c[1]-a[1]];min=Math.min(min,Math.atan2(Math.abs(u[0]*v[1]-u[1]*v[0]),u[0]*v[0]+u[1]*v[1])*180/Math.PI);}return min;}
function circumcenter(a,b,c){const x=b[0]-a[0],y=b[1]-a[1],u=c[0]-a[0],v=c[1]-a[1],d=2*(x*v-y*u),p=x*x+y*y,q=u*u+v*v;return [a[0]+(v*p-y*q)/d,a[1]+(x*q-u*p)/d];}
function segmentDistance(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);}
export function repairQuality(points,triangles,boundaries,scale,add,flip,target=20){
  let ts=triangles,bs=boundaries,inserted=0;
  for(;inserted<4000;inserted++){
    let worst=null,min=target;for(const t of ts){const a=minimumAngle(t.nodes,points);if(a<min-1e-7){min=a;worst=t;}}
    if(!worst)break;if(ts.length>31000)break;
    const candidate=circumcenter(...worst.nodes.map(n=>points[n]));
    let split=null,score=-Infinity;
    for(const e of bs){const [a,b]=e.nodes.map(n=>points[n]),length=Math.hypot(a[0]-b[0],a[1]-b[1]),dot=(candidate[0]-a[0])*(candidate[0]-b[0])+(candidate[1]-a[1])*(candidate[1]-b[1]);if(dot< -scale*scale*1e-15&&length>score){split=e;score=length;}}
    const containing=[];
    if(!split)for(let i=0;i<ts.length;i++){const t=ts[i],v=t.nodes.map(n=>points[n]),cs=v.map((a,j)=>cross(a,v[(j+1)%3],candidate));if(cs.every(v=>v>=-scale*scale*1e-13))containing.push(i);}
    if(!split&&!containing.length){let d=Infinity;for(const e of bs){const distance=segmentDistance(candidate,...e.nodes.map(n=>points[n]));if(distance<d){d=distance;split=e;}}}
    if(split){const [a,b]=split.nodes,pt=[(points[a][0]+points[b][0])/2,(points[a][1]+points[b][1])/2],m=add(pt);if(m===a||m===b)break;const next=[];for(const t of ts){if(t.nodes.includes(a)&&t.nodes.includes(b)){const c=t.nodes.find(n=>n!==a&&n!==b);next.push({nodes:[a,m,c],region:t.region},{nodes:[m,b,c],region:t.region});}else next.push(t);}ts=next;bs=bs.flatMap(e=>key(...e.nodes)===key(a,b)?[{...e,nodes:[e.nodes[0],m]},{...e,nodes:[m,e.nodes[1]]}]:[e]);}
    else {const before=points.length,m=add(candidate);if(points.length===before)break;const chosen=new Set(containing),next=[];for(let i=0;i<ts.length;i++){const t=ts[i];if(!chosen.has(i)){next.push(t);continue;}for(let j=0;j<3;j++){const a=t.nodes[j],b=t.nodes[(j+1)%3];if(Math.abs(cross(points[a],points[b],candidate))>scale*scale*1e-15)next.push({nodes:[a,b,m],region:t.region});}}ts=next;}
    flip(ts,points);
  }
  const achieved=ts.reduce((v,t)=>Math.min(v,minimumAngle(t.nodes,points)),180);
  if(achieved<8-1e-6)throw new Error(`Netzqualität nicht ausreichend: ${achieved.toFixed(2)}° statt mindestens 8°. Konturwinkel, enge Spalte oder Netzbudget prüfen; dieses Netz wird nicht zur Berechnung freigegeben.`);
  return {triangles:ts,boundaries:bs,qualityInserted:inserted,achievedAngle:achieved};
}
