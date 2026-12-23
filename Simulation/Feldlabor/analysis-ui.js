import {fromSI,unitName} from './units.js';
import {esc,format} from './render.js';

const finite=x=>typeof x==='number'&&Number.isFinite(x);
const fmt=x=>finite(x)?format(x):'–';
export function diagnosticReport(project,d){
  if(!d)return {summary:'Netz erzeugen, um die tatsächliche Modellgröße zu prüfen.',regions:''};
  const len=unitName(project,'length'),size=v=>fmt(fromSI(project,'length',v)),pct=100*d.dofs/d.limit;
  const value=(label,v)=>`<div><span>${esc(label)}</span><strong>${esc(v)}</strong></div>`;
  const state=d.overLimit?`<p class="warning"><strong>Rechengrenze überschritten.</strong> Netz vergröbern, bevor gerechnet werden kann.</p>`:d.large?`<p class="warning"><strong>Großes Modell:</strong> längere Rechenzeit und hoher Speicherbedarf; insbesondere zeitabhängig und auf Mobilgeräten.</p>`:'';
  const extra=project.mode==='electrostatic'&&project.meshing?.strategy==='adaptive'?'<p class="hint">Bei adaptiver Verfeinerung kann das Ausgangsnetz noch wachsen. Die Ressourcenprüfung gilt für das gerade dargestellte Netz.</p>':'';
  const summary=`<div class="resource-line"><strong>${fmt(d.dofs)} / ${fmt(d.limit)} Freiheitsgrade</strong><span>${fmt(pct)} % der Rechengrenze</span></div><div class="resource-meter" role="meter" aria-label="Auslastung der Freiheitsgradgrenze" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100,pct).toFixed(1)}"><span class="${d.overLimit?'danger':d.large?'warn':''}" style="width:${Math.min(100,pct).toFixed(1)}%"></span></div><div class="mesh-kpis">${value('Dreiecke',fmt(d.elements))}${value('Knoten',fmt(d.nodes))}${value('Kleinster Winkel',fmt(d.minAngle)+'°')}${value('Unter Winkelziel',fmt(d.belowTarget)+' / '+fmt(d.elements))}${value('Längste Kante, min.',size(d.minSize)+' '+len)}${value('Längste Kante, max.',size(d.maxSize)+' '+len)}${value('Mittlere längste Kante',size(d.meanSize)+' '+len)}${value('Flächenbez. Größe',size(d.effectiveSize)+' '+len)}</div>${state}${d.below8?'<p class="warning">'+fmt(d.below8)+' Elemente mit Winkel unter 8°; die Kontur und Netzempfindlichkeit prüfen.</p>':''}${extra}<p class="hint">Elementgröße = längste Dreieckskante; Freiheitsgrade vor Randwertelimination. Winkelqualität allein bewertet nicht die Feldgenauigkeit.</p>`;
  const regions=`<table><thead><tr><th>Materialbereich</th><th>Elemente</th><th>min. (${esc(len)})</th><th>Mittel (${esc(len)})</th><th>max. (${esc(len)})</th><th>Winkel min.</th></tr></thead><tbody>${d.regions.map(r=>`<tr><td>${esc(project.regions.find(x=>x.id===r.id)?.name??r.id)}</td><td>${fmt(r.elements)}</td><td>${size(r.minSize)}</td><td>${size(r.meanSize)}</td><td>${size(r.maxSize)}</td><td>${fmt(r.minAngle)}°</td></tr>`).join('')}</tbody></table>`;
  return {summary,regions};
}

export function convergenceTable(study){
  if(!study?.rows.length)return '';
  const headers=['Schritt','Dreiecke','Freiheitsgrade','Winkel min. (°)','Flächenbez. Größe (mm)','Rechenzeit (s)','Rel. Solver-Residuum','Bilanzabweichung (%)',...study.columns.flatMap(c=>[c.label+' ('+c.unit+')','Änderung '+c.label+(c.unit==='°C'?' (K)':' (%)')])];
  const rows=study.rows.map(r=>`<tr>${[r.step,r.elements,r.dofs,r.minAngle,1000*r.effectiveSize,r.seconds,r.relativeResidual,100*r.balanceRelative,...study.columns.flatMap(c=>[r.metrics[c.key],c.unit==='°C'?r.absoluteChanges?.[c.key]:finite(r.changes?.[c.key])?100*r.changes[c.key]:null])].map(v=>`<td>${fmt(v)}</td>`).join('')}</tr>`).join('');
  const notes=study.rows.filter(r=>r.meshNote||r.comparisonReason).map(r=>`<li>Stufe ${fmt(r.step)}: ${esc([r.meshNote,r.comparisonReason].filter(Boolean).join(' '))}</li>`).join('');
  return `<table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>${notes?'<ul class="hint">'+notes+'</ul>':''}<p class="hint">Änderung = Betrag der Differenz, relativ zum größeren Absolutwert beider Stufen; Temperaturen als absolute Differenz in K.</p>`;
}

export function convergenceCSV(study){
  if(!study?.rows.length)return '';
  // Labels are fixed by the study; metadata is quoted to keep a valid semicolon-delimited file.
  const q=x=>'"'+String(x??'').replaceAll('"','""')+'"';
  const head=['Schritt','Dreiecke','Knoten','Freiheitsgrade','Netzstufe','Zielgröße_m','Winkel_min_deg','Größe_mittel_m','Größe_max_m','Flächenbez_Größe_m','Rechenzeit_s','Rel_Solver_Residuum','Rel_Bilanz',...study.columns.flatMap(c=>[c.label+'_'+c.unit,'Delta_'+c.label+(c.unit==='°C'?'_K':'_rel')]),'Netzhinweis'];
  return '\uFEFF# FEM-Labor 2D;Systematische Netzstudie;SI\n# Status;'+q(study.status)+';'+q(study.reason)+'\n# Netzstrategie;'+q(study.strategy)+';Faktor;'+study.ratio+'\n'+head.map(q).join(';')+'\n'+study.rows.map(r=>[r.step,r.elements,r.nodes,r.dofs,r.refinement,r.targetSize,r.minAngle,r.meanSize,r.maxSize,r.effectiveSize,r.seconds,r.relativeResidual,r.balanceRelative,...study.columns.flatMap(c=>[r.metrics[c.key],c.unit==='°C'?r.absoluteChanges?.[c.key]:r.changes?.[c.key]])].map(v=>finite(v)?String(v):'').join(';')+';'+q(r.meshNote??'')).join('\n');
}

export function convergenceChart(study,key,projectTitle='FEM-Labor 2D'){
  const c=study?.columns.find(x=>x.key===key),rows=study?.rows??[];if(!c||!rows.some(r=>finite(r.metrics[key])))return '';
  const valid=rows.filter(r=>finite(r.metrics[key])),W=760,H=340,L=103,R=720,T=61,B=261;
  const xs=rows.map(r=>r.elements),ys=valid.map(r=>r.metrics[key]);let lo=Math.min(...ys),hi=Math.max(...ys);if(hi===lo){const pad=Math.max(Math.abs(lo)*.03,1e-12);lo-=pad;hi+=pad;}else{const pad=(hi-lo)*.08;lo-=pad;hi+=pad;}
  const a=Math.min(...xs),b=Math.max(...xs),x=n=>a===b?(L+R)/2:L+(n-a)/(b-a)*(R-L),y=n=>B-(n-lo)/(hi-lo)*(B-T);
  const text=(x,y,s,extra='')=>`<text x="${x}" y="${y}" ${extra}>${esc(s)}</text>`;
  let path='',started=false;for(const r of rows){const v=r.metrics[key];if(!finite(v)){started=false;continue;}path+=(started?'L':'M')+x(r.elements)+' '+y(v)+' ';started=true;}
  const grid=Array.from({length:5},(_,i)=>{const v=lo+i*(hi-lo)/4,yy=y(v);return `<line x1="${L}" y1="${yy}" x2="${R}" y2="${yy}" stroke="#dde4e6"/>`+text(L-8,yy+4,fmt(v),'text-anchor="end" font-size="12"');}).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Netzstudie: ${esc(c.label)}"><title>${esc(projectTitle)} – ${esc(c.label)}</title><rect width="760" height="340" fill="#fcfcfa"/><g font-family="system-ui,sans-serif" fill="#243b49">${text(20,25,'Netzstudie · '+c.label+' ('+c.unit+')','font-size="16" font-weight="700"')}${text(20,46,projectTitle,'font-size="12"')}${grid}<path d="M${L} ${T}V${B}H${R}" fill="none" stroke="#526a78"/>${[...new Set(xs)].map(n=>`<line x1="${x(n)}" y1="${B}" x2="${x(n)}" y2="${B+5}" stroke="#526a78"/>`+text(x(n),B+20,fmt(n),'text-anchor="middle" font-size="12"')).join('')}${text((L+R)/2,305,'Dreieckselemente','text-anchor="middle" font-size="12"')}<path d="${path}" fill="none" stroke="#315d70" stroke-width="2.5"/>${valid.map(r=>`<circle cx="${x(r.elements)}" cy="${y(r.metrics[key])}" r="5" fill="#315d70" stroke="#fff" stroke-width="1.5"><title>${esc(fmt(r.metrics[key])+' '+c.unit+' · '+fmt(r.elements)+' Elemente')}</title></circle>`).join('')}${text(20,327,'Vergleich gleicher Modellannahmen; keine garantierte Fehlergrenze.','font-size="11" fill="#526a78"')}</g></svg>`;
}
