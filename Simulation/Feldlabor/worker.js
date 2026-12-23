import {solve} from './solver.js';
import {meshProject} from './geometry.js';
import {meshingStrategy} from './project.js';
import {runStudy,singleMeshStudy} from './adaptive-study.js';
import {runConvergenceStudy} from './convergence-study.js';

export function runFieldJob({action,project,settings},progress=()=>{}){
  if(action==='convergence')return {convergence:runConvergenceStudy(project,settings,progress)};
  const {strategy,adaptive}=meshingStrategy(project.meshing,project.mode);
  if(action==='mesh')return {result:meshProject(project)};
  if(project.mode==='electrostatic'&&project.meshing?.mode==='quality'&&strategy!=='legacy'){
    const study=runStudy(project,{method:strategy,...adaptive},progress);
    return {result:study.steps.at(-1).result,study};
  }
  const result=solve(project,progress);
  if(project.mode==='electrostatic'){
    try{return {result,study:singleMeshStudy(project,result,project.meshing?.mode==='uniform'?'uniform':'legacy')}}
    catch(e){return {result,study:{steps:[],status:'unavailable',reason:'Fehlerindikator nicht verfügbar: '+e.message}};}
  }
  return {result};
}
if(typeof self!=='undefined')self.onmessage=({data})=>{try{const output=runFieldJob(data,message=>self.postMessage({id:data.id,progress:message}));self.postMessage({id:data.id,...output});}catch(error){self.postMessage({id:data.id,error:error.message});}};
