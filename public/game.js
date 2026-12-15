import {feedback,celebrate} from './effects.js'
import {courses,circuit} from './circuits.js'
import {makeRenderer,makeWorld} from './world.js'
import {newRace,format,ordinal,items} from './race.js'
import * as audio from './audio.js'

const $=id=>document.getElementById(id)
const poster=new Image();poster.src='assets/poster.png'
const tracks=courses.map((_,i)=>circuit(i))
let selected=Number(localStorage.getItem('dario-course'))||0
if(!tracks[selected])selected=0
let mode='menu',dialog='',renderer,world,race,countdown,last,clock,callout=0,previousCount,returnFocus
const keys={},pressed=new Map()
const best=i=>Number(localStorage.getItem('dario-best-'+i))||0
const icon=(id,name)=>$(id).querySelector('use').setAttribute('href','#'+name)
for(let i=0;i<54;i++){
 const s=document.createElement('i')
 s.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;width:'+(5+Math.random()*13)+'px;aspect-ratio:1;animation-delay:-'+Math.random()*6+'s;animation-duration:'+(2+Math.random()*5)+'s'
 $('sparkles').append(s)
}
function soundIcon(){
 icon('sound',audio.enabled?'volume':'muted')
 $('sound').title=audio.enabled?'Mute':'Unmute'
 $('sound').setAttribute('aria-label',$('sound').title)
}
soundIcon()
$('sound').onclick=()=>{audio.toggle();soundIcon()}
if(!document.fullscreenEnabled)$('fullscreen').hidden=true
$('fullscreen').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}
}
document.addEventListener('fullscreenchange',()=>icon('fullscreen',document.fullscreenElement?'exit':'full'))
function click(){audio.unlock();audio.effect('click')}
function modal(name,title,html,closable=true){
 if(!dialog)returnFocus=document.activeElement
 dialog=name;$('overlay').hidden=false
 $('heading').textContent=title;$('content').innerHTML=html;$('close').hidden=!closable
 $('panel').scrollTop=0
 for(const el of document.querySelectorAll('main,nav,#hud'))el.inert=true
 $('content').querySelector('.go,button')?.focus({preventScroll:true})
}
function dismiss(){
 dialog='';$('overlay').hidden=true
 for(const el of document.querySelectorAll('main,nav,#hud'))el.inert=false
 returnFocus?.focus?.({preventScroll:true})
}
function close(){
 if(dialog==='finish')return
 click()
 if(mode==='paused')resume()
 else dismiss()
}
$('close').onclick=close
$('overlay').onclick=e=>{if(e.target===$('overlay'))close()}
$('controls').onclick=()=>{
 click()
 const touch=matchMedia('(pointer:coarse),(max-width:760px)').matches
 modal('controls','Controls',`
 <p>Beat seven other Darios in three laps. <strong>Acceleration is automatic.</strong></p>
 ${touch?'<p>Hold the arrows to steer. Hold <strong>Drift</strong> while turning and release for a boost. Tap the item to use it.</p>':
 [['Steer','← →','A D'],['Brake','↓','S'],['Drift','Shift'],['Use item','Space'],['Pause','Esc','P']].map(([label,...keys])=>'<div class="line">'+label+'<em>'+keys.map(k=>'<kbd>'+k+'</kbd>').join(' / ')+'</em></div>').join('')}
 <p><strong>Drift</strong> through a turn and release at blue or gold sparks for a speed boost.</p>
 <p>Collect Dario coins to raise top speed. Every 10 gives a boost. Grab a <strong>?</strong> cube for a turbo, magnet, invincibility or a zap that slows everyone ahead.</p>
 <button class="go" id="got">Got it</button>`)
 $('got').onclick=close
}
$('courses').onclick=()=>{
 click()
 modal('tracks','Courses',tracks.map(({name,level},i)=>
 `<button class="course" data-id="${i}"><canvas width="320" height="280"></canvas><span>${name}<small>${level} · Best ${best(i)?format(best(i)):'—'}</small></span><b></b></button>`
 ).join('')+'<button class="go" id="raceHere">Start race <svg><use href="#fast"/></svg></button>')
 const btns=[...document.querySelectorAll('.course')]
 function select(id){
   selected=id;localStorage.setItem('dario-course',id)
   btns.forEach((el,i)=>{el.classList.toggle('selected',i===id);el.querySelector('b').textContent=i===id?'✓':''})
 }
 btns.forEach((el,i)=>{tracks[i].drawMap(el.querySelector('canvas'));el.onclick=()=>{click();select(i)}})
 select(selected);$('raceHere').onclick=start
}
function notify(msg,duration){
 $('callout').textContent=msg;callout=duration
}
function clearKeys(){pressed.clear();for(const k of Object.keys(keys))keys[k]=false}
function quit(){
 mode='menu';dismiss();clearKeys();audio.quiet()
 $('home').hidden=false;$('world').hidden=$('hud').hidden=$('pauseBtn').hidden=true
 if(world){world.dispose();world=null}
 race=null
 $('start').focus({preventScroll:true})
}
function pause(){
 if(mode!=='racing'&&mode!=='countdown')return
 mode='paused';clearKeys();audio.quiet()
 modal('pause','Paused',`<p>${tracks[selected].name} · Lap ${race.state.lap} / 3</p>
 <button id="continue" class="go">Resume</button><button id="restart">Restart race</button>
 <button id="help">Controls</button><button id="leave">Main menu</button>`)
 $('continue').onclick=close;$('restart').onclick=start;$('leave').onclick=quit
 $('help').onclick=()=>{$('controls').onclick();$('got').textContent='Resume'}
}
function resume(){dismiss();mode=countdown>0?'countdown':'racing';last=performance.now()}
$('pauseBtn').onclick=pause
function finish(){
 mode='finished';clearKeys();audio.quiet();audio.effect('win')
 const s=race.state,t=s.p.finish,record=!best(selected)||t<best(selected)
 if(record)localStorage.setItem('dario-best-'+selected,t)
 $('count').textContent='FINISH!'
 celebrate()
 setTimeout(()=>{
   if(mode!=='finished')return
   const rows=[...s.drivers].sort((a,b)=>a.finish&&b.finish?a.finish-b.finish:b.d-a.d)
   modal('finish',s.rank===1?'Victory!':ordinal(s.rank)+' place',`
    <p>${tracks[selected].name} · ${format(t)} ${record?'<strong>New best!</strong>':''}</p>
    <div class="standings">${rows.map((r,i)=>`<div class="line ${r.player?'you':''}">${i+1}<i class="face" style="border-color:${r.color}"></i><span>${r.name}${r.player?' (You)':''}</span>${r.finish?format(r.finish):Math.round(3*tracks[selected].length+46-r.d)+' m left'}</div>`).join('')}</div>
    <button class="go" id="again">Race again</button><button id="menuBtn">Main menu</button>`,false)
   $('again').onclick=start;$('menuBtn').onclick=quit
 },1100)
}
async function start(){
 if(mode==='loading')return
 click();dismiss();clearKeys();mode='loading';$('loading').hidden=false
 $('start').blur();$('count').textContent='';notify('',0)
 try{
   await poster.decode();await document.fonts.ready
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   if(!renderer)renderer=makeRenderer($('world'))
   world?.dispose()
   race=newRace(tracks[selected],notify)
   const s=race.state
   world=makeWorld(renderer,tracks[selected],poster,s.drivers,s.objects)
   clock=0;countdown=3;previousCount=-1
   world.render(0,.016,s.p,0)
   $('home').hidden=true;$('world').hidden=$('hud').hidden=$('pauseBtn').hidden=false
   mode='countdown';last=performance.now();hud(s);tickCount()
   if(document.hidden)pause()
 }catch(err){
   console.error(err);quit()
   modal('error','Pit stop','<p>Couldn’t load the race. Check that WebGL 2 is enabled and reload the page.</p><button class="go" id="retry">Try again</button>')
   $('retry').onclick=start
 }finally{$('loading').hidden=true}
}
$('start').onclick=start
function activate(){if(mode==='racing')race.use()}
$('held').onclick=activate
function press(id,key,down){
 if(down)pressed.set(id,key);else pressed.delete(id)
 keys[key]=[...pressed.values()].includes(key)
}
for(const el of document.querySelectorAll('[data-key]')){
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);press(e.pointerId,el.dataset.key,true)}
 el.onlostpointercapture=e=>press(e.pointerId,el.dataset.key,false)
}
const mapping={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyS:'brake',ArrowDown:'brake',ShiftLeft:'drift',ShiftRight:'drift',KeyZ:'drift'}
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey)return
 if(e.code==='Escape'||e.code==='KeyP'){
   if(!e.repeat){if(dialog)close();else pause()}
   return
 }
 if(dialog)return
 if(mode==='menu'&&e.code==='Enter'&&!e.target.closest('button')){e.preventDefault();start();return}
 if(!['racing','countdown'].includes(mode))return
 if(mapping[e.code]){e.preventDefault();press(e.code,mapping[e.code],true)}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)activate()}
})
document.addEventListener('keyup',e=>{if(mapping[e.code])press(e.code,mapping[e.code],false)})
addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
function hud(s){
 const n=ordinal(s.rank)
 const show=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
 show('lap',String(s.lap));show('coins',String(s.coins).padStart(2,'0'));show('time',format(s.p.finish||s.elapsed))
 if($('position').textContent!==n)$('position').innerHTML=n[0]+'<sup>'+n.slice(1)+'</sup>'
 show('kmh',String(Math.round(s.p.v*3.6)))
 const power=s.item?items[s.item]:s.star>0?['★',Math.ceil(s.star)+'s']:s.magnet>0?['∩',Math.ceil(s.magnet)+'s']:['?','ITEM']
 show('item',power[0]);show('itemLabel',power[1]);$('held').classList.toggle('ready',!!s.item)
 $('meter').style.width=(s.p.v/62*100)+'%';$('meter').style.backgroundColor=s.p.boost>0?'#ffe338':'#08efff'
 tracks[selected].drawMap($('map'),[...s.drivers.slice(1),s.p])
}
function tickCount(){
 const n=Math.max(0,Math.ceil(countdown))
 if(previousCount!==n){
   $('count').textContent=n||'GO!';audio.effect(n?'ready':'go');previousCount=n
 }
}
function loop(now){
 requestAnimationFrame(loop)
 if(!['countdown','racing'].includes(mode))return
 const dt=Math.min(.12,Math.max(0,(now-last)/1000))
 last=now;clock+=dt
 if(mode==='countdown'){
   countdown-=dt;tickCount()
   if(countdown<=0)mode='racing'
 }else{
   race.update(dt,keys)
   if(race.state.elapsed>.81)$('count').textContent=''
 }
 if(callout>0&&(callout-=dt)<=0)$('callout').textContent=''
 const s=race.state
 world.render(clock,dt,s.p,s.charge);hud(s);feedback(clock,s)
 if(s.finished)finish()
}
requestAnimationFrame(loop)
