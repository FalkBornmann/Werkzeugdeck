import {flowReference} from './flow-reference.js';
import {meshProject,signedArea,bounds} from './geometry.js';
import {matrix,add,reduceSystem,gmres,triangle,multiply,norm,blockPreconditioner} from './linalg.js';
import {quadrature,quadraticBasis} from './elements.js';
export {quadraticBasis} from './elements.js';
// Coupled P2/P1 unknowns (velocity components and pressure), before elimination of boundary conditions.
export const FLOW_DOF_LIMIT=18000;
export const FLOW_DOF_NOTICE=9000;
export function solveFlow(p,progress=()=>{}){
  if(p.regions.some(r=>r.role==='material'))throw new Error('Strömung: Innenmaterialien bitte in Ausschnitte umstellen. Ausschnitte sind undurchströmte Hindernisse.');
  progress('Taylor-Hood-Strömungsnetz erzeugen');const mesh=meshProject(p),np=mesh.points.length,velocityPoints=mesh.points.map(pt=>pt.slice()),mids=new Map(),key=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
  const mid=(a,b)=>{const k=key(a,b);if(!mids.has(k)){mids.set(k,velocityPoints.length);velocityPoints.push([(mesh.points[a][0]+mesh.points[b][0])/2,(mesh.points[a][1]+mesh.points[b][1])/2]);}return mids.get(k);};
  const velocityCells=mesh.triangles.map(t=>{const [a,b,c]=t.nodes;return [a,b,c,mid(a,b),mid(b,c),mid(c,a)];}),nv=velocityPoints.length,offset=2*nv,size=offset+np;
  if(size>FLOW_DOF_LIMIT)throw new Error(`Strömung: diese Netzstufe benötigt ${size} gekoppelte Freiheitsgrade und überschreitet die Grenze von ${FLOW_DOF_LIMIT.toLocaleString('de-DE')}. Größere Elementgröße oder einfachere Kontur wählen.`);
  if(size>FLOW_DOF_NOTICE)progress(`Großes Strömungsmodell (${size} Freiheitsgrade): längere Rechenzeit und höherer Speicherbedarf möglich.`);
  const regions=new Map(p.regions.map(r=>[r.id,r])),L=mesh.scale,mu=p.flow.viscosity,rho=p.flow.density,bcList=mesh.boundaries.map(e=>({...e,bc:regions.get(e.region).boundaries.flow[e.edge]})),outlets=bcList.filter(e=>e.bc.type==='outlet'),pressureReference=outlets[0]?.bc.value||0;
  const inletSpeed=Math.max(0,...bcList.filter(e=>e.bc.type==='inlet').map(e=>Math.hypot(e.bc.x,e.bc.y))),pressureRange=Math.max(0,...outlets.map(e=>Math.abs(e.bc.value-pressureReference))),U=Math.max(inletSpeed,pressureRange*L/mu,1e-6),P=mu*U/L,Re=rho*U*L/mu;
  const referenceBefore=flowReference(p);const inletRe=referenceBefore.reynolds,limit=1;
  if(p.flow.model==='stokes'&&inletRe>limit)throw new Error(`Einlass-Reynolds-Zahl ${inletRe.toFixed(2)} überschreitet den Modellbereich Re ≤ ${limit}. Geschwindigkeit verringern oder ein geeignetes Strömungsmodell wählen.`);
  const fixed=new Map(),priorities=new Map(),rhs=new Float64Array(size),base=matrix(size),mass=matrix(size);
  const physicalEdge=e=>{const r=regions.get(e.region),[a,b]=e.nodes.map(i=>mesh.points[i]),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy),sign=Math.sign(signedArea(r.points))*(r.role==='void'?-1:1);return {a,b,length,normal:[sign*dy/length,-sign*dx/length]};};
  const set=(dof,value,priority)=>{if((priorities.get(dof)??-1)>priority)return;if(priorities.get(dof)===priority&&Math.abs((fixed.get(dof)||0)-value)>1e-9)throw new Error('Widersprüchliche Geschwindigkeiten an einer gemeinsamen Ecke.');fixed.set(dof,value);priorities.set(dof,priority);};
  for(const e of bcList){const {bc}=e,[a,b]=e.nodes,m=mid(a,b),r=regions.get(e.region),{length,normal}=physicalEdge(e);
    if(bc.type==='outlet'){const traction=-(bc.value-pressureReference)/P;for(const [node,w] of [[a,1/6],[m,2/3],[b,1/6]])for(let d=0;d<2;d++)rhs[2*node+d]+=traction*normal[d]*length/L*w;}
    else for(const node of [a,m,b]){let profile=1;if(bc.type==='inlet'&&bc.profile==='parabolic'){const start=r.points[e.edge],end=r.points[(e.edge+1)%r.points.length],v=[end[0]-start[0],end[1]-start[1]],pt=velocityPoints[node],s=((pt[0]-start[0])*v[0]+(pt[1]-start[1])*v[1])/(v[0]**2+v[1]**2);profile=4*s*(1-s);}for(let d=0;d<2;d++)set(2*node+d,bc.type==='wall'?0:(d?bc.y:bc.x)*profile/U,bc.type==='wall'?2:1);}
  }
  // Closed cavities need a pressure gauge; open traction boundaries set the gauge.
  if(!outlets.length){let net=0,absolute=0;for(const e of bcList){const {length,normal}=physicalEdge(e),[a,b]=e.nodes,m=mid(a,b);const q=[a,m,b].reduce((s,node,i)=>s+(i===1?4:1)*((fixed.get(2*node)||0)*normal[0]+(fixed.get(2*node+1)||0)*normal[1])/6,0)*length;net+=q;absolute+=Math.abs(q);}if(Math.abs(net)>1e-9*Math.max(absolute,L))throw new Error('Geschwindigkeitsränder sind nicht massenausgeglichen. Ein Auslass oder eine geschlossene tangentiale Anregung ist erforderlich.');fixed.set(offset,0);}
  const data=mesh.triangles.map((t,ti)=>{const info=triangle(mesh,t),area=info.area/(L*L),g=info.g.map(v=>v.map(x=>x*L)),nodes=velocityCells[ti],dofs=nodes.flatMap(i=>[2*i,2*i+1]),samples=quadrature.map(([l,w])=>({...quadraticBasis(l,g),lap:[...g.map(v=>4*(v[0]**2+v[1]**2)),...[[0,1],[1,2],[2,0]].map(([i,j])=>8*(g[i][0]*g[j][0]+g[i][1]*g[j][1]))],l,w:w*area}));
    for(const s of samples)for(let i=0;i<6;i++){
      for(let j=0;j<6;j++){const v=s.w*(s.grad[i][0]*s.grad[j][0]+s.grad[i][1]*s.grad[j][1]);for(let d=0;d<2;d++){add(base,dofs[2*i+d],dofs[2*j+d],v);add(mass,dofs[2*i+d],dofs[2*j+d],s.w*s.N[i]*s.N[j]);}}
      for(let j=0;j<6;j++)for(let d=0;d<2;d++)for(let k=0;k<2;k++)add(base,dofs[2*i+d],dofs[2*j+k],s.w*s.grad[i][d]*s.grad[j][k]);
      for(let k=0;k<3;k++)for(let d=0;d<2;d++){const v=-s.w*s.l[k]*s.grad[i][d],q=offset+t.nodes[k];add(base,dofs[2*i+d],q,v);add(base,q,dofs[2*i+d],v);}
    }return {area,g,nodes,dofs,samples,pressureNodes:t.nodes};
  });

  const nonlinear=p.flow.model==='navier-stokes',transient=p.flow.analysis==='transient',timeScale=rho*L*L/mu;
  const build=(current,strength,alpha=0,history=null,newton=false)=>{
    const A=base.map(row=>new Map(row)),b=Float64Array.from(rhs);
    if(alpha)for(let i=0;i<offset;i++)for(const [j,v] of mass[i]){add(A,i,j,alpha*v);b[i]+=v*history[j];}
    if(strength)for(const e of data)for(const s of e.samples){
      const velocity=[0,1].map(d=>e.nodes.reduce((v,node,j)=>v+s.N[j]*current[2*node+d],0)),advection=s.grad.map(g=>strength*Re*(velocity[0]*g[0]+velocity[1]*g[1])),h=Math.sqrt(4*e.area/Math.PI),speed=Math.hypot(...velocity),tau=1/Math.sqrt((2*alpha)**2+(2*strength*Re*speed/h)**2+(4/(h*h))**2);
      for(let i=0;i<6;i++)for(let d=0;d<2;d++){
        const test=tau*advection[i],row=e.dofs[2*i+d];if(newton){const gradient=[0,1].map(k=>e.nodes.reduce((v,node,j)=>v+s.grad[j][k]*current[2*node+d],0)),convection=e.nodes.reduce((v,node,j)=>v+advection[j]*current[2*node+d],0);b[row]+=s.w*(s.N[i]+test)*convection;for(let j=0;j<6;j++)for(let k=0;k<2;k++)add(A,row,e.dofs[2*j+k],s.w*(s.N[i]+test)*strength*Re*s.N[j]*gradient[k]);}
        for(let j=0;j<6;j++)add(A,row,e.dofs[2*j+d],s.w*(s.N[i]*advection[j]+test*(alpha*s.N[j]+advection[j]-s.lap[j])));
        for(let k=0;k<3;k++)add(A,row,offset+e.pressureNodes[k],s.w*test*e.g[k][d]);
        if(history)b[row]+=s.w*test*e.nodes.reduce((v,node,j)=>v+s.N[j]*history[2*node+d],0);
      }
    }
    return {A,b};
  };
  let iterations=0,nonlinearIterations=0,relativeResidual=0;
  const iterate=(start,strength,fixedNow=fixed,alpha=0,history=null)=>{
    let current=Float64Array.from(start),lastChange=Infinity;for(const [i,v] of fixedNow)current[i]=v;
    for(let outer=0;outer<(strength?80:1);outer++){
      if(outer%5===0)progress('Strömungsiteration '+(outer+1)+' – '+(transient?'Zeitschritt':'stationäre Fortsetzung'));
      const {A,b}=build(current,strength,alpha,history,outer>1),reduced=reduceSystem(A,b,fixedNow),diag=Float64Array.from(reduced.rows,(row,i)=>Math.max(Math.abs(row.find(([j])=>j===i)?.[1]||0),1e-12)),split=reduced.free.filter(i=>i<offset).length,preconditioner=blockPreconditioner(reduced.rows,split),sol=gmres(reduced.rows,reduced.rhs,diag,{initial:Float64Array.from(reduced.free,i=>current[i]),tolerance:1e-12,restart:Math.min(90,reduced.rows.length),maxIterations:2400,preconditioner}),next=reduced.expand(sol.x);
      iterations+=sol.iterations;nonlinearIterations++;let delta=0,maximum=0;for(let i=0;i<offset;i++){delta=Math.max(delta,Math.abs(next[i]-current[i]));maximum=Math.max(maximum,Math.abs(next[i]));}const change=delta/Math.max(maximum,1e-12);
      if(!strength||change<1e-7){current=Float64Array.from(next);const final=build(current,strength,alpha,history),reducedFinal=reduceSystem(final.A,final.b,fixedNow),ax=multiply(reducedFinal.rows,Float64Array.from(reducedFinal.free,i=>current[i])),res=norm(Float64Array.from(ax,(v,i)=>v-reducedFinal.rhs[i]))/(norm(reducedFinal.rhs)||1);if(res<2e-6){relativeResidual=res;return current;}}
      const relaxation=change>lastChange*1.1?.4:outer>1?1:.8;for(let i=0;i<size;i++)current[i]=outer===0?next[i]:relaxation*next[i]+(1-relaxation)*current[i];for(const [i,v] of fixedNow)current[i]=v;lastChange=change;
    }
    throw new Error('Stationärer oder zeitlicher Teilschritt konvergiert nicht. Netz, Randabstand und Zeitschritt prüfen; für Wirbelablösung die zeitabhängige Analyse verwenden.');
  };
  const snapshot=(current,time=0)=>{
    const velocity=velocityPoints.map((_,i)=>[current[2*i]*U,current[2*i+1]*U]),values=Array.from({length:np},(_,i)=>current[offset+i]*P+pressureReference);
    let divIntegral=0,speedMax=0;const fields=data.map((e,i)=>{const basis=quadraticBasis([1/3,1/3,1/3],e.g),vector=[0,1].map(d=>e.nodes.reduce((v,node,j)=>v+basis.N[j]*velocity[node][d],0));for(const s of e.samples){const div=e.nodes.reduce((v,node,j)=>v+s.grad[j][0]*current[2*node]+s.grad[j][1]*current[2*node+1],0);divIntegral+=s.w*div*div;const vel=[0,1].map(d=>e.nodes.reduce((v,node,j)=>v+s.N[j]*velocity[node][d],0));speedMax=Math.max(speedMax,Math.hypot(...vel));}const vorticity=e.nodes.reduce((v,node,j)=>v+basis.grad[j][0]*velocity[node][1]/L-basis.grad[j][1]*velocity[node][0]/L,0);return {area:e.area*L*L,vorticity,vector,flux:vector,indicator:Math.hypot(...vector),mean:mesh.triangles[i].nodes.reduce((s,n)=>s+values[n]/3,0)};});
    speedMax=Math.max(speedMax,...velocity.map(v=>Math.hypot(...v)));const reference=flowReference(p,speedMax),reynolds=reference.reynolds;
    if(!nonlinear&&reference.reynoldsMaximum>1)throw new Error('Stokes-Näherung außerhalb des Kriechströmungsbereichs. Navier–Stokes auswählen.');
    const boundaryResults=bcList.map(e=>{const {length,normal}=physicalEdge(e),[a,b]=e.nodes,m=mid(a,b),flow=[a,m,b].reduce((s,node,i)=>s+(i===1?4:1)*(velocity[node][0]*normal[0]+velocity[node][1]*normal[1])/6,0)*length*p.depth;return {region:e.region,edge:e.edge,type:e.bc.type,flow};});
    const inflow=boundaryResults.reduce((s,e)=>s+Math.max(0,-e.flow),0),outflow=boundaryResults.reduce((s,e)=>s+Math.max(0,e.flow),0),balance=outflow-inflow,balanceRelative=Math.abs(balance)/Math.max(inflow,outflow,1e-30);
    const driven=bcList.some(e=>e.bc.type==='inlet'&&Math.hypot(e.bc.x,e.bc.y)>0)||pressureRange>0;if(driven&&inflow>1e-20&&balanceRelative>1e-4)throw new Error('Globale Massenbilanz nicht ausreichend geschlossen. Netz und Ränder prüfen.');
    return {time,values,fields,velocity,nodeVelocity:velocity.slice(0,np),iterations,nonlinearIterations,relativeResidual,min:Math.min(...values),max:Math.max(...values),mean:fields.reduce((s,f)=>s+f.mean*f.area,0)/mesh.area,speedMax,reynolds,reference,divergenceRMS:Math.sqrt(divIntegral/(mesh.area/(L*L)))*U/L,balance,balanceRelative,inflow,outflow,boundaryResults};
  };
  let current=new Float64Array(size),frames=[],steps=0,rejectedSteps=0;
  if(!transient){for(const [i,v] of fixed)current[i]=v;const stages=nonlinear?(inletRe>50?[0,.2,.5,1]:[0,1]):[0];for(const strength of stages){progress('Strömung lösen – '+(strength?'Navier–Stokes, Fortsetzung '+Math.round(strength*100)+' %':'Stokes-Start')+' ('+size+' Freiheitsgrade)');current=iterate(current,strength);}}
  else {
    if(p.flow.initial==='developed'){const initial=solveFlow({...p,flow:{...p.flow,analysis:'stationary'}},progress);for(let i=0;i<nv;i++)for(let d=0;d<2;d++)current[2*i+d]=initial.velocity[i][d]/U;for(let i=0;i<np;i++)current[offset+i]=(initial.values[i]-pressureReference)/P;}
    else for(const [i,v] of fixed)current[i]=i<offset?0:v;
    frames.push(snapshot(current,0));let previous=null,previousDt=0,time=0,nextOutput=p.flow.duration/60,dt=p.flow.timeStep;const hmin=Math.min(...data.map(e=>Math.sqrt(4*e.area/Math.PI)))*L;
    while(time<p.flow.duration-1e-12*Math.max(1,p.flow.duration)){
      if(++steps>4000)throw new Error('Zeitberechnung überschreitet 4.000 Schritte. Dauer verkürzen oder Netz-/Zeitauflösung anpassen.');
      if(p.flow.adaptive!==false){let transport=Infinity;for(const e of data){const local=Math.max(...e.nodes.map(n=>Math.hypot(current[2*n],current[2*n+1])*U),1e-12),h=Math.sqrt(4*e.area/Math.PI)*L;transport=Math.min(transport,2*h/local);}dt=Math.min(p.flow.timeStep,dt*1.2,transport);}
      dt=Math.min(dt,p.flow.duration-time);const bdf2=previous&&Math.abs(dt-previousDt)<dt*1e-8,alpha=timeScale/dt*(bdf2?1.5:1),history=new Float64Array(size);for(let i=0;i<offset;i++)history[i]=timeScale/dt*(bdf2?2*current[i]-.5*previous[i]:current[i]);
      const ramp=p.flow.ramp?Math.min(1,(time+dt)/p.flow.ramp):1,fixedNow=new Map([...fixed].map(([i,v])=>[i,i<offset?v*ramp:v]));
      try{const next=iterate(current,nonlinear?1:0,fixedNow,alpha,history);previous=current;current=next;previousDt=dt;time+=dt;}catch(error){if(p.flow.adaptive!==false&&dt>p.flow.timeStep/128){dt/=2;rejectedSteps++;steps--;continue;}throw error;}
      progress('Zeit '+time.toPrecision(4)+' / '+p.flow.duration+' s – Schritt '+steps+', Δt '+dt.toPrecision(3)+' s');
      if(time>=nextOutput-1e-12||time>=p.flow.duration-1e-12){frames.push(snapshot(current,time));nextOutput+=p.flow.duration/60;}
    }
  }
  const last=snapshot(current,transient?p.flow.duration:0);
  return {...last,mesh,frames,steps,rejectedSteps,mode:'flow',refinement:p.refinement,method:'CFD · '+(nonlinear?'Navier–Stokes':'Stokes')+' · P2/P1-FEM'+(transient?' · zeitabhängig, BE/BDF2':' · stationär'),velocityCells,velocityPoints,model:p.flow.model,analysis:transient?'transient':'stationary',energy:0};
}
