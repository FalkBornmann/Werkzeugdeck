export const MAX_MEASUREMENTS=40;
export const MAX_PROFILE_SAMPLES=401;
export const DEFAULT_PROFILE_SAMPLES=101;

/** Whitelist the optional project metadata, never copy user supplied markup or results. */
export function validateMeasurements(records=[]){
  if(!Array.isArray(records)||records.length>MAX_MEASUREMENTS)throw new Error(`Höchstens ${MAX_MEASUREMENTS} Messpunkte und Schnittlinien.`);
  const ids=new Set(),point=(v)=>{
    if(!Array.isArray(v)||v.length!==2||v.some(x=>typeof x!=='number'||!Number.isFinite(x)||Math.abs(x)>1e6))throw new Error('Messpunkt benötigt zwei endliche Koordinaten in Metern.');
    return v.slice();
  };
  return records.map(r=>{
    if(!r||typeof r.id!=='string'||!/^[-_a-zA-Z0-9]{1,80}$/.test(r.id)||ids.has(r.id))throw new Error('Ungültige oder doppelte Messungs-ID.');
    ids.add(r.id);
    if(!['point','line'].includes(r.kind))throw new Error('Messgeometrie muss ein Punkt oder eine Schnittlinie sein.');
    const name=typeof r.name==='string'?r.name.trim().slice(0,80):'';
    const out={id:r.id,name:name||(r.kind==='point'?'Messpunkt':'Schnittlinie'),kind:r.kind,a:point(r.a)};
    if(r.kind==='line'){
      out.b=point(r.b);const length=Math.hypot(out.b[0]-out.a[0],out.b[1]-out.a[1]);
      if(!(length>0))throw new Error('Die Endpunkte einer Schnittlinie müssen verschieden sein.');
      const count=r.samples??DEFAULT_PROFILE_SAMPLES;
      if(!Number.isInteger(count)||count<2||count>MAX_PROFILE_SAMPLES)throw new Error(`Je Schnittlinie sind 2 bis ${MAX_PROFILE_SAMPLES} gleichmäßig verteilte Proben zulässig.`);
      out.samples=count;
    }
    return out;
  });
}
