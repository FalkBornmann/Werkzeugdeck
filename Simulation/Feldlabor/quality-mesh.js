import {freeRefine} from './free-mesh.js';
import {meshingStrategy} from './project.js';
function distance(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
function contains(pt,ps){let yes=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const a=ps[i],b=ps[j];if((a[1]>pt[1])!==(b[1]>pt[1])&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
export function targetSize(p,scale){const size=p.meshing?.size||scale*.45;return size/2**p.refinement;}

// Continuous size field for the experimental solver. The background size is
// unchanged; additional length constraints only reduce it locally. Distance
// grading limits how quickly an edge/corner/spot target grows away from a
// feature (not the achieved ratio of any two actual triangle sizes).
const growth=.40;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

// Balanced spatial tree: the lower bound is conservative even with varying
// spot radii and target sizes. This avoids scanning all marked cells each time
// the advancing front evaluates a new point or boundary segment.
function spotTree(spots){
  if(!spots.length)return null;
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity,h=Infinity,r=0;
  for(const s of spots){xmin=Math.min(xmin,s.x);xmax=Math.max(xmax,s.x);ymin=Math.min(ymin,s.y);ymax=Math.max(ymax,s.y);h=Math.min(h,s.h);r=Math.max(r,s.radius);}
  const tree={xmin,xmax,ymin,ymax,h,r};
  if(spots.length<=8){tree.spots=spots;return tree;}
  const axis=xmax-xmin>=ymax-ymin?'x':'y',mid=spots.length>>1;
  spots.sort((a,b)=>a[axis]-b[axis]);tree.left=spotTree(spots.slice(0,mid));tree.right=spotTree(spots.slice(mid));
  return tree;
}
function spotBound(tree,x,y){const dx=Math.max(0,tree.xmin-x,x-tree.xmax),dy=Math.max(0,tree.ymin-y,y-tree.ymax);return tree.h+growth*Math.max(0,Math.hypot(dx,dy)-tree.r);}
function spotSize(tree,x,y,h){
  if(!tree||spotBound(tree,x,y)>=h)return h;
  if(tree.spots){for(const s of tree.spots)h=Math.min(h,s.h+growth*Math.max(0,Math.hypot(x-s.x,y-s.y)-s.radius));return h;}
  const a=tree.left,b=tree.right,first=spotBound(a,x,y)<spotBound(b,x,y)?a:b,second=first===a?b:a;
  return spotSize(second,x,y,spotSize(first,x,y,h));
}

function sizingOptions(p){
  // Only an adaptive solve constructs temporary spots. Project import drops
  // this field. Geometry preview and the direct solver use the persistent
  // strategy without running another solve or modifying the project.
  if(p.meshing?.prototype)return p.meshing.prototype;
  const {strategy,adaptive}=meshingStrategy(p.meshing,p.mode);
  return strategy==='legacy'?null:{geometry:true,minSize:adaptive.minSize,maxTriangles:adaptive.maxElements};
}
export function prototypeSizeField(p,scale,global=targetSize(p,scale)){
  const opt=sizingOptions(p);
  if(!opt)return ()=>global;
  const minSize=Math.min(global,Math.max(scale*1e-7,opt.minSize??global/24)),factor=clamp(opt.cornerFactor??.16,.025,1);
  if(!Number.isFinite(minSize)||!Number.isFinite(factor)||!(minSize>0))throw Error('Ungültige automatische Netzgröße.');
  const contours=[],features=[];
  if(opt.geometry){
    for(const r of p.regions){
      const ps=r.points,n=ps.length,inner=r.role!=='domain',segments=[];
      for(let i=0;i<n;i++)segments.push([ps[i],ps[(i+1)%n]]);
      contours.push({segments,inner});
      for(let i=0;i<n;i++){
        const a=ps[(i+n-1)%n],b=ps[i],c=ps[(i+1)%n],l=length(a,b),m=length(b,c),turn=Math.atan2(Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])),(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]));
        // A genuine change of direction is a corner. Smoothly sampled curves
        // must not be interpreted as a series of corner singularities.
        if(turn>=Math.PI/6&&inner)features.push({pt:b,h:Math.max(minSize,Math.min(global*factor,Math.min(l,m)/5))});
        else if(inner&&turn>1e-4){
          const radius=Math.min(l,m)/(2*Math.sin(turn/2));
          features.push({pt:b,h:Math.max(minSize,Math.min(global*.45,radius*.55))});
        }
        // Potential/flux changes at outer-boundary vertices are another
        // geometric reason to grade the mesh, but do not blanket-refine the
        // entire truncation boundary.
        if(!inner){const bc=r.boundaries?.[p.mode],before=bc?.[(i+n-1)%n],after=bc?.[i];if(before&&after&&before.type!==after.type&&turn<Math.PI/3)features.push({pt:b,h:Math.max(minSize,global*factor)});}
      }
    }
  }
  const raw=opt.spots??[];
  if(!Array.isArray(raw)||raw.length>50000)throw Error('Zu viele adaptive Netzgrößenpunkte.');
  const spots=raw.map(s=>{
    if(![s.x,s.y,s.h].every(Number.isFinite)||s.h<=0||s.radius!=null&&(!Number.isFinite(s.radius)||s.radius<0))throw Error('Ungültiger adaptiver Netzgrößenpunkt.');
    const h=clamp(s.h,minSize,global);return {x:s.x,y:s.y,h,radius:s.radius??h*.5};
  });
  const tree=spotTree(spots);
  return pt=>{
    let h=global,first=Infinity,second=Infinity;
    for(const contour of contours){
      let d=Infinity;for(const [a,b] of contour.segments)d=Math.min(d,distance(pt,a,b));
      if(contour.inner)h=Math.min(h,Math.max(minSize,global*.45)+growth*d);
      if(d<first){second=first;first=d;}else if(d<second)second=d;
    }
    // The sum of distances to two distinct contours measures the local
    // clearance without spreading a narrow gap along a whole long edge.
    // At a parallel gap this requests roughly three elements across it.
    h=Math.min(h,Math.max(minSize,(first+second)/3));
    for(const f of features)h=Math.min(h,f.h+growth*length(pt,f.pt));
    return Math.max(minSize,spotSize(tree,pt[0],pt[1],h));
  };
}
export function qualityRefine(p,points,triangles,boundaries,scale,add,flip){
  for(const rule of p.meshing?.local||[])if(rule.region?!p.regions.some(r=>r.id===rule.region):(rule.edges||[]).some(e=>{const r=p.regions.find(r=>r.id===e.region),a=r?.points[e.edge],b=r?.points[(e.edge+1)%r.points.length];return !a||!b||(e.from&&(!a.every((v,i)=>v===e.from[i])||!b.every((v,i)=>v===e.to[i])));}))throw new Error('Lokale Netzregel verweist auf eine geänderte Kontur. Regel entfernen und neu zuweisen.');
  const global=targetSize(p,scale),minAngle=p.meshing?.minAngle??20,regions=new Map(p.regions.map(r=>[r.id,r])),rules=p.meshing?.local||[];
  const automatic=prototypeSizeField(p,scale,global);
  const sizing=pt=>{let h=automatic(pt);for(const rule of rules){let d=Infinity;if(rule.region){const r=regions.get(rule.region);if(!r)continue;if(contains(pt,r.points))d=0;else for(let i=0;i<r.points.length;i++)d=Math.min(d,distance(pt,r.points[i],r.points[(i+1)%r.points.length]));}else for(const ref of rule.edges||[]){const r=regions.get(ref.region);if(r&&r.points[ref.edge])d=Math.min(d,distance(pt,r.points[ref.edge],r.points[(ref.edge+1)%r.points.length]));}const transition=rule.distance||global,blend=Math.min(1,d/transition),local=rule.size/2**p.refinement;h=Math.min(h,local+(global-local)*blend);}return Math.max(h,scale*1e-7);};
  const opt=sizingOptions(p);
  return {...freeRefine(points,triangles,boundaries,scale,add,sizing,minAngle,opt?.maxTriangles,!!(opt?.geometry||opt?.spots?.length)),requestedSize:global};
}
