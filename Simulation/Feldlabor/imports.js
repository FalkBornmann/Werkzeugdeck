import {region,example} from './project.js';
import {signedArea,validateGeometry,bounds} from './geometry.js';
const nums=s=>(s.match(/[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g)||[]).map(Number);
const ring=(cx,cy,rx,ry)=>Array.from({length:48},(_,i)=>[cx+rx*Math.cos(i*Math.PI/24),cy+ry*Math.sin(i*Math.PI/24)]);
function close(points){if(points.length>1&&Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])<1e-10)points.pop();return points;}
function product(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];}
function transform(s='') {
  let m=[1,0,0,1,0,0],rest=s;
  for(const match of s.matchAll(/([a-zA-Z]+)\s*\(([^)]*)\)/g)) {
    rest=rest.replace(match[0],'');const v=nums(match[2]);let t;
    if(match[1]==='matrix'&&v.length===6)t=v;
    if(match[1]==='translate'&&v.length>=1&&v.length<=2)t=[1,0,0,1,v[0],v[1]||0];
    if(match[1]==='scale'&&v.length>=1&&v.length<=2)t=[v[0],0,0,v[1]??v[0],0,0];
    if(match[1]==='rotate'&&(v.length===1||v.length===3)){const a=v[0]*Math.PI/180;t=[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0];if(v.length===3)t=product(product([1,0,0,1,v[1],v[2]],t),[1,0,0,1,-v[1],-v[2]]);}
    if((match[1]==='skewX'||match[1]==='skewY')&&v.length===1)t=match[1]==='skewX'?[1,0,Math.tan(v[0]*Math.PI/180),1,0,0]:[1,Math.tan(v[0]*Math.PI/180),0,1,0,0];
    if(!t||t.some(x=>!Number.isFinite(x)))throw new Error('Nicht unterstützte SVG-Transformation.');m=product(m,t);
  }
  if(rest.trim().replaceAll(',',''))throw new Error('SVG-Transformation ist nicht lesbar.');return m;
}
function pathPoints(d,step) {
  // Sample each native SVG segment separately so straight corners are retained.
  // Only a new path containing the d attribute is created, never imported markup.
  if((d.match(/[mM]/g)||[]).length!==1||!/[zZ]\s*$/.test(d))throw new Error('SVG-Pfade müssen einzeln geschlossen sein. Zusammengesetzte Pfade vorher in einzelne Konturen zerlegen.');
  const tokens=d.match(/[a-df-zA-DF-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g)||[];
  const counts={m:2,l:2,h:1,v:1,c:6,s:4,q:4,t:2,a:7,z:0};let i=0,command='',prefix='',lastLength=0,points=[];
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  while(i<tokens.length){
    if(/^[a-zA-Z]$/.test(tokens[i]))command=tokens[i++];const low=command.toLowerCase(),count=counts[low];
    if(count===undefined||!command)throw new Error('SVG-Pfad enthält einen unbekannten Befehl.');
    const args=tokens.slice(i,i+count);if(args.length!==count||args.some(v=>!Number.isFinite(Number(v))))throw new Error('SVG-Pfad enthält ungültige Koordinaten.');i+=count;
    prefix+=`${command} ${args.join(' ')} `;path.setAttribute('d',prefix);const length=path.getTotalLength();
    if(!points.length){const pt=path.getPointAtLength(0);points.push([pt.x,pt.y]);}
    const curved=['c','s','q','t','a'].includes(low),steps=curved?Math.max(2,Math.ceil((length-lastLength)/step)):1;
    if(points.length+steps>400)throw new Error('SVG-Kurve benötigt mehr als 400 Punkte. Größeren Abtastschritt wählen oder Kontur vereinfachen.');
    if(length>lastLength)for(let j=1;j<=steps;j++){const pt=path.getPointAtLength(lastLength+(length-lastLength)*j/steps);points.push([pt.x,pt.y]);}lastLength=length;
    if(low==='m')command=command==='m'?'l':'L';if(low==='z'){command='';if(i<tokens.length)throw new Error('Mehrere Unterpfade werden nicht unterstützt.');}
  }
  return close(points);
}
export function readSVG(text,{step=2}={}) {
  if(!Number.isFinite(step)||step<=0)throw new Error('Positiver SVG-Abtastschritt erforderlich.');
  if(text.length>2000000||/<!DOCTYPE|<!ENTITY/i.test(text))throw new Error('SVG ist zu groß oder enthält nicht unterstützte Dokumentdefinitionen.');
  const doc=new DOMParser().parseFromString(text,'image/svg+xml');
  if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg')throw new Error('Keine gültige SVG-Datei.');
  const contours=[],warnings=[];let counter=0;
  function walk(node,m,hidden=false) {
    const tag=node.localName;
    if(['defs','clipPath','mask','metadata','title','desc','style'].includes(tag))return;
    if(['script','foreignObject','image','use','iframe'].includes(tag))throw new Error(`SVG-Element „${tag}“ wird nicht übernommen. Bitte reine Konturen exportieren.`);
    if(node.hasAttribute('style')&&/transform\s*:/i.test(node.getAttribute('style')))throw new Error('CSS-Transformationen bitte vor dem Import in SVG-Koordinaten umwandeln.');
    m=product(m,transform(node.getAttribute('transform')||''));
    hidden ||= node.getAttribute('display')==='none'||/display\s*:\s*none/.test(node.getAttribute('style')||'');if(hidden)return;
    const get=(name,def=0)=>{const s=node.getAttribute(name);if(s===null)return def;if(!/^[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?$/.test(s.trim()))throw new Error(`SVG: ${name} muss in Dateieinheiten angegeben sein (ohne %, mm oder px).`);return Number(s);};
    let ps;
    if(tag==='rect'){const x=get('x'),y=get('y'),w=get('width'),h=get('height');if(w<=0||h<=0)throw new Error('SVG-Rechteck benötigt positive Breite und Höhe.');if(get('rx')||get('ry'))throw new Error('Abgerundete Rechtecke vor dem Import in Pfade umwandeln.');ps=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];}
    if(tag==='circle'){if(get('r')<=0)throw new Error('SVG-Kreis benötigt einen positiven Radius.');ps=ring(get('cx'),get('cy'),get('r'),get('r'));}
    if(tag==='ellipse'){if(get('rx')<=0||get('ry')<=0)throw new Error('SVG-Ellipse benötigt positive Radien.');ps=ring(get('cx'),get('cy'),get('rx'),get('ry'));}
    if(tag==='polygon'||tag==='polyline'){const v=nums(node.getAttribute('points')||'');if(v.length%2)throw new Error('Ungerade Anzahl SVG-Koordinaten.');ps=Array.from({length:v.length/2},(_,i)=>v.slice(i*2,i*2+2));if(tag==='polyline'&&(ps.length<3||Math.hypot(ps[0][0]-ps.at(-1)[0],ps[0][1]-ps.at(-1)[1])>1e-8))throw new Error('Offene SVG-Linienzüge zuerst schließen.');ps=close(ps);}
    if(tag==='path')ps=pathPoints(node.getAttribute('d')||'',step);
    if(tag==='line')throw new Error('Einzelne SVG-Linien zuerst zu geschlossenen Pfaden verbinden.');
    if(tag==='text')warnings.push('SVG-Text wurde nicht als Geometrie übernommen.');
    if(tag==='svg'&&node!==doc.documentElement)throw new Error('Verschachtelte SVG-Ansichten bitte vor dem Import auflösen.');
    if(ps){contours.push({name:(node.getAttribute('id')||`Kontur ${++counter}`).slice(0,80),points:ps.map(([x,y])=>[m[0]*x+m[2]*y+m[4],-(m[1]*x+m[3]*y+m[5])])});}
    for(const child of node.children)walk(child,m,hidden);
  }
  walk(doc.documentElement,[1,0,0,1,0,0]);if(!contours.length)throw new Error('Keine unterstützten geschlossenen Konturen gefunden.');
  warnings.push('SVG-y-Achse wurde gespiegelt. Füllungen und Strichbreiten sind keine Material- oder Randbedingungen. Kreise und Kurven werden polygonal angenähert.');return {contours,warnings};
}
export function readDXF(text) {
  if(text.length>2000000||text.startsWith('AutoCAD Binary DXF'))throw new Error('Nur ASCII-DXF bis 2 MB wird unterstützt.');
  const lines=text.replace(/\r/g,'').split('\n'),pairs=[];for(let i=0;i<lines.length-1;i+=2)pairs.push([Number(lines[i].trim()),lines[i+1].trim()]);
  const contours=[],segments=[];let inEntities=false,entity=null;
  function flush() {
    if(!entity)return;const {type,data}=entity,get=(code,def=0)=>Number(data.find(p=>p[0]===code)?.[1]??def);
    if(type==='CIRCLE'){if(get(40)<=0)throw new Error('DXF-Kreis benötigt einen positiven Radius.');contours.push({name:`Kreis ${contours.length+1}`,points:ring(get(10),get(20),get(40),get(40))});}
    else if(type==='LWPOLYLINE') {
      if(!(get(70)&1))throw new Error('DXF enthält einen offenen Linienzug.');
      if(data.some(([c,v])=>c===42&&Number(v)!==0))throw new Error('DXF-Bogenstücke (Bulge) bitte vorher in Liniensegmente umwandeln.');
      const points=[];for(const [c,v] of data){if(c===10)points.push([Number(v),NaN]);if(c===20&&points.length)points.at(-1)[1]=Number(v);}
      contours.push({name:`Kontur ${contours.length+1}`,points:close(points)});
    }else if(type==='LINE')segments.push([[get(10),get(20)],[get(11),get(21)]]);
    else if(['ARC','SPLINE','POLYLINE','VERTEX','INSERT','ELLIPSE','3DFACE','SOLID'].includes(type))throw new Error(`DXF-Element ${type} wird noch nicht unterstützt. Als geschlossene LWPOLYLINE exportieren.`);
    if((type==='LINE'||type==='LWPOLYLINE'||type==='CIRCLE')&&data.some(([c,v])=>[30,31,38].includes(c)&&Math.abs(Number(v))>1e-9||c===210&&Math.abs(Number(v))>1e-9||c===220&&Math.abs(Number(v))>1e-9||c===230&&Math.abs(Number(v)-1)>1e-9))throw new Error('DXF-Geometrie muss in der XY-Ebene liegen.');
  }
  for(let i=0;i<pairs.length;i++) {
    const [code,value]=pairs[i];
    if(code===0&&value==='SECTION'&&pairs[i+1]?.[1]==='ENTITIES'){inEntities=true;i++;continue;}
    if(code===0&&value==='ENDSEC'){if(inEntities)flush();entity=null;inEntities=false;continue;}
    if(!inEntities)continue;if(code===0){flush();entity={type:value,data:[]};}else entity?.data.push([code,value]);
  }
  if(inEntities)flush();
  const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-8;
  while(segments.length){const ps=segments.shift().map(p=>p.slice());while(!near(ps[0],ps.at(-1))){const candidates=segments.map((s,i)=>({s,i})).filter(({s})=>near(s[0],ps.at(-1))||near(s[1],ps.at(-1)));if(candidates.length!==1)throw new Error('DXF-Linien sind offen oder verzweigt. Geschlossene Konturen exportieren.');const {s,i}=candidates[0];ps.push(near(s[0],ps.at(-1))?s[1]:s[0]);segments.splice(i,1);}contours.push({name:`Linienkontur ${contours.length+1}`,points:close(ps)});}
  if(!contours.length)throw new Error('Keine unterstützten DXF-Konturen gefunden.');
  return {contours,warnings:['DXF-Einheiten werden ausdrücklich über den Importmaßstab festgelegt. Nur geschlossene XY-Konturen; keine Blöcke oder 3D-Daten.']};
}
export function importProject(parsed,mmPerUnit=1,mode='electrostatic') {
  if(!Number.isFinite(mmPerUnit)||mmPerUnit<=0)throw new Error('Positiver Importmaßstab erforderlich.');
  const contours=parsed.contours.slice().sort((a,b)=>Math.abs(signedArea(b.points))-Math.abs(signedArea(a.points))),box=bounds(contours.flatMap(c=>c.points)),p=example();
  p.mode=mode;p.title='Importierte 2D-Konturen';
  p.regions=contours.map((c,i)=>region(`import-${i}`,c.name,i?'material':'domain',c.points.map(([x,y])=>[(x-box.xmin)*mmPerUnit/1000,(y-box.ymin)*mmPerUnit/1000])));
  validateGeometry(p);return p;
}
