import test from 'node:test';
import assert from 'node:assert/strict';
import {sliderValue,sliderPosition} from '../Simulation/Moody/sliders.js';
test('sliders retain zero, signed values and logarithmic endpoints without changing numeric input precision',()=>{
  for(const s of [{scale:'log',min:.001,max:1e5},{scale:'zero-log',knee:.01,min:0,max:1e4},{scale:'signed-log',knee:1,min:-1000,max:1000},{scale:'linear',min:0,max:100}]){
    assert.equal(sliderValue(0,s),s.min);assert.equal(sliderValue(2000,s),s.max);
    for(const fraction of [.001,.1,.5,.9,.999]){const value=sliderValue(2000*fraction,s);assert.ok(Number.isFinite(value));assert.ok(Math.abs(sliderPosition(value,s)-2000*fraction)<.002);}
  }
  assert.equal(sliderValue(0,{scale:'zero-log',knee:.01,min:0,max:1e4}),0);
  assert.equal(sliderValue(1000,{scale:'signed-log',knee:1,min:-1000,max:1000}),0);
});
test('volume-unit scaling gives the same physical slider position and retains the zero-flow case',()=>{
  const base={scale:'zero-log',knee:.01,min:0,max:10000};
  for(const factor of [1,60/3.6,1/3.6]){const s={...base,knee:base.knee*factor,max:base.max*factor};
    for(const q of [0,.001,1,10000])assert.ok(Math.abs(sliderPosition(q,base)-sliderPosition(q*factor,s))<1e-8);
  }
});
