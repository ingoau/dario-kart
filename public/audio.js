let ctx,bus,motor,engine,musicTick=0,next=0
export let enabled=localStorage.getItem('dario-audio')!=='off'
export function unlock(){
 if(!enabled||!window.AudioContext)return
 if(!ctx){
   ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=.28;bus.connect(ctx.destination)
   motor=ctx.createOscillator();motor.type='triangle';engine=ctx.createGain();engine.gain.value=0
   motor.connect(engine);engine.connect(bus);motor.start()
 }
 if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
export function toggle(){
 enabled=!enabled;localStorage.setItem('dario-audio',enabled?'on':'off')
 unlock();if(bus)bus.gain.value=enabled?.28:0
 effect('click')
}
function tone(hz,len=.14,volume=.25,delay=0,type='square',end=hz){
 if(!ctx||!enabled)return
 const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain()
 o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+len)
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+len)
 o.connect(g);g.connect(bus);o.start(t);o.stop(t+len+.02)
}
export function effect(id){
 switch(id){
   case 'coin':tone(988,.09);tone(1318,.32,.24,.08);break
   case 'ready':tone(440,.29,.45);break
   case 'go':tone(880,.6,.45);break
   case 'boost':tone(148,.48,.6,0,'sawtooth',1250);tone(220,.52,.36,.06,'triangle',1700);break
   case 'bump':tone(138,.28,.5,0,'sawtooth',32);break
   case 'pick':[523,660,784,1047].forEach((n,i)=>tone(n,.16,.3,i*.052));break
   case 'win':[523,659,784,1047,784,1047,1319,1568].forEach((n,i)=>tone(n,i===7?1:.28,.36,i*.125));break
   default:tone(660,.08,.3);tone(988,.14,.25,.06)
 }
}
export function quiet(){if(ctx)engine.gain.setTargetAtTime(0,ctx.currentTime,.04)}
export function drive(v,drift){
 if(!ctx||!enabled)return
 const t=ctx.currentTime
 engine.gain.setTargetAtTime(.08+v*.002,t,.05)
 motor.frequency.setTargetAtTime(47+v*2.8+Math.sin(t*24)*3+(drift?31:0),t,.035)
 if(next<t)next=t
 while(next<t+.08){
   const beat=musicTick++%128,base=[0,0,5,7,9,5,0,7][beat>>4]
   const note=n=>130.81*2**((base+n)/12),delay=next-t
   if(beat%4===0)tone(148,.21,.5,delay,'sine',36)
   if(beat%4===2)tone(218,.09,.1,delay,'triangle',96)
   if(beat%2)tone(5800,.035,.024,delay,'square',2900)
   if(beat%2===0)tone(note(beat%8===6?-5:-12),.21,.33,delay,'triangle')
   const lead=[12,-1,16,19,-1,24,19,-1,16,19,-1,14,12,-1,7,-1,12,16,-1,19,24,-1,26,24,19,-1,16,14,-1,7,14,-1][beat%32]
   if(lead>=0)tone(note(lead),.19,.115,delay,'triangle')
   next+=.112
 }
}
