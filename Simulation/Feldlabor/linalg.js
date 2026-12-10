export const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
export const norm=a=>Math.sqrt(dot(a,a));
export function matrix(size){return Array.from({length:size},()=>new Map());}
export function add(A,i,j,v){if(!Number.isFinite(v))throw new Error('Nichtendlicher Matrixeintrag.');A[i].set(j,(A[i].get(j)||0)+v);}
export function reduceSystem(A,b,fixed){
  const free=[],index=new Int32Array(A.length).fill(-1);for(let i=0;i<A.length;i++)if(!fixed.has(i)){index[i]=free.length;free.push(i);}
  const rhs=new Float64Array(free.length),rows=free.map((i,k)=>{rhs[k]=b[i];const row=[];for(const [j,v] of A[i])if(fixed.has(j))rhs[k]-=v*fixed.get(j);else if(v!==0)row.push([index[j],v]);return row;});
  return {rows,rhs,free,expand:x=>Array.from({length:A.length},(_,i)=>fixed.has(i)?fixed.get(i):x[index[i]])};
}
export const multiply=(rows,x)=>Float64Array.from(rows,row=>row.reduce((s,[j,v])=>s+v*x[j],0));
export function pcg(rows,b,tolerance=1e-10,maxIterations=5000){
  const n=b.length,x=new Float64Array(n),r=Float64Array.from(b),diag=Float64Array.from(rows,(row,i)=>row.find(([j])=>i===j)?.[1]||0);
  if(diag.some(v=>!(v>0)))throw new Error('Matrix ist nicht positiv definit. Lagerung und Materialien prüfen.');
  const z=Float64Array.from(r,(v,i)=>v/diag[i]),d=Float64Array.from(z),bn=norm(b);let rz=dot(r,z),relative=bn?1:0,iterations=0;
  while(relative>tolerance&&iterations<maxIterations){const ad=multiply(rows,d),den=dot(d,ad);if(!(den>0))throw new Error('Gleichungssystem nicht stabil lösbar. Lagerung oder Netz prüfen.');const alpha=rz/den;for(let i=0;i<n;i++){x[i]+=alpha*d[i];r[i]-=alpha*ad[i];z[i]=r[i]/diag[i];}const next=dot(r,z),beta=next/rz;for(let i=0;i<n;i++)d[i]=z[i]+beta*d[i];rz=next;relative=norm(r)/bn;iterations++;}
  const exact=multiply(rows,x);for(let i=0;i<n;i++)exact[i]-=b[i];relative=norm(exact)/(bn||1);
  if(relative>tolerance*20||!Number.isFinite(relative))throw new Error('Solver erreicht die geforderte Genauigkeit nicht. Netz oder Materialkontrast prüfen.');return {x,iterations,relative};
}
export function gmres(rows,b,diagonal,{initial=null,tolerance=1e-9,maxIterations=1800,restart=70}={}){
  const n=b.length,x=initial?Float64Array.from(initial):new Float64Array(n),scale=Float64Array.from(diagonal,v=>1/Math.max(Math.abs(v),1e-15)),bn=norm(Float64Array.from(b,(v,i)=>v*scale[i]));
  const apply=v=>{const out=multiply(rows,v);for(let i=0;i<n;i++)out[i]*=scale[i];return out;};
  let iterations=0,relative=Infinity;
  while(iterations<maxIterations){const ax=multiply(rows,x),r=Float64Array.from(b,(v,i)=>(v-ax[i])*scale[i]),beta=norm(r);relative=beta/(bn||1);if(relative<tolerance)break;
    const V=[Float64Array.from(r,v=>v/beta)],H=Array.from({length:restart+1},()=>new Float64Array(restart)),cs=new Float64Array(restart),sn=new Float64Array(restart),g=new Float64Array(restart+1);g[0]=beta;let count=0;
    for(let j=0;j<restart&&iterations<maxIterations;j++,iterations++){
      const w=apply(V[j]);
      // Reorthogonalization protects the saddle-point solve from loss of basis orthogonality.
      for(let pass=0;pass<2;pass++)for(let i=0;i<=j;i++){const h=dot(w,V[i]);H[i][j]+=h;for(let k=0;k<n;k++)w[k]-=h*V[i][k];}
      H[j+1][j]=norm(w);V.push(H[j+1][j]>1e-15?Float64Array.from(w,v=>v/H[j+1][j]):new Float64Array(n));
      for(let i=0;i<j;i++){const a=H[i][j],c=H[i+1][j];H[i][j]=cs[i]*a+sn[i]*c;H[i+1][j]=-sn[i]*a+cs[i]*c;}
      const h=Math.hypot(H[j][j],H[j+1][j]);cs[j]=h?H[j][j]/h:1;sn[j]=h?H[j+1][j]/h:0;H[j][j]=h;H[j+1][j]=0;
      g[j+1]=-sn[j]*g[j];g[j]*=cs[j];count=j+1;
      if(Math.abs(g[j+1])/(bn||1)<tolerance||h<1e-15){iterations++;break;}
    }
    const y=new Float64Array(count);for(let i=count-1;i>=0;i--){let s=g[i];for(let j=i+1;j<count;j++)s-=H[i][j]*y[j];if(Math.abs(H[i][i])<1e-18)throw new Error('Singuläres Strömungssystem. Randbedingungen prüfen.');y[i]=s/H[i][i];}
    for(let j=0;j<count;j++)for(let i=0;i<n;i++)x[i]+=V[j][i]*y[j];
  }
  const ax=multiply(rows,x),res=Float64Array.from(b,(v,i)=>(v-ax[i])*scale[i]);relative=norm(res)/(bn||1);
  const raw=norm(Float64Array.from(b,(v,i)=>v-ax[i]))/(norm(b)||1);
  if(relative>tolerance*5||raw>2e-7||!Number.isFinite(relative))throw new Error(`Strömungssolver konvergiert nicht (Residuum ${raw.toExponential(2)}, ${iterations} Schritte). Kleinere Netzstufe oder einfachere Randbedingungen wählen.`);
  return {x,iterations,relative:raw};
}
export function triangle(mesh,t){const [a,b,c]=t.nodes.map(i=>mesh.points[i]),twice=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);return {area:twice/2,g:[[b[1]-c[1],c[0]-b[0]],[c[1]-a[1],a[0]-c[0]],[a[1]-b[1],b[0]-a[0]]].map(v=>v.map(x=>x/twice))};}
