import{friction,calculate,sweep}from'./model.js';
export const colors=['#b84c27','#2c668f','#7d4e8d','#28785b','#8b641e'];
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=(n,d=3)=>Number.isFinite(n)?n.toLocaleString('de-DE',{maximumSignificantDigits:d}):'—';
function chart({title,xLabel,yLabel,xmin,xmax,ymin,ymax,logX=false,logY=false,height=500,note=''}){
  const W=960,H=height,l=90,r=110,t=60,b=150,w=W-l-r,h=H-t-b;
  const transform=(v,lo,hi,log)=>log?Math.log(v/lo)/Math.log(hi/lo):(v-lo)/(hi-lo),X=x=>l+w*transform(x,xmin,xmax,logX),Y=y=>t+h*(1-transform(y,ymin,ymax,logY));
  const clip='plot-'+title.replace(/[^a-zA-Z]/g,'');
  let out=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><rect width="${W}" height="${H}" fill="white"/><text x="24" y="28" font-size="20" font-weight="700" fill="#243e50">${esc(title)}</text><defs><clipPath id="${clip}"><rect x="${l}" y="${t}" width="${w}" height="${h}"/></clipPath></defs>`;
  const ticks=(lo,hi,log)=>{if(!log)return Array.from({length:6},(_,i)=>lo+(hi-lo)*i/5);const a=[];for(let e=Math.floor(Math.log10(lo));e<=Math.ceil(Math.log10(hi));e++)for(const m of[1,2,5]){const v=m*10**e;if(v>=lo*.999&&v<=hi*1.001)a.push(v);}return a;};
  for(const v of ticks(xmin,xmax,logX))out+=`<path d="M${X(v)} ${t}V${t+h}" stroke="#dde4e8"/><text x="${X(v)}" y="${t+h+25}" text-anchor="middle" fill="#526573" font-size="13">${esc(fmt(v))}</text>`;
  for(const v of ticks(ymin,ymax,logY))out+=`<path d="M${l} ${Y(v)}H${l+w}" stroke="#dde4e8"/><text x="${l-10}" y="${Y(v)+5}" text-anchor="end" fill="#526573" font-size="13">${esc(fmt(v))}</text>`;
  out+=`<path d="M${l} ${t}V${t+h}H${l+w}" fill="none" stroke="#526573"/><text x="${l+w/2}" y="${H-95}" text-anchor="middle" font-size="15">${esc(xLabel)}</text><text x="23" y="${t+h/2}" transform="rotate(-90 23 ${t+h/2})" text-anchor="middle" font-size="15">${esc(yLabel)}</text>`;
  return{X,Y,l,t,w,h,add:s=>{out+=s;},path:(pts,color,dash='',width=2)=>{let d='',open=false;for(const p of pts){if(!p||!p.every(Number.isFinite)||logY&&p[1]<=0){open=false;continue;}d+=`${open?'L':'M'}${X(p[0]).toFixed(2)},${Y(p[1]).toFixed(2)}`;open=true;}out+=`<path clip-path="url(#${clip})" d="${d}" stroke="${color}" fill="none" stroke-width="${width}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`;},finish:()=>out+`<text x="24" y="${H-15}" font-size="12" fill="#526573">Werkzeugdeck · ${esc(note)}</text></svg>`};
}
function legend(c,entries,y){entries.forEach((v,i)=>c.add(`<circle cx="${100+(i%3)*270}" cy="${y+Math.floor(i/3)*20}" r="5" fill="${v.color}"/><text x="${112+(i%3)*270}" y="${y+5+Math.floor(i/3)*20}" font-size="12">${esc(v.name.slice(0,30))}</text>`));}
export function moody(current,cases,zoom=0){
  const center=Math.log10(current?.Re||1e5),span=6/2**zoom;let low=Math.max(2,Math.min(8-span,center-span/2));
  const xmin=10**low,xmax=10**(low+span),ymin=.005,ymax=.7;
  const c=chart({title:'Moody-Diagramm · Darcy-Reibungsbeiwert',xLabel:'Reynolds-Zahl Re (−)',yLabel:'Darcy-Reibungsbeiwert λ (−)',xmin,xmax,ymin,ymax,logX:true,logY:true,height:570,note:'Kreisrohr · Übergang 2300–4000: gewählte Näherung'});
  const a=Math.max(xmin,2300),b=Math.min(xmax,4000);if(b>a)c.add(`<rect x="${c.X(a)}" y="${c.t}" width="${c.X(b)-c.X(a)}" height="${c.h}" fill="#f4d28c" opacity=".4"/>`);
  const rough=[0,.00001,.0001,.0005,.001,.002,.005,.01,.02,.05];
  for(const rr of rough){const pts=Array.from({length:160},(_,i)=>{const re=4000*(1e8/4000)**(i/159);return[re,friction(re,rr)];});c.path(pts,rr===0?'#344e5b':'#9aadb8','',rr===0?2.5:1.2);c.add(`<text x="${c.l+c.w+9}" y="${c.Y(friction(xmax,rr))+4}" font-size="11" fill="#526573">${rr===0?'glatt':fmt(rr)}</text>`);}
  c.add(`<text x="${c.l+c.w+9}" y="${c.t-12}" font-size="12">ε/D</text>`);
  c.path([[100,.64],[2300,64/2300]],'#28785b','',3);
  if(current&&current.rr>=0){const points=Array.from({length:220},(_,i)=>{const re=xmin*(xmax/xmin)**(i/219);return[re,friction(re,current.rr)];});c.path(points,colors[0],'',3);}
  const all=[...(current?[{...current,name:'Aktuell',color:colors[0]}]:[]),...cases.map((v,i)=>({...v.r,name:v.name,color:colors[i+1]}))];
  for(const p of all)if(p.Re>=xmin&&p.Re<=xmax&&p.f>=ymin&&p.f<=ymax){if(p===all[0])c.add(`<path d="M${c.l} ${c.Y(p.f)}H${c.X(p.Re)}V${c.t+c.h}" stroke="${p.color}" fill="none" stroke-dasharray="4 4"/>`);c.add(`<circle cx="${c.X(p.Re)}" cy="${c.Y(p.f)}" r="6" fill="${p.color}" stroke="white" stroke-width="2"><title>${esc(p.name)}: Re ${fmt(p.Re)}, λ ${fmt(p.f)}</title></circle>`);}
  legend(c,all.map(p=>({name:p.name,color:p.color})),510);return c.finish();
}
export function parameter(current,cases,key){
  const entries=[{name:'Aktuell',r:current,color:colors[0]},...cases.filter(v=>v.type==='pipe').map((v,i)=>({...v,color:colors[i+1]}))];
  const base=key==='Q'?Math.max(current.Q,1e-8):current.D,min=Math.max(key==='D'?.0001:1e-10,base/3),max=key==='D'?Math.min(10,base*3):base*3;
  const series=entries.map(e=>({...e,data:sweep(e.r,key,min,max,110)})),ys=series.flatMap(e=>e.data.filter(p=>p.r&&p.r.loss>0).map(p=>p.r.loss/1e5)),ymax=Math.max(.000001,...ys)*1.15;
  const factor=key==='Q'?3600:1000,c=chart({title:key==='Q'?'Druckverlust bei verändertem Durchfluss':'Druckverlust bei verändertem Innendurchmesser',xLabel:key==='Q'?'Volumenstrom Q (m³/h)':'Innendurchmesser D (mm)',yLabel:'Strömungsverlust Δp (bar)',xmin:min*factor,xmax:max*factor,ymin:0,ymax,logX:true,height:450,note:'Stationäre Parameterstudie · kein Zeitverlauf'});
  for(const e of series){for(const transition of[false,true])c.path(e.data.map(p=>p.r&&((p.r.regime==='Übergang')===transition)?[p.x*factor,p.r.loss/1e5]:null),e.color,transition?'5 4':'',2.5);}
  for(const e of entries){const x=e.r[key]*factor;if(x>=min*factor&&x<=max*factor)c.add(`<circle cx="${c.X(x)}" cy="${c.Y(e.r.loss/1e5)}" r="5" fill="${e.color}" stroke="white"/>`);}
  legend(c,entries,390);return c.finish();
}
export function profile(r){
  const end=-(r.pipe+r.staticP)/1e5,total=-r.total/1e5,lo=Math.min(0,end,total),hi=Math.max(0,end,total),pad=Math.max(.00001,(hi-lo)*.15);
  const c=chart({title:'Relativer Druck entlang der Leitung',xLabel:'Rohrlänge x (m)',yLabel:'Relativdruck zum Einlass (bar)',xmin:0,xmax:r.L||1,ymin:lo-pad,ymax:hi+pad,height:360,note:`D ${fmt(r.D*1000)} mm · Q ${fmt(r.Q*3600)} m³/h · Δz ${fmt(r.z)} m`});
  c.path([[0,0],[r.L,end],[r.L,total]],colors[0],'',3);return c.finish();
}
export function svgWithContext(svg,context){return svg.replace('</svg>',`<desc>${esc(context)}</desc></svg>`);}
export async function saveGraphic(svg,type,name){
  let blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});
  if(type==='png'){const url=URL.createObjectURL(blob);try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=img.height*1920/img.width;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG konnte nicht erzeugt werden.')),'image/png'));}finally{URL.revokeObjectURL(url);}}
  download(blob,`${name}.${type}`);
}
export function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);}
