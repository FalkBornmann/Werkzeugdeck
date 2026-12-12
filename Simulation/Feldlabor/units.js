export const unitOptions={length:{mm:.001,cm:.01,m:1},velocity:{'mm/s':.001,'cm/s':.01,'m/s':1},pressure:{mPa:.001,Pa:1,kPa:1000},viscosity:{'µPa·s':1e-6,'mPa·s':.001,'Pa·s':1},time:{ms:.001,s:1,min:60},potential:{V:1,kV:1000}};
export const defaultUnits={length:'mm',velocity:'m/s',pressure:'Pa',viscosity:'Pa·s',time:'s',potential:'V'};
export const unitName=(p,kind)=>p.units?.[kind]??defaultUnits[kind];
export const unitFactor=(p,kind)=>unitOptions[kind][unitName(p,kind)];
export const fromSI=(p,kind,v)=>v/unitFactor(p,kind);
export const toSI=(p,kind,v)=>v*unitFactor(p,kind);
export function checkUnits(units){for(const [kind,value] of Object.entries(units||{}))if(!unitOptions[kind]||!Object.hasOwn(unitOptions[kind],value))throw new Error('Unbekannte Einheit: '+kind);}
