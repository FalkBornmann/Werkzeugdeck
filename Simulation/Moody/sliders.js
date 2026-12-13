// Display controls only: all physics continues to use the numeric input fields.
const steps=2000;
const transform=(v,s)=>s.scale==='log'?Math.log(v):s.scale==='zero-log'?Math.log1p(v/s.knee):s.scale==='signed-log'?Math.sign(v)*Math.log1p(Math.abs(v)/s.knee):v;
const inverse=(v,s)=>s.scale==='log'?Math.exp(v):s.scale==='zero-log'?s.knee*Math.expm1(v):s.scale==='signed-log'?Math.sign(v)*s.knee*Math.expm1(Math.abs(v)):v;
export function sliderValue(position,s){
  if(position<=0)return s.min;if(position>=steps)return s.max;
  return Number(inverse(transform(s.min,s)+(transform(s.max,s)-transform(s.min,s))*position/steps,s).toPrecision(6));
}
export function sliderPosition(value,s){return steps*(transform(value,s)-transform(s.min,s))/(transform(s.max,s)-transform(s.min,s));}
export function mountValueSliders({get,onInput}){
  const volume=()=>({m3h:1,lmin:60/3.6,ls:1/3.6}[get('flow-unit').value]);
  const specs=[
    {id:'rho',name:'Dichte',unit:'kg/m³',min:.1,max:20000,scale:'log',expand:true},
    {id:'mu',name:'Viskosität',unit:'mPa·s',min:.001,max:100000,scale:'log',expand:true},
    {id:'D',name:'Innendurchmesser',unit:'mm',min:.1,max:10000,scale:'log'},
    {id:'L',name:'Rohrlänge',unit:'m',min:0,max:10000,scale:'zero-log',knee:1,expand:true},
    {id:'flow',name:()=>get('flow-kind').value==='v'?'Mittlere Geschwindigkeit':'Volumenstrom',unit:()=>get('flow-kind').value==='v'?'m/s':({m3h:'m³/h',lmin:'L/min',ls:'L/s'}[get('flow-unit').value]),min:0,max:()=>get('flow-kind').value==='v'?100:10000*volume(),scale:'zero-log',knee:()=>get('flow-kind').value==='v'?.01:.01*volume(),expand:true},
    {id:'e',name:'Absolute Rauheit',unit:'mm',min:0,max:()=>Number(get('D').value)*.05,scale:'zero-log',knee:.0001},
    {id:'K',name:'Summe Verlustbeiwerte',unit:'',min:0,max:1000,scale:'zero-log',knee:1,expand:true},
    {id:'z',name:'Höhenanstieg',unit:'m',min:-1000,max:1000,scale:'signed-log',knee:1,expand:true},
    {id:'budget',name:'Verfügbarer Druckunterschied',unit:'bar',min:-1000,max:1000,scale:'signed-log',knee:.01,expand:true},
    {id:'uncertainty',name:'Abweichung der Rauheit',unit:'%',min:0,max:100,scale:'linear',integer:true},
    {id:'Re',name:'Reynolds-Zahl',unit:'',min:100,max:1e8,scale:'log'},
    {id:'rr',name:'Relative Rauheit',unit:'',min:0,max:.05,scale:'zero-log',knee:.000001}
  ];
  const resolve=s=>Object.fromEntries(Object.entries(s).map(([k,v])=>[k,typeof v==='function'?v():v]));
  const fmt=v=>v.toLocaleString('de-DE',{maximumSignificantDigits:6});
  const controls=specs.map(spec=>{
    const number=get(spec.id),box=document.createElement('span'),range=document.createElement('input'),hint=document.createElement('span');
    box.className='value-slider';range.type='range';range.id=spec.id+'-slider';range.min='0';range.max=String(steps);range.step='1';range.dataset.sliderFor=spec.id;
    hint.className='slider-scale';hint.id=range.id+'-scale';range.setAttribute('aria-describedby',hint.id);
    number.insertAdjacentElement('afterend',box);box.append(range,hint);
    let active;
    range.addEventListener('input',()=>{if(!active||range.disabled)return;let value=sliderValue(Number(range.value),active);if(active.integer)value=Math.round(value);number.value=String(value);onInput(number);});
    return{spec,number,range,hint,setActive:s=>{active=s;}};
  });
  function sync(){for(const c of controls){
    const s=resolve(c.spec),raw=c.number.value,value=raw.trim()===''?NaN:Number(raw);
    if(s.expand&&Number.isFinite(value)){
      if(s.scale==='signed-log'){const limit=Math.max(Math.abs(s.min),s.max,Math.abs(value));s.min=-limit;s.max=limit;}
      else if(value>0){s.max=Math.max(s.max,value);if(s.min>0)s.min=Math.min(s.min,value);}
    }
    const valid=Number.isFinite(value)&&Number.isFinite(s.max)&&s.max>s.min&&value>=s.min&&value<=s.max;
    c.range.disabled=c.number.disabled||!valid;c.range.setAttribute('aria-label',s.name+' Schieberegler'+(s.unit?' ('+s.unit+')':''));
    if(valid){c.range.value=String(sliderPosition(value,s));c.range.setAttribute('aria-valuetext',fmt(value)+(s.unit?' '+s.unit:''));}
    else c.range.setAttribute('aria-valuetext','Zahlenfeld prüfen');
    const scale=s.scale==='linear'?'linear':s.scale==='signed-log'?'logarithmisch um 0':'logarithmisch';
    c.hint.textContent=Number.isFinite(s.max)&&s.max>s.min?`${fmt(s.min)} … ${fmt(s.max)}${s.unit?' '+s.unit:''} · ${scale}`:'Zahlenfeld prüfen';c.setActive(s);
  }}
  return{sync};
}
