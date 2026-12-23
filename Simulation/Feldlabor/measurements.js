import {probe} from './solver.js';
import {fromSI,unitName} from './units.js';
import {validateMeasurements} from './measurement-records.js';

export {validateMeasurements} from './measurement-records.js';
const norm=v=>Math.hypot(...v);
const factor=(p,kind,value)=>fromSI(p,kind,value);
const q=(id,label,si,read,kind=null)=>({id,label,si,read,kind});

// Store and export SI values (temperature in °C, all other quantities in SI).
// The mechanics probe uses mm for its vector and magnitude; convert here.
const quantities={
  heat:[q('temperature','Temperatur','°C',r=>r.value),q('heatflux','Wärmestromdichte |j|','W/m²',r=>norm(r.field.vector)),q('heatflux-x','Wärmestromdichte jₓ','W/m²',r=>r.field.vector[0]),q('heatflux-y','Wärmestromdichte jᵧ','W/m²',r=>r.field.vector[1])],
  electrostatic:[q('potential','Potential','V',r=>r.value,'potential'),q('electric','Feldstärke |E|','V/m',r=>norm(r.field.vector)),q('electric-x','Feldstärke Eₓ','V/m',r=>r.field.vector[0]),q('electric-y','Feldstärke Eᵧ','V/m',r=>r.field.vector[1]),q('electric-displacement','Elektrische Flussdichte |D|','C/m²',r=>norm(r.field.flux)),q('electric-displacement-x','Flussdichte Dₓ','C/m²',r=>r.field.flux[0]),q('electric-displacement-y','Flussdichte Dᵧ','C/m²',r=>r.field.flux[1])],
  mechanics:[q('displacement','Verschiebung |u|','m',r=>r.value/1000,'length'),q('displacement-x','Verschiebung uₓ','m',r=>r.field.vector[0]/1000,'length'),q('displacement-y','Verschiebung uᵧ','m',r=>r.field.vector[1]/1000,'length'),q('von-mises','Von-Mises-Spannung','Pa',r=>r.field.vonMises,'stress'),q('stress-x','Normalspannung σₓ','Pa',r=>r.field.stress[0],'stress'),q('stress-y','Normalspannung σᵧ','Pa',r=>r.field.stress[1],'stress'),q('stress-z','Normalspannung σ_z','Pa',r=>r.field.stress[3],'stress'),q('stress-xy','Schubspannung τₓᵧ','Pa',r=>r.field.stress[2],'stress')],
  flow:[q('pressure','Druck','Pa',r=>r.value,'pressure'),q('velocity','Geschwindigkeit |v|','m/s',r=>norm(r.field.vector),'velocity'),q('velocity-x','Geschwindigkeit vₓ','m/s',r=>r.field.vector[0],'velocity'),q('velocity-y','Geschwindigkeit vᵧ','m/s',r=>r.field.vector[1],'velocity'),q('vorticity','Wirbelstärke','s⁻¹',r=>r.field.vorticity)]
};

export function measurementQuantities(project){
  return (quantities[project.mode]??[]).map(({id,label,si,kind,read})=>({id,label,si,unit:kind==='stress'?'MPa':kind?unitName(project,kind):si,read,display:v=>kind==='stress'?v/1e6:kind?factor(project,kind,v):v}));
}

const subtract=(a,b)=>[a[0]-b[0],a[1]-b[1]],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const clamp=t=>Math.max(0,Math.min(1,t));
const uniqueSorted=ts=>ts.filter(Number.isFinite).sort((a,b)=>a-b).filter((t,i,v)=>!i||t-v[i-1]>1e-14);

/** Contour intersections guarantee a sample in every crossed open interval,
 * including a hole thinner than the uniform sample spacing. */
export function profileParameters(project,record){
  const [clean]=validateMeasurements([record]);if(clean.kind==='point')return [0];
  const d=subtract(clean.b,clean.a),len2=dot(d,d),ts=[0,1];
  for(const region of project.regions){const points=region.points;for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],e=subtract(b,a),v=subtract(a,clean.a),den=cross(d,e),eps=Number.EPSILON*32*Math.sqrt(len2*dot(e,e));
    if(Math.abs(den)>eps){const t=cross(v,e)/den,u=cross(v,d)/den;if(t>=-1e-13&&t<=1+1e-13&&u>=-1e-13&&u<=1+1e-13)ts.push(clamp(t));}
    else if(Math.abs(cross(v,d))<=Number.EPSILON*32*Math.max(len2,Math.sqrt(dot(v,v)*len2))){for(const p of [a,b]){const t=dot(subtract(p,clean.a),d)/len2;if(t>=0&&t<=1)ts.push(t);}}
  }}
  const breaks=uniqueSorted(ts),uniform=Array.from({length:clean.samples},(_,i)=>i/(clean.samples-1)),out=[...uniform,...breaks];
  for(let i=1;i<breaks.length;i++){
    const a=breaks[i-1],b=breaks[i],mid=(a+b)/2;
    if(!uniform.some(t=>t>a+1e-14&&t<b-1e-14))out.push(mid);
  }
  return uniqueSorted(out);
}

export function sampleMeasurement(project,result,record){
  const [clean]=validateMeasurements([record]),qs=measurementQuantities(project);
  if(!result||result.mode!==project.mode)return {record:clean,rows:[],length:0};
  const d=clean.kind==='line'?subtract(clean.b,clean.a):[0,0],length=norm(d);
  // The actual FEM interpolation is evaluated via probe at every sample; do not
  // fill holes or interpolate over nulls. Boundary/interface probes choose an
  // adjacent element and derivative quantities may be discontinuous there.
  const rows=profileParameters(project,clean).map(t=>{
    const at=clean.a.map((v,k)=>v+t*d[k]),r=probe(result,at);
    const values=Object.fromEntries(qs.map(q=>{const n=r?q.read(r):null;return [q.id,typeof n==='number'&&Number.isFinite(n)?n:null];}));
    return {distance:t*length,at,triangle:r?.triangle??null,values};
  });
  return {record:clean,length,rows};
}

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f=x=>Number.isFinite(x)?(Math.abs(x)>0&&(Math.abs(x)<.001||Math.abs(x)>=1e5)?x.toExponential(3):Number(x.toPrecision(5)).toLocaleString('de-DE',{maximumFractionDigits:8})):'–';
const xy=p=>p.map(x=>Number(x).toFixed(3));

/** Geometry overlay, inserted inside the existing SVG's field clip. No pointer
 * events so the normal model and field selection remain usable. */
export function measurementOverlay(records,map,selectedId=null){
  const valid=validateMeasurements(records??[]);
  return `<g class="measurement-overlay" pointer-events="none" font-size="11" fill="#263d46" style="paint-order:stroke;stroke:#fff;stroke-width:2px;stroke-linejoin:round">${valid.map((r,i)=>{
    const [ax,ay]=xy(map(r.a)),mark=r.id===selectedId?'#8f381a':'#263d46',label=r.name;
    if(r.kind==='point')return `<g data-measurement-id="${esc(r.id)}"><circle cx="${ax}" cy="${ay}" r="5" fill="#fff" stroke="${mark}" stroke-width="2"/><path d="M${Number(ax)-8} ${ay}h16 M${ax} ${Number(ay)-8}v16" stroke="${mark}" stroke-width="1.5"/><text x="${Number(ax)+10}" y="${Number(ay)-8}" fill="${mark}">${esc(label)}</text></g>`;
    const [bx,by]=xy(map(r.b)),mx=(Number(ax)+Number(bx))/2,my=(Number(ay)+Number(by))/2;
    return `<g data-measurement-id="${esc(r.id)}"><path d="M${ax} ${ay}L${bx} ${by}" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M${ax} ${ay}L${bx} ${by}" stroke="${mark}" stroke-width="2" stroke-dasharray="7 4" fill="none"/><circle cx="${ax}" cy="${ay}" r="4" fill="#fff" stroke="${mark}" stroke-width="2"/><circle cx="${bx}" cy="${by}" r="4" fill="#fff" stroke="${mark}" stroke-width="2"/><text x="${Number(ax)+7}" y="${Number(ay)+14}" fill="${mark}">A</text><text x="${Number(bx)+7}" y="${Number(by)+14}" fill="${mark}">B</text><text x="${mx+5}" y="${my-9}" text-anchor="middle" fill="${mark}">${esc(label)}</text></g>`;
  }).join('')}</g>`;
}

/** A self-contained, vector-only plot used for screen, SVG and PNG exports. */
export function measurementChart(project,result,sampled,quantityId){
  const {record,rows,length}=sampled??{},q=measurementQuantities(project).find(q=>q.id===quantityId);
  if(record?.kind!=='line'||!q||!rows?.length||!(length>0))return '';
  const values=rows.map(r=>r.values[q.id]===null?null:q.display(r.values[q.id]));
  const finite=values.filter(Number.isFinite),xmax=fromSI(project,'length',length),left=103,right=738,top=74,bottom=281;
  let lo=finite.length?Math.min(...finite):0,hi=finite.length?Math.max(...finite):1;
  if(hi-lo<Math.max(Math.abs(hi),Math.abs(lo),1e-14)*1e-10){const pad=Math.max(Math.abs(hi)*.08,1e-12);lo-=pad;hi+=pad;}
  const X=d=>left+d/length*(right-left),Y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
  const tick=(a,b,i)=>a+(b-a)*i/4;
  const times=result?.time!=null?` · t = ${f(fromSI(project,'time',result.time))} ${unitName(project,'time')}`:'';
  const path=[];let connected=false;for(let i=0;i<rows.length;i++){const value=values[i];if(!Number.isFinite(value)){connected=false;continue;}path.push(`${connected?'L':'M'}${X(rows[i].distance).toFixed(3)} ${Y(value).toFixed(3)}`);connected=true;}
  const marks=values.map((v,i)=>Number.isFinite(v)?`<circle cx="${X(rows[i].distance).toFixed(3)}" cy="${Y(v).toFixed(3)}" r="${rows.length>150?1.1:1.9}" fill="#225b69"/>`:'').join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="340" viewBox="0 0 760 340" role="img" aria-label="${esc(record.name+' – '+q.label)}"><title>${esc(record.name+' – '+q.label)}</title><rect width="760" height="340" fill="#fcfcfa"/><g font-family="system-ui,Arial,sans-serif" fill="#203c47"><text x="22" y="27" font-size="17" font-weight="700">${esc(record.name)}</text><text x="22" y="48" font-size="12">${esc(project.title+' · '+q.label+' ('+q.unit+')'+times)}</text>${Array.from({length:5},(_,i)=>{const y=Y(tick(lo,hi,i)),x=left+(right-left)*i/4;return `<path d="M${left} ${y}H${right} M${x} ${top}V${bottom}" stroke="#d7dee0" stroke-width="1"/><text x="${left-9}" y="${y+4}" font-size="11" text-anchor="end">${esc(f(tick(lo,hi,i)))}</text><text x="${x}" y="${bottom+19}" font-size="11" text-anchor="middle">${esc(f(xmax*i/4))}</text>`;}).join('')}<path d="M${left} ${top}V${bottom}H${right}" stroke="#516874" fill="none"/><text x="${(left+right)/2}" y="${bottom+40}" text-anchor="middle" font-size="12">Abstand A → B (${esc(unitName(project,'length'))})</text><text x="18" y="${(top+bottom)/2}" transform="rotate(-90 18 ${(top+bottom)/2})" text-anchor="middle" font-size="12">${esc(q.label+' ('+q.unit+')')}</text>${path.length?`<path data-profile-line="true" d="${path.join(' ')}" fill="none" stroke="#225b69" stroke-width="2"/><g data-profile-samples="true">${marks}</g>`:'<text x="420" y="177" text-anchor="middle" font-size="14">Keine berechneten Werte auf dieser Schnittlinie</text>'}</g></svg>`;
}

const csvCell=s=>`"${String(s).replaceAll('"','""').replace(/[\r\n]/g,' ')}"`;
export function measurementCSV(project,result,sampled){
  const {record,rows}=sampled,qs=measurementQuantities(project),name=/^\s*[=+@-]/.test(record.name)?"'"+record.name:record.name;
  const header=['Abstand_m','x_m','y_m','Element',...qs.map(q=>q.label+' ['+q.si+']')];
  const lines=['# FEM-Labor 2D;Messwerte (SI, Temperatur in °C)','# Name;'+csvCell(name),'# Typ;'+record.kind+';Modul;'+project.mode, '# Simulationszeit_s;'+(result?.time??0),header.map(csvCell).join(';'),...rows.map(row=>[row.distance,...row.at,row.triangle??'',...qs.map(q=>row.values[q.id]??'')].join(';'))];
  return '\uFEFF'+lines.join('\n');
}
