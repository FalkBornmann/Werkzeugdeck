import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults, experiments, simulate, series} from './model.js';
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-8);
test('energy conserved and timing independent in an ideal vessel with fixed addition', () => {
  const settings = {...defaults, vessel:'ideal'};
  const a = simulate(settings,0), b = simulate(settings,5);
  near(b.before(5),85);
  near(a.at(10),(200*4.18*85 + 40*4*5)/(200*4.18+40*4));
  near(a.at(10),b.at(10));
});
test('cold wall, warming jug, hot water and real mixing jumps', () => {
  const a = simulate(defaults,5);
  assert.ok(a.initial < defaults.baseTemp && a.mixed < a.before(5));
  assert.ok(simulate({...defaults,storage:'counter'},5).mixed > a.mixed);
  assert.ok(simulate({...defaults,preheat:'warm'},5).initial === 85);
  const hot = simulate({...defaults,extra:'water',extraTemp:90,baseTemp:40},5);
  assert.ok(hot.mixed > hot.before(5));
  assert.deepEqual(series(a,30).filter(([t])=>t===5),[[5,a.before(5)],[5,a.mixed]]);
});
test('target considers only the mixture, instantaneous crossing and unreachable bounds', () => {
  const base = simulate(defaults,5);
  const hit = base.targetTime(60);
  assert.ok(hit>=5); if (hit>5) near(base.at(hit),60);
  assert.equal(simulate({...defaults,target:99},5).targetTime(60),5);
  assert.equal(simulate({...defaults,target:5},5).targetTime(60),null);
  assert.equal(simulate({...defaults,vessel:'ideal',target:5},5).targetTime(60),null);
});
test('zero addition and identical times produce identical curves', () => {
  for (const dose of [0,40]) {
    const s = {...defaults,dose};
    near(simulate(s,5).at(17),simulate(s,dose===0?0:5).at(17));
  }
});

test('winter mixtures conserve energy in an ideal vessel and use the selected shot', () => {
  const wine={...experiments.mulledWine.settings,vessel:'ideal',storage:'fixed'};
  const a=simulate(wine,0),b=simulate(wine,5);
  const expected=(200*3.9*70+20*3.5*20)/(200*3.9+20*3.5);
  near(a.at(10),expected);
  near(a.at(10),b.at(10));
  assert.ok(a.mixed>20 && a.mixed<70);
  assert.notEqual(simulate({...wine,extra:'amaretto'},0).mixed,a.mixed);
  for(const experiment of Object.values(experiments)) {
    const settings=experiment.settings;
    const curve=simulate(settings,settings.second);
    assert.ok(settings.volume+settings.dose<=settings.size);
    for(const [,value] of series(curve,60)) assert.ok(Number.isFinite(value));
  }
});
test('a waiting shot cools outside and changes the later mixing temperature', () => {
  const winter=experiments.mulledWine.settings;
  const waiting=simulate(winter,5),fixed=simulate({...winter,storage:'fixed'},5);
  assert.ok(waiting.waitingTemp>winter.air && waiting.waitingTemp<winter.extraTemp);
  assert.ok(waiting.mixed<fixed.mixed);
  near(simulate(winter,0).waitingTemp,winter.extraTemp);
});
