import {FLOW_DOF_LIMIT,FLOW_DOF_NOTICE} from './flow.js';

const edgeKey=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;

// Diagnostic geometry only; no interpretation as an estimated field error.
// An element's size is its longest edge, its angle is its smallest angle.
// Both arrays use the mesh's unchanged triangle ordering for visualization.
export function meshDiagnostics(project,mesh){
  if(!mesh?.triangles?.length||!mesh?.points?.length)throw new Error('Zuerst ein gültiges Netz erzeugen.');
  const edges=new Set(),angle=[],size=[],groups=new Map();
  const targetAngle=project.meshing?.minAngle??20;
  let minAngle=Infinity,maxAngle=0,sumAngle=0,minSize=Infinity,maxSize=0,sumSize=0,below8=0,belowTarget=0,area=0;
  for(const t of mesh.triangles){
    let aMin=180,h=0;const xyz=t.nodes.map(n=>mesh.points[n]);
    for(let i=0;i<3;i++){
      const a=xyz[i],b=xyz[(i+1)%3],c=xyz[(i+2)%3],ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1];
      aMin=Math.min(aMin,Math.atan2(Math.abs(ux*vy-uy*vx),ux*vx+uy*vy)*180/Math.PI);
      h=Math.max(h,Math.hypot(ux,uy));edges.add(edgeKey(t.nodes[i],t.nodes[(i+1)%3]));
    }
    if(!Number.isFinite(aMin)||!Number.isFinite(h)||aMin<=0||h<=0)throw new Error('Ungültiges Dreieck in der Netzdiagnose.');
    const [a,b,c]=xyz;area+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;
    angle.push(aMin);size.push(h);minAngle=Math.min(minAngle,aMin);maxAngle=Math.max(maxAngle,aMin);sumAngle+=aMin;
    minSize=Math.min(minSize,h);maxSize=Math.max(maxSize,h);sumSize+=h;
    if(aMin<8)below8++;if(aMin<targetAngle)belowTarget++;
    const r=groups.get(t.region)||{id:t.region,elements:0,minSize:Infinity,maxSize:0,sumSize:0,minAngle:180};
    r.elements++;r.minSize=Math.min(r.minSize,h);r.maxSize=Math.max(r.maxSize,h);r.sumSize+=h;r.minAngle=Math.min(r.minAngle,aMin);groups.set(t.region,r);
  }
  const nodes=mesh.points.length,elements=mesh.triangles.length;
  // Matches the resource guard in inspectProject and the module solvers; the
  // count is before elimination of prescribed variables or equipotential nodes.
  const dofs=project.mode==='flow'?3*nodes+2*edges.size:project.mode==='mechanics'?2*(nodes+((project.mechanics?.order??1)===2?edges.size:0)):nodes;
  const limit=project.mode==='flow'?FLOW_DOF_LIMIT:project.mode==='mechanics'?30000:15000;
  const noticeLimit=project.mode==='flow'?FLOW_DOF_NOTICE:null;
  return {nodes,elements,edges:edges.size,dofs,limit,noticeLimit,overLimit:dofs>limit,large:noticeLimit!==null&&dofs>noticeLimit&&dofs<=limit,utilization:dofs/limit,
    minAngle,maxAngle,meanAngle:sumAngle/elements,below8,belowTarget,targetAngle,minSize,maxSize,meanSize:sumSize/elements,effectiveSize:Math.sqrt(area/elements),
    angle,size,regions:[...groups.values()].map(({sumSize,...r})=>({...r,meanSize:sumSize/r.elements}))};
}
