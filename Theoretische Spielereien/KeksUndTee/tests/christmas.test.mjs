import {test} from 'node:test';
import assert from 'node:assert/strict';
import {christmas, winterFoods, winterDrinks, validate} from '../model.js';

test('Weihnachten nach lokalem Kalender',()=>{
  for(const year of [2026,2027]){
    for(const [month,day,expected] of [[11,30,false],[12,1,true],[12,31,true],[1,1,true],[1,6,true],[1,7,false]]){
      for(const hour of [0,23])assert.equal(christmas(new Date(year,month-1,day,hour)),expected);
    }
  }
});
test('Saisonale Kombinationen sind gültig',()=>{
  for(const food of Object.values(winterFoods))
    for(const liquid of Object.keys(winterDrinks))
      validate({...food,liquid,angle:30,depth:30,down:1,hold:3,up:1,after:30});
});
