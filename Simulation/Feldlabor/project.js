import {defaultUnits,checkUnits} from './units.js';
import {validateMeasurements} from './measurement-records.js';
export const FORMAT = 'werkzeugdeck-feldlabor';
export const clone = value => structuredClone(value);
export const defaultVisualization=()=>({contours:true,contourSpacing:0,contourOffset:0,lines:true,lineSpacing:0});
export const defaultAdaptiveSettings=()=>({minSize:.00025,tolerance:.12,maxPasses:5,maxElements:16000});
// Persist only settings, never the temporary size field or computed meshes.
export function meshingStrategy(meshing={},mode='electrostatic'){
  const strategy=meshing.strategy??'legacy',defaults=defaultAdaptiveSettings(),a=meshing.adaptive??{};
  const adaptive={minSize:a.minSize??defaults.minSize,tolerance:a.tolerance??defaults.tolerance,maxPasses:a.maxPasses??defaults.maxPasses,maxElements:a.maxElements??defaults.maxElements};
  if(!['legacy','geometry','adaptive'].includes(strategy))throw new Error('Unbekannte automatische Netzstrategie.');
  if(meshing.mode==='uniform'&&strategy!=='legacy')throw new Error('Gleichmäßige Viererteilung nur mit bisheriger Netzstrategie verwenden.');
  if(strategy==='adaptive'&&mode!=='electrostatic')throw new Error('Fehleradaptive Netzverfeinerung ist nur für Elektrostatik verfügbar.');
  if(!Number.isFinite(adaptive.minSize)||adaptive.minSize<=0||adaptive.minSize>1e4||!Number.isFinite(adaptive.tolerance)||adaptive.tolerance<=0||adaptive.tolerance>1||!Number.isInteger(adaptive.maxPasses)||adaptive.maxPasses<1||adaptive.maxPasses>8||!Number.isInteger(adaptive.maxElements)||adaptive.maxElements<100||adaptive.maxElements>28000)throw new Error('Adaptive Netzparameter prüfen: positive Zielgröße, Fehlerrichtwert >0 bis 100 %, 1–8 Schritte und 100–28.000 Dreiecke.');
  return {strategy,adaptive};
}
export const modes = {heat:{title:'Wärmeleitung',unit:'°C',gradientUnit:'W/m²',coefficient:'Wärmeleitfähigkeit k (W/(m K))',scalarLabel:'T (°C)',gradientLabel:'|j| (W/m²)'},electrostatic:{title:'Elektrostatik',unit:'V',gradientUnit:'V/m',coefficient:'Relative Permittivität εr',scalarLabel:'φ (V)',gradientLabel:'|E| (V/m)'},mechanics:{title:'Mechanische Spannungen',unit:'mm',gradientUnit:'MPa',coefficient:'Elastizitätsmodul E (GPa)',scalarLabel:'|u| (mm)',gradientLabel:'σᵥ (MPa)'},flow:{title:'Luftströmung (CFD)',unit:'Pa',gradientUnit:'m/s',coefficient:'Dynamische Viskosität μ (Pa s)',scalarLabel:'p (Pa)',gradientLabel:'|v| (m/s)'}};
export const insulated = () => ({type:'insulated',value:0,ambient:20});
export const defaultBoundary=mode=>mode==='mechanics'?{type:'free',value:0,x:0,y:0}:mode==='flow'?{type:'wall',value:0,x:0,y:0,profile:'constant'}:insulated();
export function region(id, name, role, points) {
  return {id,name,role,points,k:1,epsilonR:1,young:70e9,poisson:.3,bodyX:0,bodyY:0,source:{heat:0,electrostatic:0},boundaries:Object.fromEntries(Object.keys(modes).map(m=>[m,points.map(()=>defaultBoundary(m))]))};
}
// Polygonal fillets with six segments per quarter circle. Preserve true
// dimensions and handle a radius equal to half the short side without duplicate points.
export function roundedRectangle(x,y,w,h,r){
  if(![x,y,w,h,r].every(Number.isFinite)||w<=0||h<=0||r<0||r>Math.min(w,h)/2)throw new Error('Eckenradius: 0 bis zur halben kleineren Rechteckseite eingeben.');
  if(r===0)return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const out=[],tol=Math.max(w,h)*1e-12;
  for(const [cx,cy,a] of [[x+w-r,y+r,-Math.PI/2],[x+w-r,y+h-r,0],[x+r,y+h-r,Math.PI/2],[x+r,y+r,Math.PI]])for(let i=0;i<=6;i++){
    const theta=a+i*Math.PI/12,pt=[cx+r*Math.cos(theta),cy+r*Math.sin(theta)];
    if(!out.length||Math.hypot(pt[0]-out.at(-1)[0],pt[1]-out.at(-1)[1])>tol)out.push(pt);
  }
  if(Math.hypot(out[0][0]-out.at(-1)[0],out[0][1]-out.at(-1)[1])<=tol)out.pop();return out;
}
export function example(kind='plate') {
  if(kind==='channel-re100'){
    // Fully developed plane Poiseuille flow. Re uses the mean inlet velocity
    // and the full channel height (not the hydraulic diameter); x is the
    // parabolic velocity profile's peak. Expected pressure drop: 4.05 mPa.
    const p=example('channel');p.title='Laminare Kanalströmung – Re = 100';
    p.units.velocity='m/s';p.regions[0].name='Luftkanal';p.regions[0].boundaries.flow[3].x=.1125;
    p.flow.referenceKind='channel';p.flow.referenceSpeed='mean';return p;
  }
  if(kind==='obstacle-re20'){
    // Confined 2D flow past a polygonal cylinder, D = 6 mm, H = 20 mm.
    // Re uses the cylinder diameter and mean inlet velocity. This is not an
    // unconfined cylinder benchmark; the wall blockage is 30 percent.
    const p=example('obstacle');p.title='Zylinderumströmung im Kanal – Re = 20';
    p.units.velocity='m/s';p.regions[0].name='Luftkanal';p.regions[0].boundaries.flow[3].x=.075;
    p.regions[1].name='Zylinder Ø 6 mm (2D)';p.flow.referenceKind='obstacle';
    p.flow.referenceBody='obstacle';p.flow.referenceSpeed='mean';return p;
  }
  if(kind==='heat-plate'){
    const p=example('plate');p.mode='heat';p.title='Wärmeleitung durch eine Wand - 100 / 20 °C';p.regions[0].name='Wand';p.regions[0].k=2;p.refinement=2;return p;
  }
  if(kind==='parallel-plates'){
    // Two rounded, finite plates in a rectangular air cross-section. The 8 mm
    // clear gap defines a useful near-uniform field check in the gap centre.
    // The insulated outer boundary and finite plate length are not an open,
    // infinitely wide parallel-plate capacitor model.
    const p=example('plate'),outer=p.regions[0];
    p.title='Plattenkondensator – 100 V, Spalt 8 mm';
    p.refinement=2;p.meshing.strategy='adaptive';
    outer.name='Luftgebiet';outer.points=[[0,0],[.1,0],[.1,.08],[0,.08]];
    outer.boundaries.electrostatic=outer.points.map(()=>insulated());
    for(const [id,x,V] of [['electrode',.043,100],['ground',.054,0]]){
      const r=region(id,id==='ground'?'Geerdete Platte':'Platte 100 V','void',roundedRectangle(x,.025,.003,.03,.001));
      r.conductor={kind:id==='ground'?'ground':'voltage',potential:V,charge:0};
      r.boundaries.electrostatic=r.points.map(()=>({type:'value',value:V}));p.regions.push(r);
    }
    return p;
  }
  if(kind==='tension-hole'){
    // Finite plate clamped at the left edge, uniform traction at the right,
    // all remaining edges (including the bore) traction-free. This illustrates
    // stress concentration, not an exact infinite-plate Kirsch benchmark.
    const p=example('tension'),outer=p.regions[0];
    p.title='Zugplatte mit Bohrung – 1 MPa Flächenlast';
    p.refinement=3;p.meshing.strategy='geometry';outer.name='Aluminiumplatte';
    outer.boundaries.mechanics=outer.points.map(()=>defaultBoundary('mechanics'));
    outer.boundaries.mechanics[3]={type:'fixed',x:0,y:0,value:0};
    outer.boundaries.mechanics[1]={type:'traction',x:1e6,y:0,value:0};
    const bore=Array.from({length:32},(_,i)=>[.05+.005*Math.cos(i*Math.PI/16),.03+.005*Math.sin(i*Math.PI/16)]);
    p.regions.push(region('bore','Bohrung Ø 10 mm','void',bore));return p;
  }
  if(kind==='rounded-electrodes'){
    const p=example('electrodes');p.title='Abgerundete Leiter – 1 kV, Radius 2 mm';
    for(let i=1;i<p.regions.length;i++){const old=p.regions[i],r=region(old.id,old.name,old.role,roundedRectangle(old.points[0][0],old.points[0][1],.01,.02,.002));r.conductor={...old.conductor};r.boundaries.electrostatic=r.points.map(()=>({type:'value',value:r.conductor.potential}));p.regions[i]=r;}return p;
  }
  const outer=region('domain','Rechengebiet','domain',[[0,0],[.1,0],[.1,.06],[0,.06]]);
  outer.boundaries.heat[1]={type:'value',value:20};outer.boundaries.heat[3]={type:'value',value:100};
  outer.boundaries.electrostatic[1]={type:'value',value:0};outer.boundaries.electrostatic[3]={type:'value',value:100};
  const p={format:FORMAT,version:4,units:{...defaultUnits},electrostatic:{outer:'insulated'},title:'Homogenes elektrisches Feld – 100 V',mode:'electrostatic',depth:.01,refinement:3,meshing:{mode:'quality',size:0,minAngle:20,local:[],strategy:'legacy',adaptive:defaultAdaptiveSettings()},edgeGroups:[],mechanics:{assumption:'plane-stress',order:2},flow:{density:1.2,viscosity:1.8e-5,model:'navier-stokes',analysis:'stationary',referenceKind:'auto',referenceLength:.01,referenceSpeed:'mean',duration:1,timeStep:.01,adaptive:true,ramp:0,initial:'rest'},regions:[outer]};
  if(kind==='inclusion') {
    p.title='Dielektrischer Einschluss – εr = 4';
    const r=region('insert','Innenmaterial','material',[[.035,.015],[.065,.015],[.065,.045],[.035,.045]]);r.epsilonR=4;r.k=10;p.regions.push(r);
  }
  if(kind==='convection') {
    p.mode='heat';p.title='Platte mit Wärmeübergang';outer.k=2;
    outer.boundaries.heat[1]={type:'convection',value:25,ambient:20};
  }
  if(kind==='hole') {
    p.title='Isolierender Ausschnitt im elektrischen Feld';
    p.regions.push(region('cutout','Ausschnitt','void',Array.from({length:24},(_,i)=>[.05+.012*Math.cos(2*Math.PI*i/24),.03+.012*Math.sin(2*Math.PI*i/24)])));
  }
  if(kind==='tension'){
    p.mode='mechanics';p.title='Zugplatte · 1 MPa Flächenlast';
    outer.boundaries.mechanics[3]={type:'roller-x',x:0,y:0,value:0};outer.boundaries.mechanics[0]={type:'roller-y',x:0,y:0,value:0};outer.boundaries.mechanics[1]={type:'traction',x:1e6,y:0,value:0};
  }
  if(kind==='channel'||kind==='obstacle'){
    p.units.velocity='mm/s';p.units.viscosity='µPa·s';p.mode='flow';p.title=kind==='channel'?'Laminare Kanalströmung – langsamer Referenzfall':'Zylinderumströmung – langsamer Referenzfall (Re < 1)';p.refinement=2;
    outer.points=[[0,0],[.1,0],[.1,.02],[0,.02]];
    outer.boundaries.flow[3]={type:'inlet',x:.002,y:0,value:0,profile:'parabolic'};outer.boundaries.flow[1]={type:'outlet',value:0,x:0,y:0,profile:'constant'};
    if(kind==='obstacle'){p.refinement=1;p.regions.push(region('obstacle','Festes Hindernis','void',Array.from({length:16},(_,i)=>[.04+.003*Math.cos(i*Math.PI/8),.01+.003*Math.sin(i*Math.PI/8)])));}
  }
  if(kind==='electrodes'){p.title='Elektrode und Erdung – 1 kV';p.regions[0].points=[[0,0],[.12,0],[.12,.08],[0,.08]];outer.boundaries.electrostatic=outer.points.map(()=>insulated());for(const [id,x,V] of [['electrode',.03,1000],['ground',.08,0]]){const r=region(id,id==='ground'?'Erdung':'Elektrode','void',[[x,.03],[x+.01,.03],[x+.01,.05],[x,.05]]);r.conductor={kind:id==='ground'?'ground':'voltage',potential:V,charge:0};r.boundaries.electrostatic=r.points.map(()=>({type:'value',value:V}));p.regions.push(r);}}
  if(kind==='cavity'){p.units.length='m';p.units.viscosity='mPa·s';p.mode='flow';p.title='Deckelgetriebene Kavität – Re 1000';p.refinement=2;outer.points=[[0,0],[1,0],[1,1],[0,1]];outer.boundaries.flow=outer.points.map(()=>defaultBoundary('flow'));outer.boundaries.flow[2]={type:'inlet',x:1,y:0,value:0,profile:'constant'};p.flow={...p.flow,density:1,viscosity:.001,referenceKind:'custom',referenceLength:1};}
  if(kind==='vortex'){const base=example('obstacle');base.title='Zeitabhängige Hindernisumströmung – Re 100';base.regions[0].boundaries.flow[3].x=.375;base.regions[1].points=base.regions[1].points.map(([x,y])=>[x,y-.0003]);base.flow={...base.flow,analysis:'transient',duration:.3,timeStep:.002,ramp:.03};return base;}
  p.visualization=defaultVisualization();p.measurements=[];return p;
}
export function readProject(text) {
  if(text.length>2000000)throw new Error('Projektdatei ist größer als 2 MB.');
  let p;try{p=JSON.parse(text);}catch{throw new Error('Keine gültige JSON-Projektdatei.');}
  if(p?.format!==FORMAT||![1,2,3,4].includes(p.version))throw new Error('Unbekanntes Projektformat oder unbekannte Version.');
  if(!Object.hasOwn(modes,p.mode))throw new Error('Unbekanntes Physikmodul.');
  if(!Array.isArray(p.regions)||p.regions.length<1||p.regions.length>20)throw new Error('Es werden 1 bis 20 Bereiche unterstützt.');
  // Whitelist the schema; never retain executable markup or unrecognized settings.
  const clean={format:FORMAT,version:2,title:String(p.title||'2D-Projekt').slice(0,120),mode:p.mode,depth:p.depth,refinement:p.refinement,mechanics:{assumption:p.mechanics?.assumption??'plane-stress'},flow:{density:p.flow?.density??1.2,viscosity:p.flow?.viscosity??1.8e-5,model:p.flow?.model??'navier-stokes'},regions:p.regions.map(r=>{
    if(!Array.isArray(r.points)||r.points.length<3||r.points.length>400)throw new Error('Jede Kontur benötigt 3 bis 400 Punkte.');
    if(r.points.some(a=>!Array.isArray(a)||a.length!==2))throw new Error('Konturpunkte benötigen genau zwei Koordinaten.');
    const out=region(String(r.id),String(r.name||'Bereich').slice(0,80),r.role,r.points.map(a=>Array.isArray(a)?[a[0],a[1]]:[]));
    if(r.conductor)out.conductor={kind:r.conductor.kind,potential:r.conductor.potential??0,charge:r.conductor.charge??0};out.k=r.k;out.epsilonR=r.epsilonR;out.source={heat:r.source?.heat,electrostatic:r.source?.electrostatic};
    out.young=r.young??70e9;out.poisson=r.poisson??.3;out.bodyX=r.bodyX??0;out.bodyY=r.bodyY??0;
    for(const mode of Object.keys(modes)) {
      if(p.version===1&&['mechanics','flow'].includes(mode))continue;
      if(!Array.isArray(r.boundaries?.[mode])||r.boundaries[mode].length!==out.points.length)throw new Error('Randbedingungen passen nicht zur Kontur.');
      out.boundaries[mode]=r.boundaries[mode].map(b=>({type:b?.type,value:b?.value??0,ambient:b?.ambient??20,x:b?.x??0,y:b?.y??0,profile:b?.profile??'constant'}));
    }
    return out;
  })};
  clean.version=4;clean.units={...defaultUnits,...p.units};checkUnits(clean.units);clean.electrostatic={outer:p.electrostatic?.outer??'insulated',farLength:p.electrostatic?.farLength??0,ambient:p.electrostatic?.ambient??0};Object.assign(clean.flow,{analysis:p.flow?.analysis??'stationary',referenceKind:p.flow?.referenceKind??'auto',referenceBody:String(p.flow?.referenceBody??''),referenceLength:p.flow?.referenceLength??.01,referenceSpeed:p.flow?.referenceSpeed??'mean',duration:p.flow?.duration??1,timeStep:p.flow?.timeStep??.01,adaptive:p.flow?.adaptive!==false,ramp:p.flow?.ramp??0,initial:p.flow?.initial??'rest'});clean.mechanics.order=p.version<3?1:(p.mechanics?.order??2);
  const refs=list=>{if(!Array.isArray(list)||list.length>800)throw new Error('Ungültige Kantenliste.');return list.map(e=>{if(typeof e.region!=='string'||!Number.isInteger(e.edge)||e.edge<0||e.edge>=400)throw new Error('Ungültige Kantenreferenz.');const ref={region:e.region,edge:e.edge};if(e.from||e.to){for(const key of ['from','to']){if(!Array.isArray(e[key])||e[key].length!==2||e[key].some(v=>!Number.isFinite(v)))throw new Error('Ungültige Gruppenkontur.');ref[key]=e[key].slice();}}return ref;});};
  if(p.version<3){clean.meshing={mode:'uniform',size:0,minAngle:20,local:[],strategy:'legacy',adaptive:defaultAdaptiveSettings()};clean.edgeGroups=[];}
  else {const m=p.meshing??{};clean.meshing={mode:m.mode??'quality',size:m.size??0,minAngle:m.minAngle??20,local:[],...meshingStrategy(m,p.mode)};
    if(!Array.isArray(m.local??[])||(m.local??[]).length>40)throw new Error('Höchstens 40 lokale Netzregeln.');
    clean.meshing.local=(m.local??[]).map(r=>({id:String(r.id??'').slice(0,80),size:r.size,distance:r.distance,...(r.region?{region:String(r.region)}:{edges:refs(r.edges)})}));
    if(!Array.isArray(p.edgeGroups??[])||(p.edgeGroups??[]).length>40)throw new Error('Höchstens 40 Kantengruppen.');
    clean.edgeGroups=(p.edgeGroups??[]).map(g=>({id:String(g.id??'').slice(0,80),name:String(g.name??'Gruppe').slice(0,80),edges:refs(g.edges)}));
  }
  const v=p.visualization??defaultVisualization();clean.visualization={contours:v.contours!==false,contourSpacing:v.contourSpacing??0,contourOffset:v.contourOffset??0,lines:v.lines!==false,lineSpacing:v.lineSpacing??0};
  for(const name of ['contourSpacing','lineSpacing'])if(!Number.isFinite(clean.visualization[name])||clean.visualization[name]<0)throw new Error('Ungültiger Linienabstand.');if(!Number.isFinite(clean.visualization.contourOffset))throw new Error('Ungültiger Potentialversatz.');
  clean.measurements=validateMeasurements(p.measurements??[]);
  return clean;
}
