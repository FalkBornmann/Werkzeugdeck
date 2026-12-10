import {meshProject,signedArea,bounds} from './geometry.js';
import {matrix,add,reduceSystem,gmres,triangle,multiply,norm} from './linalg.js';
const quadrature=[[[1/3,1/3,1/3],.225],...[[.05971587178977,.470142064105115,.470142064105115],[.470142064105115,.05971587178977,.470142064105115],[.470142064105115,.470142064105115,.05971587178977]].map(l=>[l,.132394152788506]),...[[.797426985353087,.101286507323456,.101286507323456],[.101286507323456,.797426985353087,.101286507323456],[.101286507323456,.101286507323456,.797426985353087]].map(l=>[l,.125939180544827])];
export function quadraticBasis(l,g){
  const N=l.map(v=>v*(2*v-1)),grad=l.map((v,i)=>g[i].map(a=>(4*v-1)*a));
  for(const [i,j] of [[0,1],[1,2],[2,0]]){N.push(4*l[i]*l[j]);grad.push([0,1].map(d=>4*(l[i]*g[j][d]+l[j]*g[i][d])));}return {N,grad};
}
export function solveFlow(p,progress=()=>{}){
  if(p.regions.some(r=>r.role==='material'))throw new Error('Strömung: Innenmaterialien bitte in Ausschnitte umstellen. Ausschnitte sind undurchströmte Hindernisse.');
  progress('Taylor-Hood-Strömungsnetz erzeugen');const mesh=meshProject(p),np=mesh.points.length,velocityPoints=mesh.points.map(pt=>pt.slice()),mids=new Map(),key=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
  const mid=(a,b)=>{const k=key(a,b);if(!mids.has(k)){mids.set(k,velocityPoints.length);velocityPoints.push([(mesh.points[a][0]+mesh.points[b][0])/2,(mesh.points[a][1]+mesh.points[b][1])/2]);}return mids.get(k);};
  const velocityCells=mesh.triangles.map(t=>{const [a,b,c]=t.nodes;return [a,b,c,mid(a,b),mid(b,c),mid(c,a)];}),nv=velocityPoints.length,offset=2*nv,size=offset+np;
  if(size>4500)throw new Error('Strömung: diese Netzstufe überschreitet 4.500 Freiheitsgrade. Kleinere Netzstufe oder einfachere Kontur wählen.');
  const regions=new Map(p.regions.map(r=>[r.id,r])),L=mesh.scale,mu=p.flow.viscosity,rho=p.flow.density,bcList=mesh.boundaries.map(e=>({...e,bc:regions.get(e.region).boundaries.flow[e.edge]})),outlets=bcList.filter(e=>e.bc.type==='outlet'),pressureReference=outlets[0]?.bc.value||0;
  const inletSpeed=Math.max(0,...bcList.filter(e=>e.bc.type==='inlet').map(e=>Math.hypot(e.bc.x,e.bc.y))),pressureRange=Math.max(0,...outlets.map(e=>Math.abs(e.bc.value-pressureReference))),U=Math.max(inletSpeed,pressureRange*L/mu,1e-6),P=mu*U/L,Re=rho*U*L/mu;
  const inletRe=rho*inletSpeed*L/mu,limit=p.flow.model==='stokes'?1:100;
  if(inletRe>limit)throw new Error(`Einlass-Reynolds-Zahl ${inletRe.toFixed(2)} überschreitet den Modellbereich Re ≤ ${limit}. Geschwindigkeit verringern oder ein geeignetes Strömungsmodell wählen.`);
  const fixed=new Map(),priorities=new Map(),rhs=new Float64Array(size),base=matrix(size);
  const physicalEdge=e=>{const r=regions.get(e.region),[a,b]=e.nodes.map(i=>mesh.points[i]),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy),sign=Math.sign(signedArea(r.points))*(r.role==='void'?-1:1);return {a,b,length,normal:[sign*dy/length,-sign*dx/length]};};
  const set=(dof,value,priority)=>{if((priorities.get(dof)??-1)>priority)return;if(priorities.get(dof)===priority&&Math.abs((fixed.get(dof)||0)-value)>1e-9)throw new Error('Widersprüchliche Geschwindigkeiten an einer gemeinsamen Ecke.');fixed.set(dof,value);priorities.set(dof,priority);};
  for(const e of bcList){const {bc}=e,[a,b]=e.nodes,m=mid(a,b),r=regions.get(e.region),{length,normal}=physicalEdge(e);
    if(bc.type==='outlet'){const traction=-(bc.value-pressureReference)/P;for(const [node,w] of [[a,1/6],[m,2/3],[b,1/6]])for(let d=0;d<2;d++)rhs[2*node+d]+=traction*normal[d]*length/L*w;}
    else for(const node of [a,m,b]){let profile=1;if(bc.type==='inlet'&&bc.profile==='parabolic'){const start=r.points[e.edge],end=r.points[(e.edge+1)%r.points.length],v=[end[0]-start[0],end[1]-start[1]],pt=velocityPoints[node],s=((pt[0]-start[0])*v[0]+(pt[1]-start[1])*v[1])/(v[0]**2+v[1]**2);profile=4*s*(1-s);}for(let d=0;d<2;d++)set(2*node+d,bc.type==='wall'?0:(d?bc.y:bc.x)*profile/U,bc.type==='wall'?2:1);}
  }
  // Closed cavities need a pressure gauge; open traction boundaries set the gauge.
  if(!outlets.length){let net=0,absolute=0;for(const e of bcList){const {length,normal}=physicalEdge(e),[a,b]=e.nodes,m=mid(a,b);const q=[a,m,b].reduce((s,node,i)=>s+(i===1?4:1)*((fixed.get(2*node)||0)*normal[0]+(fixed.get(2*node+1)||0)*normal[1])/6,0)*length;net+=q;absolute+=Math.abs(q);}if(Math.abs(net)>1e-9*Math.max(absolute,L))throw new Error('Geschwindigkeitsränder sind nicht massenausgeglichen. Ein Auslass oder eine geschlossene tangentiale Anregung ist erforderlich.');fixed.set(offset,0);}
  const data=mesh.triangles.map((t,ti)=>{const info=triangle(mesh,t),area=info.area/(L*L),g=info.g.map(v=>v.map(x=>x*L)),nodes=velocityCells[ti],dofs=nodes.flatMap(i=>[2*i,2*i+1]),samples=quadrature.map(([l,w])=>({...quadraticBasis(l,g),l,w:w*area}));
    for(const s of samples)for(let i=0;i<6;i++){
      for(let j=0;j<6;j++){const v=s.w*(s.grad[i][0]*s.grad[j][0]+s.grad[i][1]*s.grad[j][1]);for(let d=0;d<2;d++)add(base,dofs[2*i+d],dofs[2*j+d],v);}
      for(let j=0;j<6;j++)for(let d=0;d<2;d++)for(let k=0;k<2;k++)add(base,dofs[2*i+d],dofs[2*j+k],s.w*s.grad[i][d]*s.grad[j][k]);
      for(let k=0;k<3;k++)for(let d=0;d<2;d++){const v=-s.w*s.l[k]*s.grad[i][d],q=offset+t.nodes[k];add(base,dofs[2*i+d],q,v);add(base,q,dofs[2*i+d],v);}
    }return {area,g,nodes,dofs,samples};
  });
  const assemble=(current,withAdvection)=>{const A=base.map(row=>new Map(row));if(withAdvection)for(const e of data)for(const s of e.samples){const velocity=[0,1].map(d=>e.nodes.reduce((v,node,j)=>v+s.N[j]*current[2*node+d],0));for(let i=0;i<6;i++)for(let j=0;j<6;j++){const v=Re*s.w*s.N[i]*(velocity[0]*s.grad[j][0]+velocity[1]*s.grad[j][1]);for(let d=0;d<2;d++)add(A,e.dofs[2*i+d],e.dofs[2*j+d],v);}}return A;};
  let current=new Float64Array(size);for(const [i,v] of fixed)current[i]=v;let iterations=0,nonlinearIterations=0,relativeResidual=0,change=Infinity,converged=false;
  const nonlinear=p.flow.model==='navier-stokes';
  for(let outer=0;outer<(nonlinear?35:1);outer++){
    progress(`Strömung lösen · ${nonlinear?'Picard-Schritt '+(outer+1):'Stokes'} (${size} Freiheitsgrade)`);const A=assemble(current,nonlinear&&outer>0),reduced=reduceSystem(A,rhs,fixed),diag=new Float64Array(reduced.rows.length);
    const velocityDiag=Float64Array.from(A,(row,i)=>i<offset?Math.max(Math.abs(row.get(i)||0),1e-12):1);
    for(let i=0;i<reduced.free.length;i++){const original=reduced.free[i];diag[i]=original<offset?velocityDiag[original]:[...A[original]].reduce((s,[j,v])=>s+(j<offset&&!fixed.has(j)?v*v/velocityDiag[j]:0),0);}
    const sol=gmres(reduced.rows,reduced.rhs,diag,{initial:Float64Array.from(reduced.free,i=>current[i]),tolerance:1e-12,restart:Math.min(160,reduced.rows.length)}),next=reduced.expand(sol.x);iterations+=sol.iterations;relativeResidual=sol.relative;nonlinearIterations=outer+1;
    let delta=0,maximum=0;for(let i=0;i<offset;i++){delta=Math.max(delta,Math.abs(next[i]-current[i]));maximum=Math.max(maximum,Math.abs(next[i]));}change=delta/Math.max(maximum,1e-12);
    if(!nonlinear||(outer>0&&change<2e-7)){current=Float64Array.from(next);converged=true;break;}
    for(let i=0;i<size;i++)current[i]=outer===0?next[i]:.7*next[i]+.3*current[i];
  }
  if(!converged)throw new Error('Stationäre Strömung konvergiert nicht. Kleinere Geschwindigkeit, Stokes-Modell oder einfachere Geometrie wählen.');
  const finalA=assemble(current,nonlinear),finalSystem=reduceSystem(finalA,rhs,fixed),freeValues=Float64Array.from(finalSystem.free,i=>current[i]),ax=multiply(finalSystem.rows,freeValues),nlResidual=norm(Float64Array.from(ax,(v,i)=>v-finalSystem.rhs[i]))/(norm(finalSystem.rhs)||1);
  if(nlResidual>2e-6)throw new Error('Die stationären Impulsgleichungen sind noch nicht ausreichend erfüllt.');relativeResidual=Math.max(relativeResidual,nlResidual);
  const velocity=velocityPoints.map((_,i)=>[current[2*i]*U,current[2*i+1]*U]),values=Array.from({length:np},(_,i)=>current[offset+i]*P+pressureReference);
  let divIntegral=0,speedMax=0;const fields=data.map((e,i)=>{const basis=quadraticBasis([1/3,1/3,1/3],e.g),vector=[0,1].map(d=>e.nodes.reduce((v,node,j)=>v+basis.N[j]*velocity[node][d],0));for(const s of e.samples){const div=e.nodes.reduce((v,node,j)=>v+s.grad[j][0]*current[2*node]+s.grad[j][1]*current[2*node+1],0);divIntegral+=s.w*div*div;const vel=[0,1].map(d=>e.nodes.reduce((v,node,j)=>v+s.N[j]*velocity[node][d],0));speedMax=Math.max(speedMax,Math.hypot(...vel));}return {area:e.area*L*L,vector,flux:vector,indicator:Math.hypot(...vector),mean:mesh.triangles[i].nodes.reduce((s,n)=>s+values[n]/3,0)};});
  speedMax=Math.max(speedMax,...velocity.map(v=>Math.hypot(...v)));
  const reynolds=rho*speedMax*L/mu;if(nonlinear&&reynolds>100)throw new Error(`Re = ${reynolds.toFixed(1)} überschreitet den unterstützten Lehrbereich Re ≤ 100 (bezogen auf die größte Modellabmessung).`);if(!nonlinear&&reynolds>1)throw new Error(`Stokes-Näherung bei Re = ${reynolds.toFixed(2)} nicht freigegeben. Navier–Stokes wählen oder Geschwindigkeit verringern.`);
  const boundaryResults=bcList.map(e=>{const {length,normal}=physicalEdge(e),[a,b]=e.nodes,m=mid(a,b),flow=[a,m,b].reduce((s,node,i)=>s+(i===1?4:1)*(velocity[node][0]*normal[0]+velocity[node][1]*normal[1])/6,0)*length*p.depth;return {region:e.region,edge:e.edge,type:e.bc.type,flow};});
  const inflow=boundaryResults.reduce((s,e)=>s+Math.max(0,-e.flow),0),outflow=boundaryResults.reduce((s,e)=>s+Math.max(0,e.flow),0),balance=outflow-inflow,balanceRelative=Math.abs(balance)/Math.max(inflow,outflow,1e-30);
  if(balanceRelative>1e-5)throw new Error('Die globale Massenbilanz ist nicht ausreichend geschlossen. Netz und Ränder prüfen.');
  return {mesh,values,fields,mode:'flow',refinement:p.refinement,method:`CFD · ${nonlinear?'Navier–Stokes':'Stokes'} · P2/P1-FEM`,velocity,velocityCells,velocityPoints,nodeVelocity:velocity.slice(0,np),iterations,nonlinearIterations,relativeResidual,min:Math.min(...values),max:Math.max(...values),mean:fields.reduce((s,f)=>s+f.mean*f.area,0)/mesh.area,speedMax,reynolds,divergenceRMS:Math.sqrt(divIntegral/(mesh.area/(L*L)))*U/L,balance,balanceRelative,inflow,outflow,boundaryResults,model:p.flow.model,energy:0};
}
