import assert from 'node:assert/strict'
import {circuit,courses} from '../public/circuits.js'
globalThis.localStorage={getItem:()=>null}
const {newRace,format}=await import('../public/race.js')
const silent=()=>{}
assert.equal(format(90.25),'1:30.25')
for(const id of courses.keys()){
 const track=circuit(id)
 const {state,update,use}=newRace(track,silent)
 const {p,objects}=state
 assert.ok(objects.every(o=>o.d>=0&&o.d<track.length))
 assert.equal(state.drivers.length,8)
 update(1,{})
 assert.ok(p.v>0&&Number.isFinite(p.x))
 update(.55,{right:true,drift:true})
 assert.ok(p.x>0&&state.charge>=.5)
 update(.01,{})
 assert.ok(p.boost>0)
 update(.5,{left:true})
 assert.ok(p.side<0)
 const pickup=objects.find(o=>o.type==='item')
 p.d=pickup.d;p.x=pickup.x;update(.01,{})
 assert.ok(state.item)
 use()
 assert.equal(state.item,null)
 for(const item of ['turbo','star','pulse','magnet']){
   state.item=item;use()
   assert.equal(state.item,null)
 }
 assert.ok(state.star>0&&state.magnet>0)
 const coin=objects.find(o=>o.type==='coin')
 p.d=coin.d;p.x=coin.x;update(.01,{})
 assert.equal(state.coins,1)
 for(const drive of [false,true]){
   const race=newRace(track,silent),s=race.state,k=s.p
   const laps=new Set()
   while(!s.finished&&s.elapsed<240){
     const dx=track.frame(k.d+9).turn*90-k.x-k.side*.13
     if(drive&&s.item)race.use()
     race.update(1/30,drive?{left:dx<-.6,right:dx>.6}:{})
     assert.ok(Number.isFinite(k.x)&&Math.abs(k.x)<9)
     laps.add(s.lap)
   }
   assert.deepEqual([...laps],[1,2,3])
   assert.ok(s.finished)
   assert.ok(k.d>=3*track.length+46)
   if(drive)assert.equal(s.rank,1)
   else assert.equal(s.rank,8)
   console.log(track.name,drive?'steering':'idle',format(k.finish),'place',s.rank)
 }
}
