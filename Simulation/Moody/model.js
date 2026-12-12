// Darcy friction factor, SI internally. No network or AI computation.
export const G=9.80665;
export const defaults={D:.025,L:10,e:.000045,Q:1/3600,rho:998.2,mu:.001002,z:0,K:0};
function checkFriction(Re,rr){
  if(!(Re>0)||!Number.isFinite(Re)||!(rr>=0&&rr<=.05))throw Error('Re > 0 und 0 ≤ ε/D ≤ 0,05 erforderlich.');
}
// Below Re 4000 this is a model extrapolation, not a transition prediction.
export function colebrook(Re,rr){
  checkFriction(Re,rr);let lo=.000001,hi=.2;for(let i=0;i<70;i++){const f=(lo+hi)/2,F=1/Math.sqrt(f)+2*Math.log10(rr/3.7+2.51/(Re*Math.sqrt(f)));if(F>0)lo=f;else hi=f;}return(lo+hi)/2;
}
export function transitionRange(Re,rr){
  checkFriction(Re,rr);return Re>2300&&Re<4000?{laminar:64/Re,turbulent:colebrook(Re,rr)}:null;
}
export function friction(Re,rr){
  checkFriction(Re,rr);
  if(Re<=2300)return 64/Re;
  if(Re>=4000)return colebrook(Re,rr);
  const t=(Re-2300)/1700,s=t*t*(3-2*t);
  return(1-s)*64/Re+s*colebrook(Re,rr);
}
export function validate(p){
  for(const key of ['D','rho','mu'])if(!(p[key]>0&&Number.isFinite(p[key])))throw Error(`${key}: positiver endlicher Wert erforderlich.`);
  for(const key of ['L','e','Q','K'])if(!(p[key]>=0&&Number.isFinite(p[key])))throw Error(`${key}: nichtnegativer endlicher Wert erforderlich.`);
  if(!Number.isFinite(p.z))throw Error('Höhendifferenz muss endlich sein.');
  if(p.D<.0001||p.D>10)throw Error('Innendurchmesser muss zwischen 0,1 mm und 10 m liegen.');
  if(p.e/p.D>.05)throw Error('Relative Rauheit ε/D über 0,05: außerhalb des Modellbereichs.');
}
export function calculate(p){
  validate(p);const v=4*p.Q/(Math.PI*p.D**2),Re=p.rho*v*p.D/p.mu,rr=p.e/p.D;
  const f=Re?friction(Re,rr):0,dynamic=p.rho*v*v/2,pipe=f*p.L/p.D*dynamic,minor=p.K*dynamic,staticP=p.rho*G*p.z,loss=pipe+minor,total=loss+staticP;
  const transition=Re?transitionRange(Re,rr):null;
  if(transition){transition.laminarLoss=transition.laminar*p.L/p.D*dynamic+minor;transition.turbulentLoss=transition.turbulent*p.L/p.D*dynamic+minor;}
  if(![v,Re,pipe,minor,total].every(Number.isFinite))throw Error('Zahlenbereich überschritten.');
  return{...p,v,Re,rr,f,pipe,minor,staticP,loss,total,transition,gradient:p.L?pipe/p.L:0,head:loss/(p.rho*G),power:loss*p.Q,regime:Re===0?'Ruhe':Re<=2300?'Laminar':Re<4000?'Übergang':'Turbulent'};
}
export function solve(p,target,budget){
  if(target==='pressure')return calculate(p);
  if(!Number.isFinite(budget))throw Error('Druckbudget muss endlich sein.');
  const available=budget-p.rho*G*p.z;
  if(available<0)throw Error('Druckbudget liegt unter dem hydrostatischen Anteil. Vorwärtsströmung ist damit nicht auslegbar.');
  if(target==='length'){
    const r=calculate({...p,L:1});if(!r.Q)throw Error('Für die Längenauslegung ist ein positiver Volumenstrom erforderlich.');
    if(available<r.minor)throw Error('Einzelverluste überschreiten bereits das Druckbudget.');
    return calculate({...p,L:(available-r.minor)/r.pipe});
  }
  if(target==='diameter'&&(!(p.Q>0)||available<=0))throw Error('Durchmesserauslegung braucht positiven Durchfluss und verfügbaren Verlustdruck.');
  if(target==='flow'&&available===0)return calculate({...p,Q:0});
  const key=target==='flow'?'Q':'D';if(!['flow','diameter'].includes(target))throw Error('Unbekannte Zielgröße.');
  let lo=key==='Q'?0:Math.max(.0001,p.e/.05),hi=key==='Q'?Math.max(p.Q,1e-8):10;
  const residual=x=>calculate({...p,[key]:x}).total-budget;
  if(key==='Q'){for(let i=0;i<60&&residual(hi)<0;i++)hi*=2;}
  let a=residual(lo),b=residual(hi);
  if(a*b>0)throw Error('Keine Lösung im unterstützten Bereich (D: 0,1 mm–10 m).');
  for(let i=0;i<90;i++){const mid=(lo+hi)/2,c=residual(mid);if(a*c<=0){hi=mid;b=c;}else{lo=mid;a=c;}}
  return calculate({...p,[key]:(lo+hi)/2});
}
export function sweep(p,key,min,max,n=100){return Array.from({length:n},(_,i)=>{const x=min*(max/min)**(i/(n-1));try{return{x,r:calculate({...p,[key]:x})};}catch{return{x,r:null};}});}
export function roughnessBand(p,percent){return[calculate({...p,e:p.e*(1-percent/100)}),calculate({...p,e:Math.min(p.D*.05,p.e*(1+percent/100))})];}
