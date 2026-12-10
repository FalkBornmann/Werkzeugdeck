import {bounds,signedArea} from './geometry.js';
import {modes} from './project.js';
import {quadraticBasis} from './flow.js';
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const format=(x,d=5)=>Number.isFinite(x)?(Math.abs(x)>0&&(Math.abs(x)<.001||Math.abs(x)>=1e5)?x.toExponential(3):Number(x.toPrecision(d)).toLocaleString('de-DE',{maximumFractionDigits:8})):'–';
export const regionColor=i=>['#b9cfda','#dfbf83','#92bca9','#c5a6bf','#a9b5d5','#d6a897'][i%6];
const palette=[[68,1,84],[59,82,139],[33,145,140],[94,201,98],[253,231,37]];
function color(t){const z=Math.max(0,Math.min(1,t))*4,i=Math.min(3,Math.floor(z)),f=z-i;return `rgb(${palette[i].map((c,k)=>Math.round(c*(1-f)+palette[i+1][k]*f)).join(',')})`;}
function displayCells(level){let cells=[[[1,0,0],[0,1,0],[0,0,1]]];const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2);for(let n=0;n<level;n++)cells=cells.flatMap(([a,b,c])=>{const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);return [[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]];});return cells;}
export function fitView(project){const b=bounds(project.regions.find(r=>r.role==='domain').points);return {cx:(b.xmin+b.xmax)/2,cy:(b.ymin+b.ymax)/2,zoom:Math.min(770/(b.xmax-b.xmin),420/(b.ymax-b.ymin))};}
export const screenToWorld=(pt,view)=>[(pt[0]-480)/view.zoom+view.cx,(300-pt[1])/view.zoom+view.cy];
export function render(project,{result=null,mesh=null,view=fitView(project),selected=null,edge=-1,display='scalar',showMesh=false,vectors=true,draft=[],deformation=0}={}) {
  const xy=([x,y])=>[480+(x-view.cx)*view.zoom,300-(y-view.cy)*view.zoom],ps=points=>points.map(p=>xy(p).map(v=>v.toFixed(3)).join(',')).join(' '),mode=modes[project.mode];
  const text=(x,y,s,extra='')=>`<text x="${x}" y="${y}" ${extra}>${esc(s)}</text>`;
  const method=result?.method||'lineare FEM';
  const part=['<defs><clipPath id="field-clip"><rect x="70" y="70" width="820" height="460"/></clipPath><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#193e50"/></marker></defs>', '<rect width="960" height="600" fill="#fcfcfa"/>',text(24,27,project.title,'font-size="18" font-weight="700"'),text(24,50,`${mode.title} · 2D · Tiefe ${format(project.depth*1000)} mm · ${result?method+', Netzstufe '+result.refinement:'Geometrie / Randbedingungen'}`,'font-size="12"'),'<g clip-path="url(#field-clip)">'];
  for(const r of project.regions.slice().sort((a,b)=>Math.abs(signedArea(b.points))-Math.abs(signedArea(a.points)))){const i=project.regions.indexOf(r);part.push(`<polygon points="${ps(r.points)}" fill="${r.role==='void'?'#fcfcfa':regionColor(i)}" fill-opacity="${r.role==='void'?1:.45}" data-region="${esc(r.id)}"/>`);}
  let low=0,high=1,magnitudes=[];
  if(result&&display!=='geometry') {
    magnitudes=result.fields.map(f=>f.indicator??Math.hypot(...f.vector));low=display==='gradient'?Math.min(...magnitudes):result.min;high=display==='gradient'?Math.max(...magnitudes):result.max;
    const flowVelocity=result.mode==='flow'&&display==='gradient';if(flowVelocity){low=0;high=result.speedMax;}
    if(high-low<1e-8*Math.max(Math.abs(high),Math.abs(low),1e-100)){const center=(high+low)/2;low=center;high=center;}
    const subdivisions=flowVelocity?displayCells(result.mesh.triangles.length<=200?3:2):null;
    for(let i=0;i<result.mesh.triangles.length;i++){
      const t=result.mesh.triangles[i];
      if(flowVelocity){const corners=t.nodes.map(n=>result.mesh.points[n]);for(const cell of subdivisions){const center=[0,1,2].map(d=>cell.reduce((s,p)=>s+p[d]/3,0)),basis=quadraticBasis(center,[[0,0],[0,0],[0,0]]),velocity=[0,1].map(d=>basis.N.reduce((s,w,k)=>s+w*result.velocity[result.velocityCells[i][k]][d],0)),value=Math.hypot(...velocity),c=color(high>low?(value-low)/(high-low):.5),points=cell.map(l=>[0,1].map(d=>l.reduce((s,w,k)=>s+w*corners[k][d],0)));part.push(`<polygon points="${ps(points)}" fill="${c}" stroke="${c}" stroke-width="0.35" data-region="${esc(t.region)}"/>`);}}
      else {const v=display==='gradient'?magnitudes[i]:result.fields[i].mean,c=color(high>low?(v-low)/(high-low):.5);part.push(`<polygon points="${ps(t.nodes.map(n=>result.mesh.points[n]))}" fill="${c}" stroke="${c}" stroke-width="0.35" data-region="${esc(t.region)}"/>`);}
    }
    if(vectors){const stride=Math.max(1,Math.ceil(result.fields.length/65)),max=Math.max(...result.fields.map(f=>Math.hypot(...f.vector)));for(let i=0;i<result.fields.length;i+=stride){const t=result.mesh.triangles[i],f=result.fields[i],length=Math.hypot(...f.vector);if(length<max*1e-8||length===0)continue;const center=[0,1].map(d=>t.nodes.reduce((s,n)=>s+result.mesh.points[n][d]/3,0)),[x,y]=xy(center),s=22/length*Math.sqrt(length/max);part.push(`<line x1="${x}" y1="${y}" x2="${x+f.vector[0]*s}" y2="${y-f.vector[1]*s}" stroke="#193e50" stroke-width="1.3" marker-end="url(#arrow)" pointer-events="none"/>`);}}
  }
  const activeMesh=result?.mesh||mesh;
  if(showMesh&&activeMesh)part.push(`<path d="${activeMesh.triangles.map(t=>'M'+t.nodes.map(n=>xy(activeMesh.points[n]).map(v=>v.toFixed(2)).join(' ')).join('L')+'Z').join('')}" fill="none" stroke="#213e50" stroke-opacity=".35" stroke-width=".6" pointer-events="none"/>`);
  if(result?.mode==='mechanics'&&deformation>0){const points=result.mesh.points.map((pt,i)=>pt.map((v,d)=>v+deformation*result.displacements[i][d]));part.push(`<path d="${result.mesh.boundaries.map(e=>'M'+e.nodes.map(n=>xy(points[n]).join(' ')).join('L')).join('')}" fill="none" stroke="#b74518" stroke-width="2" stroke-dasharray="6 3" pointer-events="none"/>`);}
  for(const r of project.regions)for(let i=0;i<r.points.length;i++) {
    const [a,b]=[xy(r.points[i]),xy(r.points[(i+1)%r.points.length])],bc=r.boundaries[project.mode][i],chosen=r.id===selected&&i===edge,c=chosen?'#d2551c':bc.type==='value'?'#9b2861':bc.type==='convection'?'#26765b':bc.type==='flux'?'#a56b15':'#344e5b';
    part.push(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${chosen?4:bc.type==='insulated'?1.5:3}" ${r.role==='void'?'stroke-dasharray="5 3"':''} pointer-events="none"/>`,`<line class="edge-hit" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="transparent" stroke-width="12" data-region="${esc(r.id)}" data-edge="${i}"/>`);
  }
  if(draft.length)part.push(`<polyline points="${ps(draft)}" stroke="#c54f1d" stroke-width="2" fill="#dfbf83" fill-opacity=".3" pointer-events="none"/>`,...draft.map(p=>{const [x,y]=xy(p);return `<circle cx="${x}" cy="${y}" r="4" fill="#c54f1d"/>`;}));
  part.push('</g>','<rect x="70" y="70" width="820" height="460" fill="none" stroke="#9fb0b9"/>');
  for(let i=0;i<=4;i++){const x=70+i*205,y=70+i*115,wx=screenToWorld([x,300],view)[0]*1000,wy=screenToWorld([480,y],view)[1]*1000;part.push(text(x,550,format(wx,4),'font-size="11" text-anchor="middle"'),text(62,y+4,format(wy,4),'font-size="11" text-anchor="end"'));}
  part.push(text(890,567,'x (mm)','text-anchor="end" font-size="12"'),text(16,87,'y (mm)','font-size="12"'));
  if(result&&display!=='geometry'){
    for(let i=0;i<64;i++)part.push(`<rect x="${180+i*7.5}" y="574" width="8" height="10" fill="${color(high>low?i/63:.5)}"/>`);
    const label=display==='gradient'?mode.gradientLabel:mode.scalarLabel;part.push(text(170,584,format(low),'font-size="11" text-anchor="end"'),text(670,584,format(high),'font-size="11"'),text(790,584,label,'font-size="12"'));
  }else part.push(text(75,584,'Magenta: fester Randwert · Grün: Wärmeübergang · Ocker: Zufluss · Gestrichelt: Ausschnitt','font-size="11"'));
  if(result?.mode==='mechanics'&&deformation>0)part.push(text(24,66,`Verformte Kontur × ${format(deformation)} (überhöht)`,'font-size="11" fill="#b74518"'));
  return `<g font-family="system-ui, sans-serif" fill="#243b49">${part.join('')}</g>`;
}
export function svgDocument(markup) {return `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 960 600"><title>Werkzeugdeck 2D-Feldlabor – ebene Modellberechnung</title>${markup}</svg>`;}
