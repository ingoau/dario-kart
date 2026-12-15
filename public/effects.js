const canvas=document.getElementById('effects'),c=canvas.getContext('2d')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const flecks=Array.from({length:88},()=>[Math.random(),Math.random(),Math.random()])
let active=false
export function feedback(t,state){
 if(reduced)return
 const w=innerWidth,h=innerHeight
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const boost=state.p.boost>0
 if(!active&&!boost&&state.magnet<=0)return
 active=boost||state.magnet>0
 c.clearRect(0,0,w,h)
 if(!active)return
 if(state.star>0||state.magnet>0){
   const color=state.star>0?'hsl('+t*310+' 100% 70%)':'#4deeff'
   c.save();c.shadowColor=color;c.shadowBlur=30;c.lineWidth=5;c.strokeStyle=color
   c.strokeRect(0,0,w,h);c.restore()
 }
 if(!boost)return
 c.save();c.translate(w/2,h*.46)
 for(const [a,b,d] of flecks){
   const r=(b+t*1.8)%1
   const x=Math.cos(6.283*a)*w*.72,y=Math.sin(6.283*a)*h*.76
   c.globalAlpha=r*.71
   c.strokeStyle=d>.5?'#fff':'#81ffff';c.lineWidth=d*2+.5
   c.beginPath();c.moveTo(x*(.46+r*.48),y*(.46+r*.48));c.lineTo(x*(.48+r*.59),y*(.48+r*.59));c.stroke()
 }
 c.restore()
}
export function celebrate(){
 if(reduced)return
 const palette=['#ffe14c','#ff407b','#44ffff','#ac51ff','#29ff98']
 for(let i=0;i<52;i++){
   const el=document.createElement('i'),face=i%5===0
   el.className=face?'face':''
   el.style.cssText='position:fixed;z-index:4;pointer-events:none;left:'+Math.random()*98+'%;top:-60px;'+(face?'font-size:21px;':'width:11px;height:17px;background:'+palette[i%5])
   document.body.append(el)
   const falling=el.animate([{transform:'translateY(0) rotate(0)'},{transform:'translateY(120vh) rotate('+(Math.random()-.5)*1000+'deg)'}],{duration:1550+Math.random()*2200,delay:Math.random()*820})
   falling.onfinish=()=>el.remove()
 }
}
