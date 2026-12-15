import {clamp} from './circuits.js'
import {effect,drive} from './audio.js'

const colors=['#ff2f38','#4cd1ff','#ffcb15','#e743f7','#2ade82','#4860ff','#ff893d','#ff64a0']
const names=['Dario','Turbo Dario','Dari-Oh!','Disco Dario','Dario Jr.','Dr. Dario','Dario XL','Fairy Dario']
export const items={turbo:['»','TURBO'],star:['★','SUPER'],magnet:['∩','MAGNET'],pulse:['ϟ','ZAP']}
export const format=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+String(Math.floor(t*100)%100).padStart(2,'0')
export function ordinal(n){return n+(['th','st','nd','rd'][n]||'th')}
export function newRace(track,notify){
 const drivers=colors.map((color,i)=>({id:i,player:!i,name:names[i],color,d:i?((8-i)*4.6+3):0,
  x:i?(i%2?1:-1)*(2+(i%3)*1.6):0,v:0,side:0,boost:0,stun:0,steer:0,drifting:false,cool:0,finish:0}))
 const p=drivers[0],L=track.length,finish=3*L+46,objects=[]
 for(let i=0;i<10;i++){
   const d=L*(i+.65)/10,x=[-5,2,5,-4,0][i%5]
   for(let j=0;j<5;j++)objects.push({type:'coin',d:d+j*6,x,used:0})
   if(i%2===0)for(const a of [-6,0,6])objects.push({type:'item',d:d+48,x:a,used:0})
   objects.push({type:'pad',d:(d+75)%L,x:[4,-5,0,5,-4,1][i%6],used:0})
 }
 const state={drivers,p,objects,elapsed:0,lap:1,coins:0,charge:0,item:null,magnet:0,star:0,rank:8,finished:false}
 let wall=0,lastDrift=false
 function turbo(t,msg){
   p.boost=Math.max(t,p.boost);effect('boost');notify(msg,.9)
 }
 function use(){
   if(!state.item||state.finished)return
   switch(state.item){
    case 'turbo':turbo(2.65,'TURBO!');break
    case 'star':state.star=4;turbo(4,'SUPER DARIO!');break
    case 'magnet':state.magnet=8;effect('pick');notify('COIN MAGNET!',1.1);break
    case 'pulse':
      for(const r of drivers)if(!r.player&&r.d>p.d&&!r.finish){r.stun=1.1;r.v*=.45}
      turbo(1.2,'DARIO ZAP!');break
   }
   state.item=null
 }
 function pick(o){
   if(o.type==='coin'){
     effect('coin');state.coins++
     if(state.coins%10===0)turbo(1.45,'10 COIN BOOST!')
   }else if(o.type==='pad')turbo(1.05,'BOOST!')
   else{
     if(state.item)return
     effect('pick')
     const pool=state.rank>4?['pulse','turbo','star','turbo','magnet']:['turbo','magnet','turbo','star']
     state.item=pool[Math.floor(Math.random()*pool.length)];notify(items[state.item][1]+'!',.85)
   }
   o.used=3
 }
 function step(dt,keys){
   if(state.finished)return
   state.elapsed+=dt
   wall-=dt;state.magnet-=dt;state.star-=dt
   const input=Number(!!keys.right)-Number(!!keys.left)
   const turn=track.frame(p.d).turn
   const drift=keys.drift&&p.v>16&&p.stun<=0&&!keys.brake
   if(drift&&input){
     if(state.charge<1.15&&state.charge+dt>=1.15)effect('pick')
     state.charge=Math.min(2,state.charge+dt)
   }
   if(!drift&&lastDrift){
     if(state.charge>=.45&&p.stun<=0)turbo(state.charge>=1.15?1.7:.78,state.charge>=1.15?'ULTRA DRIFT!':'MINI TURBO!')
     state.charge=0
   }
   p.drifting=drift;lastDrift=drift
   const top=42+Math.min(10,state.coins)*.32
   const target=p.stun>0?12:keys.brake?0:p.boost>0?62:top
   p.v+=clamp(target-p.v,-dt*(keys.brake?42:24),dt*(p.boost>0?47:16))
   p.steer+=((p.stun>0?0:input)-p.steer)*(1-Math.exp(-dt*12))
   const push=turn*Math.min(46,p.v)**2*(state.star>0?.09:.31)
   const lateral=(drift?18.4:14.2)*p.steer*Math.min(1,p.v*.12)-push
   p.side+=(lateral-p.side)*(1-Math.exp(-dt*(drift?6:11)))
   p.x+=p.side*dt
   if(Math.abs(p.x)>8.73){
     p.x=Math.sign(p.x)*8.72;p.side*=-.45
     if(wall<=0&&state.star<=0){
       p.v*=.66;p.boost=0;wall=.64;effect('bump')
     }
   }
   for(const d of drivers){
     d.cool-=dt;d.stun-=dt;d.boost-=dt
     if(!d.player){
       const lane=Math.sin(state.elapsed*.64+d.id*4.48)*5.3+Math.sin(state.elapsed*.3+d.id)*1.2
       d.steer=clamp((lane-d.x)*.4,-1,1)
       d.x+=d.steer*dt*5.3
       const advantage=clamp((p.d-d.d)*.054,-4,5.1)
       const pace=43.2-d.id*.65+track.theme*1.05+advantage+Math.sin(state.elapsed*1.1+d.id)*1.4
       if((state.elapsed+1.59*d.id)%14<1)d.boost=.16
       d.v+=clamp((d.stun>0?13:pace+(d.boost>0?11:0))-d.v,-dt*18,dt*(d.boost>0?35:12+d.id*.45))
     }
     d.d+=d.v*dt
     if(!d.finish&&d.d>=finish)d.finish=state.elapsed-(d.d-finish)/Math.max(d.v,.1)
     if(!d.player&&d.cool<=0&&Math.abs(d.x-p.x)<2.33&&Math.abs(d.d-p.d)<2.22){
       d.cool=1.35
       if(p.boost>0||state.star>0){d.stun=1.05;d.v*=.45;effect('click')}
       else{
         const s=p.x>d.x?1:-1
         p.side+=s*9;d.x=clamp(d.x-s*1.45,-8,8);p.v*=.94;effect('bump')
       }
     }
   }
   for(const o of objects){
     o.used-=dt
     if(o.type==='pad')for(const d of drivers){
       if(!d.player&&Math.abs(o.d-d.d%L)<2.6&&Math.abs(o.x-d.x)<3.45)d.boost=1
     }
     if(o.used>0)continue
     const dist=Math.abs(o.d-p.d%L)
     const reach=o.type==='pad'?3.45:o.type==='item'?2.12:state.magnet>0?20:1.68
     if(dist<(o.type==='pad'?2.6:1.35)&&Math.abs(o.x-p.x)<reach)pick(o)
   }
   const lap=Math.min(3,Math.max(0,Math.floor((p.d-46)/L))+1)
   if(lap!==state.lap){state.lap=lap;effect('pick');notify(lap===3?'FINAL LAP!':'LAP 2',1.6)}
   state.rank=1+drivers.filter(d=>!d.player&&(p.finish?d.finish&&d.finish<p.finish:d.d>p.d)).length
   state.finished=!!p.finish
 }
 function update(dt,keys){
   const n=Math.ceil(dt*100)
   for(let i=0;i<n;i++)step(dt/n,keys)
   drive(p.v,p.drifting)
 }
 return {state,update,use}
}
