import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {getCourse,TRACKS} from '../dist/js/course-data.js';
import {Simulation} from '../dist/js/simulation.js';
import {CARS,defaults,load,stats,reward} from '../dist/js/data.js';
import {Controls} from '../dist/js/controls.js';
import {roomServer} from '../server/rooms.mjs';
import {RoomClient} from '../dist/js/network.js';

const input={gas:1,steer:0,brake:0,drift:false,nitro:true};
const tick=(race,seconds,controls=input)=>{for(let i=0;i<seconds*60&&!race.done;i++)race.step(1/60,controls)};
test('twenty closed circuits and the full original fleet',()=>{
  assert.equal(CARS.length,25);assert.equal(TRACKS.length,20);
  for(const {id} of TRACKS){const c=getCourse(id);assert.ok(c.length>1000);assert.deepEqual(c.sample(0),c.sample(c.length));assert.ok(c.ramps.length>=2);assert.ok(c.obstacles.length>0)}
});
test('legacy saves retain records and begin with their earlier career rounds cleared',t=>{
  const records=[{car:'vx-2',track:'tokyo',time:32}];
  const legacy={car:'vx-2',owned:['vx-1','vx-2'],credits:0,career:2,records,custom:{'vx-2':{paint:'#123456'}}};
  const savedStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify(legacy)}});
  t.after(()=>{if(savedStorage)Object.defineProperty(globalThis,'localStorage',savedStorage);else delete globalThis.localStorage});
  const profile=load();
  assert.equal(profile.car,'vx-2');
  assert.equal(profile.credits,0);
  assert.deepEqual(profile.records,records);
  assert.deepEqual(profile.custom,legacy.custom);
  assert.deepEqual(profile.careerCleared,TRACKS.slice(0,2).map(track=>track.id));
  const event={track:TRACKS.at(-1).id,mode:'career',complete:true,place:2,drift:0,stunts:0};
  reward(profile,event);
  reward(profile,event);
  assert.deepEqual(profile.careerCleared,['tokyo','dubai',TRACKS.at(-1).id]);
});
test('every circuit completes a quick race with all checkpoints',()=>{
  for(const {id} of TRACKS){
    const race=new Simulation(getCourse(id),'quick',stats(CARS.at(-1)),defaults.settings);
    tick(race,120);
    assert.equal(race.final?.reason,'Finish line',id);
    assert.equal(race.checkpoint,4,id);
  }
});
test('quick race runs against five AI rivals through the finish and awards credits',()=>{
  const events=[],race=new Simulation(getCourse('tokyo'),'quick',stats(CARS[0]),defaults.settings,(name,value)=>events.push([name,value]));
  assert.equal(race.drivers.length,6);
  tick(race,3);race.tapNitro();tick(race,.5);race.tapNitro();assert.equal(race.boost,'shockwave');
  tick(race,120);assert.equal(race.final.reason,'Finish line');assert.equal(race.checkpoint,4);
  assert.ok(race.drivers[1].s>0);assert.ok(race.replay.length>100);
  const p=structuredClone(defaults);const out=reward(p,{...race.final,track:'tokyo'});assert.ok(out.credits>0);assert.equal(p.records.length,1);assert.equal(events.filter(([n])=>n==='finish').length,1);
});
test('drift, perfect nitro, crash recovery, barrel roll and time trial',()=>{
  const course=getCourse('tokyo'),race=new Simulation(course,'trial',stats(CARS[0]),defaults.settings);
  tick(race,4);tick(race,.5,{...input,steer:1,drift:true});assert.ok(race.drift>0);
  race.nitro=55;race.tapNitro();tick(race,.5);race.tapNitro();assert.equal(race.boost,'perfect');
  race.crash(.99);assert.equal(race.damage,.12);
  const ramp=course.ramps.find(r=>r.roll);assert.ok(ramp);race.player.s=ramp.s-.4;race.player.lane=race.player.b.position.x=ramp.lane;race.player.b.velocity.set(0,0,32);tick(race,.05);assert.equal(race.trick,'roll');tick(race,2);assert.ok(race.stunts>=1);
  tick(race,140);assert.equal(race.final.reason,'Finish line');assert.equal(race.checkpoint,8);
});
test('keyboard and simultaneous steering and nitro pointer inputs',()=>{
  const w=new EventTarget(),d=new EventTarget(),surface=new EventTarget(),actions=[];
  globalThis.window=w;globalThis.document=d;globalThis.matchMedia=()=>({matches:false});
  const controls=new Controls(surface,{autoGas:true},a=>actions.push(a));controls.active=true;
  const event=(type,properties)=>Object.defineProperties(new Event(type,{cancelable:true}),Object.fromEntries(Object.entries(properties).map(([k,v])=>[k,{value:v}])));
  w.dispatchEvent(event('keydown',{code:'KeyW'}));w.dispatchEvent(event('keydown',{code:'KeyA'}));assert.equal(controls.state().gas,1);assert.equal(controls.state().steer,-1);w.dispatchEvent(event('keyup',{code:'KeyA'}));
  const press=(action,pointerId)=>surface.dispatchEvent(event('pointerdown',{pointerId, target:{closest:()=>({dataset:{drive:action},classList:{add(){},remove(){}}})}}));
  press('right',11);press('nitro',12);assert.equal(controls.state().steer,1);assert.equal(controls.state().nitro,true);assert.deepEqual(actions,['boost']);
  surface.dispatchEvent(event('pointercancel',{pointerId:11}));assert.equal(controls.state().steer,0);assert.equal(controls.state().nitro,true);
  surface.dispatchEvent(event('pointerup',{pointerId:12}));assert.equal(controls.state().nitro,false);
});
test('two multiplayer clients join, start, exchange poses, and submit finish order',async t=>{
  let now=Date.now();const server=roomServer({now:()=>now});server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port,a=new RoomClient(url),b=new RoomClient(url);
  const room=await a.join({name:'One',track:'neon'});assert.equal(room.track,'neon');await b.join({name:'Two',room:room.room,model:3});
  await assert.rejects(b.post('/start'),/host/);const start=await a.post('/start');now=start.start+1;
  await b.sync({s:23,lane:1,speed:44});await a.sync({s:28,lane:-2,speed:48});assert.equal(a.peers[0].s,23);
  const result=await b.sync({s:3000,lane:0,speed:42,finished:true});assert.deepEqual(result.order,[result.id]);assert.equal(result.players.some(p=>'token' in p),false);
});
