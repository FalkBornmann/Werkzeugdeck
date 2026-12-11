import {meshProject,signedArea} from './geometry.js';
import {matrix,add,reduceSystem,pcg,triangle} from './linalg.js';
import {quadraticMesh,quadraticBasis,quadrature} from './elements.js';
export function constitutive(E,nu,assumption){
  if(assumption==='plane-strain'){const s=E/((1+nu)*(1-2*nu));return [[s*(1-nu),s*nu,0],[s*nu,s*(1-nu),0],[0,0,s*(1-2*nu)/2]];}
  const s=E/(1-nu*nu);return [[s,s*nu,0],[s*nu,s,0],[0,0,s*(1-nu)/2]];
}
export function rank3(vectors){
  const A=Array.from({length:3},()=>[0,0,0]);for(const v of vectors)for(let i=0;i<3;i++)for(let j=0;j<3;j++)A[i][j]+=v[i]*v[j];
  let rank=0;const max=Math.max(...A.flat().map(Math.abs));if(max===0)return 0;
  for(let j=0;j<3;j++){let pivot=rank;for(let i=rank+1;i<3;i++)if(Math.abs(A[i][j])>Math.abs(A[pivot]?.[j]||0))pivot=i;if(Math.abs(A[pivot]?.[j]||0)<=max*1e-10)continue;[A[rank],A[pivot]]=[A[pivot],A[rank]];for(let i=rank+1;i<3;i++){const f=A[i][j]/A[rank][j];for(let k=j;k<3;k++)A[i][k]-=f*A[rank][k];}rank++;}return rank;
}
function Bmatrix(grad){const B=[[],[],[]];for(const [x,y] of grad){B[0].push(x,0);B[1].push(0,y);B[2].push(y,x);}return B;}
function fieldAt(data,displacements,cells,l,order,assumption){
  const {g,D,nu,area}=data,basis=order===2?quadraticBasis(l,g):{N:l,grad:g},B=Bmatrix(basis.grad),u=cells.flatMap(n=>displacements[n]),strain=B.map(row=>row.reduce((s,v,k)=>s+v*u[k],0)),stress=D.map(row=>row.reduce((s,v,k)=>s+v*strain[k],0)),zz=assumption==='plane-strain'?nu*(stress[0]+stress[1]):0,vonMises=Math.sqrt(((stress[0]-stress[1])**2+(stress[1]-zz)**2+(zz-stress[0])**2)/2+3*stress[2]**2),vector=[0,1].map(d=>basis.N.reduce((s,w,k)=>s+w*displacements[cells[k]][d]*1000,0));
  return {area,strain,stress:[...stress,zz],vonMises,indicator:vonMises/1e6,vector,mean:Math.hypot(...vector),flux:[0,0]};
}
export function mechanicsFieldAt(r,i,l){return fieldAt(r.elementData[i],r.displacements,r.displacementCells[i],l,r.order,r.assumption);}
export function solveMechanics(p,progress=()=>{}){
  progress('Mechanisches Netz erzeugen');const mesh=meshProject(p),order=p.mechanics.order??1,q=order===2?quadraticMesh(mesh):{points:mesh.points,cells:mesh.triangles.map(t=>t.nodes)},points=q.points,cells=q.cells,n=points.length,N=2*n;if(N>30000)throw new Error('Mechanik: höchstens 30.000 Verschiebungsfreiheitsgrade. Elementgröße erhöhen.');
  const A=matrix(N),b=new Float64Array(N),fixed=new Map(),regions=new Map(p.regions.map(r=>[r.id,r])),Ds=new Map(p.regions.map(r=>[r.id,constitutive(r.young,r.poisson,p.mechanics.assumption)]));
  const elementData=mesh.triangles.map((t,ti)=>{const {area,g}=triangle(mesh,t),D=Ds.get(t.region),r=regions.get(t.region),dofs=cells[ti].flatMap(i=>[2*i,2*i+1]);
    for(const [l,w] of quadrature){const basis=order===2?quadraticBasis(l,g):{N:l,grad:g},B=Bmatrix(basis.grad);for(let i=0;i<dofs.length;i++){b[dofs[i]]+=(i%2?r.bodyY:r.bodyX)*basis.N[Math.floor(i/2)]*area*p.depth*w;for(let j=0;j<dofs.length;j++){let v=0;for(let s=0;s<3;s++)for(let k=0;k<3;k++)v+=B[s][i]*D[s][k]*B[k][j];add(A,dofs[i],dofs[j],v*area*p.depth*w);}}}
    return {area,g,D,nu:r.poisson};
  });
  function set(i,v){if(fixed.has(i)&&Math.abs(fixed.get(i)-v)>1e-12)throw new Error('Widersprüchliche Verschiebungen an einer gemeinsamen Ecke.');fixed.set(i,v);}
  for(const e of mesh.boundaries){const r=regions.get(e.region),bc=r.boundaries.mechanics[e.edge],[a,c]=e.nodes;if(bc.type==='free')continue;const nodes=order===2?[a,q.mid(a,c),c]:[a,c],weights=order===2?[1/6,2/3,1/6]:[.5,.5];
    for(const node of nodes){if(['fixed','roller-x'].includes(bc.type))set(2*node,bc.x);if(['fixed','roller-y'].includes(bc.type))set(2*node+1,bc.y);}
    if(['traction','pressure'].includes(bc.type)){const pa=points[a],pc=points[c],dx=pc[0]-pa[0],dy=pc[1]-pa[1],len=Math.hypot(dx,dy),sign=Math.sign(signedArea(r.points))*(r.role==='void'?-1:1),load=bc.type==='traction'?[bc.x,bc.y]:[-bc.value*sign*dy/len,bc.value*sign*dx/len];for(let j=0;j<nodes.length;j++)for(let d=0;d<2;d++)b[2*nodes[j]+d]+=load[d]*len*p.depth*weights[j];}
  }
  const center=points.reduce((s,pt)=>[s[0]+pt[0]/n,s[1]+pt[1]/n],[0,0]),constraints=Array.from(fixed.keys(),i=>{const pt=points[Math.floor(i/2)];return i%2?[0,1,(pt[0]-center[0])/mesh.scale]:[1,0,-(pt[1]-center[1])/mesh.scale];});
  if(rank3(constraints)<3)throw new Error('Lagerung verhindert nicht alle drei Starrkörperbewegungen. Verschiebung in x/y und Drehung müssen bestimmt sein.');
  progress(`Elastizität lösen (${N} Freiheitsgrade, P${order})`);const reduced=reduceSystem(A,b,fixed),sol=pcg(reduced.rows,reduced.rhs),u=reduced.expand(sol.x),displacements=points.map((_,i)=>[u[2*i],u[2*i+1]]),values=mesh.points.map((_,i)=>Math.hypot(...displacements[i])*1000),residual=u.map((_,i)=>[...A[i]].reduce((s,[j,v])=>s+v*u[j],-b[i]));
  const fields=elementData.map((data,i)=>fieldAt(data,displacements,cells[i],[1/3,1/3,1/3],order,p.mechanics.assumption));
  const reaction=[0,0],applied=[0,0];let moment=0,appliedMoment=0;for(let i=0;i<N;i++){const pt=points[Math.floor(i/2)];applied[i%2]+=b[i];appliedMoment+=(i%2?pt[0]-center[0]:-(pt[1]-center[1]))*b[i];if(fixed.has(i)){reaction[i%2]+=residual[i];moment+=(i%2?pt[0]-center[0]:-(pt[1]-center[1]))*residual[i];}}
  const balance=[reaction[0]+applied[0],reaction[1]+applied[1]],forceScale=Math.max(...applied.map(Math.abs),...reaction.map(Math.abs),Array.from(fixed.keys()).reduce((s,i)=>s+Math.abs(residual[i]),0),1e-30);
  let energy=0,maxStress=0,max=0;for(let i=0;i<elementData.length;i++){for(const [l,w] of quadrature){const f=fieldAt(elementData[i],displacements,cells[i],l,order,p.mechanics.assumption);energy+=f.strain.reduce((s,e,j)=>s+e*f.stress[j],0)*f.area*p.depth*w/2;}for(const l of [[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3,1/3,1/3]]){const f=fieldAt(elementData[i],displacements,cells[i],l,order,p.mechanics.assumption);maxStress=Math.max(maxStress,f.vonMises);max=Math.max(max,f.mean);}}
  return {mesh,values,fields,mode:'mechanics',refinement:p.refinement,method:`FEM – lineare Elastizität, P${order}`,order,elementData,displacementPoints:points,displacementCells:cells,displacements,iterations:sol.iterations,relativeResidual:sol.relative,min:Math.min(...values),max,mean:fields.reduce((s,f)=>s+f.mean*f.area,0)/mesh.area,maxStress,reaction,applied,momentBalance:moment+appliedMoment,balance:Math.hypot(...balance),balanceRelative:Math.hypot(...balance)/forceScale,energy,boundaryResults:[],assumption:p.mechanics.assumption};
}
