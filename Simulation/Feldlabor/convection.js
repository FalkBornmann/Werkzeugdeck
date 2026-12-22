// Engineering estimate of external natural convection, not a flow solver.
// All lengths/transport properties are SI; boundary temperatures use °C.
// Churchill & Chu (1975), doi:10.1016/0017-9310(75)90243-4, equation (9).
// Air property fits: COMSOL 6.3, Sutherland's Law, tables 5-2/5-3.
import {eligible as eligibleEdge,selectedRefs} from './selection.js';

export const airPressure=101325;
export const convectionSources=Object.freeze({
  churchillChu:'https://doi.org/10.1016/0017-9310(75)90243-4',
  textbook:'https://ahtt.mit.edu/',
  properties:'https://doc.comsol.com/6.3/doc/com.comsol.help.cfd/cfd_ug_fluidflow_high_mach.08.43.html'
});

function finite(v,label){if(!Number.isFinite(v))throw new Error(`${label}: endliche Zahl erforderlich.`);return v;}
function positive(v,label){if(finite(v,label)<=0)throw new Error(`${label}: positiver Wert erforderlich.`);return v;}

export function airAtFilmTemperature(T){
  finite(T,'Filmtemperatur');
  if(T<250||T>400)throw new Error('Filmtemperatur außerhalb des hier unterstützten Bereichs von 250–400 K.');
  const rho=airPressure/(287.05*T),cp=1007,beta=1/T;
  const mu=1.716e-5*(T/273)**1.5*(273+111)/(T+111);
  const k=.0241*(T/273)**1.5*(273+194)/(T+194);
  return {rho,cp,beta,mu,k,nu:mu/rho,alpha:k/(rho*cp),pressure:airPressure};
}

export function verticalPlateConvection({height,surfaceTemperature,ambientTemperature}){
  positive(height,'Charakteristische vertikale Höhe L');
  const Ts=finite(surfaceTemperature,'Oberflächentemperatur')+273.15,Ta=finite(ambientTemperature,'Umgebungstemperatur')+273.15;
  if(!(Ts>0&&Ta>0))throw new Error('Beide absoluten Temperaturen müssen größer als 0 K sein.');
  const deltaT=Ts-Ta,filmTemperature=Ts/2+Ta/2;
  if(deltaT===0)throw new Error('Ohne Temperaturdifferenz gibt es keinen thermischen Auftrieb. Für diesen Zustand wird hier kein freier Konvektionskoeffizient bestimmt; h = 0 wäre keine allgemeingültige Randbedingung.');
  const air=airAtFilmTemperature(filmTemperature),Gr=9.81*air.beta*Math.abs(deltaT)*height**3/air.nu**2,Pr=air.nu/air.alpha,Ra=Gr*Pr;
  // Deliberately conservative tool domain, not a claimed mathematical limit
  // of the original full-range Churchill–Chu equation.
  if(!Number.isFinite(Ra)||Ra<.1||Ra>1e12)throw new Error('Rayleigh-Zahl außerhalb des hier verwendeten Bereichs 0,1 ≤ Ra ≤ 10¹².');
  const Nu=(.825+.387*Ra**(1/6)/(1+(.492/Pr)**(9/16))**(8/27))**2;
  const h=positive(Nu*air.k/height,'Wärmeübergangskoeffizient'),qOut=finite(h*deltaT,'Wärmestromdichte');
  const warnings=[];
  if(Math.abs(deltaT)/filmTemperature>.1)warnings.push('Große relative Temperaturdifferenz |ΔT|/Tf > 0,1: Stoffwerte bei nur einer Filmtemperatur und die angenäherte Dichtebehandlung sind möglicherweise nicht ausreichend genau.');
  return {height,surfaceTemperature,ambientTemperature,filmTemperature,deltaT,relativeDeltaT:Math.abs(deltaT)/filmTemperature,...air,Gr,Pr,Ra,Nu,h,qOut,warnings};
}

// No inference of physical gravity or geometry from an arbitrary drawn edge.
// A single vertical segment can be offered as a height suggestion only.
export function inspectConvectionEdges(p,selection){
  const invalid={eligible:false,refs:[],suggestedHeight:null};
  if(p?.mode!=='heat'||!Array.isArray(p.regions))return invalid;
  const refs=selection instanceof Set?selectedRefs(p,selection):Array.isArray(selection)?selection.filter(ref=>ref&&eligibleEdge(p,ref)):[];
  if(!refs.length||refs.length!==(selection instanceof Set?selection.size:selection?.length))return invalid;
  let suggestedHeight=null;
  for(const ref of refs){
    const r=p.regions.find(r=>r.id===ref.region),a=r?.points?.[ref.edge],b=r?.points?.[(ref.edge+1)%r.points.length];
    if(!Array.isArray(a)||!Array.isArray(b)||a.length!==2||b.length!==2||![...a,...b].every(Number.isFinite))return invalid;
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    if(!(Number.isFinite(length)&&length>0))return invalid;
    if(refs.length===1&&Math.abs(dx)<=length*1e-8)suggestedHeight=Math.abs(dy);
  }
  return {eligible:true,refs,suggestedHeight};
}

// Analytic 1D reference (not a touching-contour FEM geometry generator).
// Null h means a prescribed surface temperature, not an insulated surface.
// Positive q points from left to right, resistances are area-specific.
export function planarWallReference({layers,leftTemperature,rightTemperature,hLeft=null,hRight=null}){
  if(!Array.isArray(layers)||!layers.length||layers.length>1000)throw new Error('Eine bis 1000 ebene Schichten erforderlich.');
  finite(leftTemperature,'Linke Temperatur');finite(rightTemperature,'Rechte Temperatur');
  const layerResistances=layers.map((l,i)=>positive(positive(l.d,`Dicke ${i+1}`)/positive(l.k,`Wärmeleitfähigkeit ${i+1}`),`Schichtwiderstand ${i+1}`));
  const RLeft=hLeft===null?0:positive(1/positive(hLeft,'h links'),'Linker Filmwiderstand'),RRight=hRight===null?0:positive(1/positive(hRight,'h rechts'),'Rechter Filmwiderstand');
  const R=positive(RLeft+RRight+layerResistances.reduce((a,b)=>a+b,0),'Gesamtwärmewiderstand'),q=finite((leftTemperature-rightTemperature)/R,'Wärmestromdichte');
  let t=finite(leftTemperature-q*RLeft,'Linke Oberflächentemperatur');const temperatures=[t];
  for(const r of layerResistances){t=finite(t-q*r,'Grenzflächentemperatur');temperatures.push(t);}
  return {R,RLeft,RRight,layerResistances,U:positive(1/R,'Wärmedurchgangskoeffizient'),q,temperatures,surfaceLeft:temperatures[0],surfaceRight:temperatures.at(-1),interfaces:temperatures.slice(1,-1)};
}
