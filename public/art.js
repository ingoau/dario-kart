import * as T from './assets/three.module.min.js'

export function surface(w,h=w){
 const c=document.createElement('canvas')
 c.width=w;c.height=h;return c.getContext('2d')
}
export function texture(c){
 const t=new T.CanvasTexture(c.canvas)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=1
 return t
}
export function faceTexture(poster){
 const c=surface(256,312)
 c.translate(128,156);c.scale(1.17,1.17);c.rotate(.453)
 c.drawImage(poster,-282,-717)
 return texture(c)
}
export function pavement(theme){
 const c=surface(1024),colors=[
 ['#ef206c','#fe6546','#ffd541','#9ae532','#15dfba','#12ceff','#467fff','#9752fd','#e547ef','#f1278a'],
 ['#7131df','#4749ff','#009fde','#3afaea','#1ebaff','#2277fd','#9859fc','#ec4de0','#bc42f3','#5931c5'],
 ['#fd3774','#fe5955','#ff922d','#ffd858','#ff7028','#ff4c46','#f52e86','#c043cf','#9342df','#ec2875']
 ][theme]
 const g=c.createLinearGradient(0,0,1024,0)
 colors.forEach((v,i)=>g.addColorStop(i/9,v))
 c.fillStyle=g;c.fillRect(0,0,1024,1024)
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
  const x=i*128,y=j*128
  const light=c.createLinearGradient(x,y,x+38,y+140)
  light.addColorStop(0,'#0d025f55');light.addColorStop(.45,(i+j)%2?'#ffffff29':'#fff1');light.addColorStop(1,'#0b006656')
  c.fillStyle=light;c.fillRect(x,y,128,128)
  c.lineWidth=4;c.strokeStyle='#1b175888';c.strokeRect(x,y,128,128)
  c.lineWidth=2;c.strokeStyle='#ffffff66';c.strokeRect(x+4,y+4,120,120)
  c.fillStyle='#ffffff24'
  for(let a=0;a<10;a++)for(let b=0;b<10;b++) c.fillRect(x+9+a*12,y+9+b*12,3,3)
 }
 for(let i=0;i<10;i++){
   const x=30+Math.random()*964
   const shine=c.createLinearGradient(x-50,0,x+50,0)
   shine.addColorStop(0,'#fff0');shine.addColorStop(.5,'#fff2');shine.addColorStop(1,'#fff0')
   c.fillStyle=shine;c.fillRect(x-50,0,100,1024)
 }
 return texture(c)
}
export function space(theme){
 const c=surface(2048,1024);c.scale(2/3,2/3)
 const g=c.createLinearGradient(0,0,0,1536)
 const colors=[['#010427','#15155f','#75429c','#081650'],['#020524','#10287a','#108cae','#070a3d'],['#160624','#60236e','#ff785f','#301149']][theme]
 colors.forEach((v,i)=>g.addColorStop([0,.41,.56,.82][i],v))
 c.fillStyle=g;c.fillRect(0,0,3072,1536)
 c.globalCompositeOperation='lighter'
 function glow(x,y,r,color){
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,color);g.addColorStop(1,'#0000')
   c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
 }
 for(let i=0;i<1650;i++){
   const x=Math.random()*3072,y=615+Math.sin(x/244.46)*118+Math.sin(x/71)*15+(Math.random()+Math.random()-1)*130
   const col=['#662cee19','#116bf31b','#ee45bb0a'][i%3]
   const r=8+Math.random()*85
   glow(x,y,r,col)
   if(x<r)glow(x+3072,y,r,col)
   if(x>3072-r)glow(x-3072,y,r,col)
 }
 for(let i=0;i<10400;i++){
   const x=Math.random()*3072,y=Math.random()*1536,r=Math.random()**5*1.65+.4
   c.fillStyle='#d6eaff';c.fillRect(x,y,r,r)
   if(r>1.91){
     glow(x,y,11,'#61aeffbb')
     c.fillStyle='#97efffa1';c.fillRect(x-4,y,10,1);c.fillRect(x,y-4,1,10)
   }
 }
 for (let i=0;i<11;i++){
   const x=112+i*273,y=492+Math.random()*208,r=45+Math.random()*60
   const col=['#ffbd50','#fe5693','#62eeff','#a48aff'][i%4]
   glow(x,y,r,col+'50')
   for(let j=0;j<100;j++){
     const a=j*2.4,rad=r*(.45+Math.random()*.55)
     for(let k=0;k<15;k++){
       const f=rad*(.98-k*.042)
       c.fillStyle=col+(Math.floor(255*(1-k/15))).toString(16).padStart(2,'0')
       c.fillRect(x+f*Math.cos(a),y+f*Math.sin(a)+f*f/380,1.8,1.8)
     }
   }
 }
 const tex=texture(c);tex.wrapS=T.RepeatWrapping
 return tex
}
export function planet(theme){
 const c=surface(768)
 c.translate(384,384);c.rotate(-.36)
 const g=c.createRadialGradient(-106,-140,4,0,0,184)
 const col=['#00aaff','#b11afe','#ff762c'][theme]
 for(const [a,b] of [[0,'#ffffed'],[.27,col],[.8,'#241660'],[.96,'#331373'],[1,'#ffaacc']])g.addColorStop(a,b)
 c.shadowColor=col;c.shadowBlur=42
 for(let i=0;i<2;i++){
   c.strokeStyle=i?'#ffe8ad':'#fdb7ee';c.lineWidth=9
   for(let j=0;j<6;j++){
     c.beginPath();c.ellipse(0,0,278+j*14,57+j*3,0,i?0:Math.PI,i?Math.PI:2*Math.PI);c.stroke()
   }
   if(!i){
     c.beginPath();c.arc(0,0,184,0,Math.PI*2);c.fillStyle=g;c.fill()
     c.save();c.clip();c.shadowBlur=0
     for(let k=0;k<70;k++){
       c.beginPath();c.ellipse(0,Math.random()*460-300,300,90,0,0,Math.PI)
       c.lineWidth=Math.random()*12;c.strokeStyle=k%2?'#fff1':'#16043413';c.stroke()
     }
     c.restore()
   }
 }
 return texture(c)
}
export function sign(type,face){
 const c=surface(type==='banner'?1024:256,256),w=c.canvas.width
 const g=c.createLinearGradient(0,0,w,256)
 ;['#00efff','#3d3ef8','#b427fa','#ff2350'].forEach((col,i)=>g.addColorStop(i/3,col))
 c.fillStyle=g;c.fillRect(0,0,w,256);c.strokeStyle='white';c.lineWidth=12;c.strokeRect(0,0,w,256)
 c.fillStyle='white';c.textAlign='center';c.textBaseline='middle'
 c.shadowColor='#22074e';c.shadowBlur=10;c.shadowOffsetY=7
 if(type==='banner'){
   c.fillStyle='#080b38';c.fillRect(10,10,w-20,236)
   for(const x of [28,839]){
     c.save();c.translate(x+80,128);c.rotate(-.16);c.drawImage(face.image,-80,-99,160,198);c.restore()
   }
   c.font='italic 94px Race';c.fillStyle='#fff';c.fillText('DARIO KART',512,132,610)
   for(let i=0;i<21;i++)for(let j=0;j<2;j++)if((i+j)%2)c.fillRect(197+i*30,187+j*22,30,22)
 }else if(type==='pad'){
   c.fillStyle='#ff7615';c.fillRect(9,8,238,240)
   c.strokeStyle='#ffff62';c.lineWidth=35
   for(let i=0;i<3;i++){c.beginPath();c.moveTo(16,91+i*70);c.lineTo(128,36+i*70);c.lineTo(240,91+i*70);c.stroke()}
 }else if(type==='coin'){
   c.clearRect(0,0,256,256);c.shadowBlur=0;c.shadowOffsetY=0
   c.fillStyle='#fff39c';c.beginPath();c.arc(128,128,127,0,Math.PI*2);c.fill()
   c.strokeStyle='#ffaf0d';c.lineWidth=18;c.beginPath();c.arc(128,128,113,0,Math.PI*2);c.stroke()
   c.beginPath();c.arc(128,128,103,0,Math.PI*2);c.clip();c.drawImage(face.image,20,-4,216,260)
 }else if(type==='grid'){
   c.fillStyle='#111332';c.fillRect(0,0,256,256);c.fillStyle='white'
   for(let i=0;i<8;i++)for(let j=0;j<2;j++)if((i+j)%2)c.fillRect(i*32,j*128,32,128)
 }else{c.font='210px Race';c.fillText('?',128,145)}
 return texture(c)
}
