import {solve} from './solver.js';
import {meshProject} from './geometry.js';
self.onmessage=({data})=>{try{const result=data.action==='mesh'?meshProject(data.project):solve(data.project,message=>self.postMessage({id:data.id,progress:message}));self.postMessage({id:data.id,result});}catch(error){self.postMessage({id:data.id,error:error.message});}};
