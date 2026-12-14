import {defaults, experiments, liquids, simulate, series} from './model.js';
import {drawScene, drawPlot, saveSvgView, num, clock} from './graphics.js';
import {mountTimelineDock} from './timeline-dock.js';
import {isChristmasSeason, seasonalChoices} from './season.js';

const ui = id => document.getElementById(id);
const form=ui('settings'), plot=ui('plot'), scene=ui('scene'), time=ui('time'), controls=ui('transport');
const dock=mountTimelineDock(controls);
let model, position=0, playback=0, marker=null, recording=false, exportsPanel;
let christmas=null;
const layoutWidth=()=>Math.max(265,Math.round(scene.parentElement.clientWidth));
function draw() {
  if (!model) return;
  const width=layoutWidth();
  drawScene(scene,model,position,width);
  drawPlot(plot,model,position,width);
  const stamp=clock(position)+' min';
  time.value=Math.round(position*60); time.setAttribute('aria-valuetext',stamp);
  ui('clock').textContent=stamp; ui('stamp').textContent=stamp;
}
function pause() {
  cancelAnimationFrame(playback); playback=0; ui('play').textContent='Start';
}
function play() {
  if(!model || recording) return;
  if(position>=model.end) position=0;
  let last=performance.now();
  ui('play').textContent='Pause';
  const advance=now=>{
    position=Math.min(model.end,position+(now-last)*Number(ui('speed').value)/60000);
    last=now; draw();
    if(position>=model.end) pause(); else playback=requestAnimationFrame(advance);
  };
  playback=requestAnimationFrame(advance);
}
function readForm() {
  return Object.fromEntries(Object.keys(defaults).map(key=>[key,ui(key).type==='number'?ui(key).valueAsNumber:ui(key).value]));
}
function calculate() {
  if(recording) return;
  pause();
  const s=readForm();
  ui('dose-label').textContent=['rum','amaretto'].includes(s.extra)?'Schuss (ml)':'Zugabe (ml)';
  const alcoholic=liquids[s.base].alcoholic || (s.dose>0 && liquids[s.extra].alcoholic);
  ui('drink-note').textContent=alcoholic
    ? 'Lehrmodell für die Temperatur. Rezeptur und Alkoholgehalt werden nicht berechnet. Alkoholverdunstung und Mischungswärme sind nicht aufgelöst.'
    : 'Getränkewerte sind grobe Lehrannahmen. Mengen und Temperaturen kannst du für deinen eigenen Versuch anpassen.';
  const issue=[...form.elements].find(el=>el.validity && !el.validity.valid);
  const error=issue ? 'Bitte prüfe „'+issue.labels[0].textContent+'“. Erlaubt sind '+issue.min+' bis '+issue.max+' in Schritten von '+issue.step+'.' :
    s.volume+s.dose>s.size ? 'Getränk und Zugabe überschreiten zusammen das Fassungsvermögen.' : '';
  ui('invalid').hidden=!error; ui('invalid').textContent=error;
  if(error){
    model=null; marker=null; dock.setActive(false); controls.hidden=true;
    scene.replaceChildren(); plot.replaceChildren(); ui('stamp').textContent='';
    ui('verdict').textContent=error; ui('targets').textContent=''; exportsPanel?.refresh(); return;
  }
  const end=Math.max(30,5*Math.ceil(Math.max(s.first,s.second,s.drink)/5));
  const curves=[simulate(s,s.first),simulate(s,s.second)];
  model={s,end,curves,christmas,paths:curves.map(c=>series(c,end))};
  time.max=end*60; position=Math.min(position,end);
  controls.hidden=false; dock.setActive(true);
  const diff=curves[0].at(s.drink)-curves[1].at(s.drink);
  const result=Math.abs(diff)<0.05?'der Unterschied beträgt weniger als 0,05 °C.':
    'Tasse '+(diff>0?'A':'B')+' ist um '+num(Math.abs(diff))+' °C wärmer.';
  const pending=s.dose>0 ? curves.filter(c=>s.drink<c.add).length : 0;
  const readings=curves.map((c,i)=>(i?'B':'A')+' '+num(c.at(s.drink))+' °C').join(' · ');
  ui('verdict').textContent='Beim ersten Schluck ('+clock(s.drink)+' min): '+result+' '+readings+'.'+(pending?' Zu diesem Zeitpunkt steht '+(pending===2?'in beiden Tassen':'in einer Tasse')+' die Zugabe noch aus.':'');
  ui('targets').textContent='Fertige Mischung bei '+s.target+' °C oder kühler: '+curves.map((c,i)=>{
    const hit=c.targetTime(end);
    return (i?'B':'A')+' '+(hit===null?'innerhalb von '+end+' min nicht erreicht':'erstmals um '+clock(hit)+' min');
  }).join(' · ');
  draw(); exportsPanel?.refresh();
}
function loadExperiment(id) {
  if(!seasonalChoices(christmas).experiments.includes(id)) id='coffee';
  const experiment=experiments[id];
  for(const [key,value] of Object.entries(experiment.settings)) ui(key).value=value;
  ui('experiment').value=id;
  ui('experiment-description').textContent=experiment.question;
  position=0;
  calculate();
}
function reset() { loadExperiment('coffee'); }
function replaceChoices(id, values, names) {
  const select=ui(id), selected=select.value;
  select.replaceChildren(...values.map(value=>new Option(names[value].name,value)));
  select.value=values.includes(selected)?selected:values[0];
}
function refreshSeason() {
  const next=isChristmasSeason();
  if(next===christmas || recording) return;
  const initial=christmas===null;
  christmas=next;
  const choices=seasonalChoices(christmas);
  const unavailable=!choices.base.includes(ui('base').value) || !choices.extra.includes(ui('extra').value);
  replaceChoices('base',choices.base,liquids);
  replaceChoices('extra',choices.extra,liquids);
  replaceChoices('experiment',choices.experiments,experiments);
  document.body.classList.toggle('is-christmas',christmas);
  for(const element of document.querySelectorAll('[data-winter]')) element.toggleAttribute('hidden',!christmas);
  ui('page-title').textContent=christmas?'Kaffee, Kakao & Glühwein':'Kaffee & Milch';
  ui('page-intro').textContent=christmas
    ? 'Ein heißes Getränk, ein kühler Schuss. Wann gießt du ein?'
    : 'Du kannst erst in zehn Minuten trinken. Gießt du die Milch jetzt ein oder erst kurz vor dem ersten Schluck?';
  document.title=ui('page-title').textContent+' · Werkzeugdeck';
  if(initial) return;
  if(unavailable) reset();
  else calculate();
}
function scheduleSeasonCheck() {
  refreshSeason();
  setTimeout(scheduleSeasonCheck,60000-Date.now()%60000);
}
document.addEventListener('visibilitychange',refreshSeason);
window.addEventListener('focus',refreshSeason);
window.addEventListener('pageshow',refreshSeason);
ui('load-experiment').onclick=()=>loadExperiment(ui('experiment').value);
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('input',()=>{
  ui('experiment-description').textContent='Eigener Versuch · '+liquids[ui('base').value].name+' mit '+liquids[ui('extra').value].name+'.';
  calculate();
}); ui('reset').onclick=reset;
time.oninput=()=>{pause();position=Number(time.value)/60;draw();};
ui('play').onclick=()=>playback?pause():play();
ui('home').onclick=()=>{pause();position=0;draw();};
ui('end').onclick=()=>{pause();position=model.end;draw();};
function moveMarker(event) {
  if(!marker || !model || recording || event.pointerId!==marker.pointer) return;
  const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(plot.getScreenCTM().inverse());
  const v=Math.max(0,Math.min(60, Math.round((p.x-43)*marker.end/(marker.width-59)*10)/10));
  ui(marker.key).value=v; calculate();
}
plot.addEventListener('pointerdown',e=>{
  const key=e.target.closest('[data-handle]')?.dataset.handle;
  if(!key || !model || recording) return;
  e.preventDefault();marker={key,pointer:e.pointerId,end:model.end,width:plot.viewBox.baseVal.width};
  plot.setPointerCapture(e.pointerId);moveMarker(e);
});
plot.addEventListener('pointermove',moveMarker);
plot.addEventListener('lostpointercapture',()=>{marker=null;});
new ResizeObserver(()=>{if(!recording)draw();}).observe(scene.parentElement);
function item(id,label,svg,render) {
  return {id,label,enabled:()=>Boolean(model),save:type=>saveSvgView(svg,type,id),
    video:()=>{
      const wasPlaying=Boolean(playback), saved=position, width=layoutWidth(), savedSeason=christmas;
      recording=true;pause();
      const frame=document.createElementNS('http://www.w3.org/2000/svg','svg');
      return {title:liquids[model.s.base].name+' mit '+liquids[model.s.extra].name+' · '+label,color:'#4b3030',
        frame:fraction=>{position=fraction*model.end;draw();render(frame,model,position,width);return frame;},
        caption:()=>'Simulationszeit '+clock(position)+' min · vereinfachtes Wärmemodell',
        restore:()=>{
          recording=false;
          position=saved;
          draw();
          queueMicrotask(()=>{
            refreshSeason();
            if(wasPlaying && christmas===savedSeason) play();
          });
        }
      };
    }};
}
exportsPanel=WDExports.mount({anchor:ui('export'),items:[
  item('temperaturverlauf','Temperaturverlauf',plot,drawPlot),item('tassen','Tassenvergleich',scene,drawScene)
]});
refreshSeason();
reset();
setTimeout(scheduleSeasonCheck,60000-Date.now()%60000);
