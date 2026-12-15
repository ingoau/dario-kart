import * as T from './assets/three.module.min.js'
import {V,clamp} from './circuits.js'
import {surface,texture,pavement,space,planet,faceTexture,sign} from './art.js'

const PI=Math.PI,box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,18,12),plane=new T.PlaneGeometry()
const wheel=new T.CylinderGeometry(1,1,1,24).rotateZ(PI/2)
function mesh(parent,geo,mat,x=0,y=0,z=0,a=1,b=1,c=1){
 const obj=new T.Mesh(geo,mat)
 obj.position.set(x,y,z);obj.scale.set(a,b,c);parent.add(obj);return obj
}
const plain=(color,map=null)=>new T.MeshBasicMaterial({color,map,side:T.DoubleSide})
const imageMat=map=>plain(0xffffff,map)
function place(obj,f,x=0,y=0){
 obj.position.copy(f.p).addScaledVector(f.r,x).addScaledVector(f.u,y);obj.quaternion.copy(f.q)
}
// Bake the fixed kart pieces together so each driver costs just one lit draw call.
function body(color){
 const pos=[],norm=[],rgb=[]
 function part(geo,tint,x,y,z,w,h,d,angle=0){
   const g=geo.index?geo.toNonIndexed():geo.clone()
   g.scale(w,h,d);g.rotateX(angle);g.translate(x,y,z)
   const c=new T.Color(tint)
   pos.push(...g.attributes.position.array);norm.push(...g.attributes.normal.array)
   for(let i=0;i<g.attributes.position.count;i++)rgb.push(c.r,c.g,c.b)
   g.dispose()
 }
 const dark=0x151733,white=0xffffff
 part(box,dark,0,.44,0,1.75,.32,2.68)
 part(ball,color,0,.68,-.14,1.16,.52,1.62)
 part(ball,white,0,.81,-.3,.24,.46,1.42)
 part(ball,color,0,1.22,.04,.59,.52,.47)
 part(box,color,0,.78,1.01,1.54,.61,.68)
 part(box,white,0,.91,1.36,1.3,.08,.025)
 for(const s of [-1,1]){
   part(ball,color,s*.63,1.32,-.26,.25,.24,.51,.41)
   part(ball,white,s*.62,1.31,-.68,.22,.21,.21)
   part(box,dark,s*.62,1.08,1.02,.1,.52,.11)
   part(box,color,s*.99,1.29,1.13,.08,.29,.53,-.15)
   part(box,0xffdc66,s*.54,.765,1.36,.34,.15,.04)
   part(ball,0xbcccd3,s*.38,.48,1.29,.21,.21,.26)
   part(ball,dark,s*.38,.48,1.39,.167,.167,.2)
   for(const z of [-.94,.88]){
     part(wheel,0x151426,s*1.08,.52,z,.62,.518,.518)
     for(const x of [.95,1.19])part(wheel,0x282739,s*x,.52,z,.05,.524,.524)
     part(wheel,0x3efaff,s*1.4,.52,z,.04,.41,.41)
     part(wheel,dark,s*1.43,.52,z,.025,.34,.34)
     part(wheel,0xabbcda,s*1.46,.52,z,.03,.23,.23)
     part(wheel,color,s*1.48,.52,z,.03,.15,.15)
   }
 }
 part(box,color,0,1.33,1.16,2,.115,.48,-.14)
 part(box,white,0,1.35,1.406,1.9,.045,.025)
 const geometry=new T.BufferGeometry()
 for(const [k,v] of Object.entries({position:pos,normal:norm,color:rgb}))geometry.setAttribute(k,new T.Float32BufferAttribute(v,3))
 return geometry
}
function ribbon(parent,track,x,y,x2,y2,material,repeat=1){
 const g=new T.BufferGeometry(),points=[],uv=[],ind=[],n=Math.ceil(track.length/1.4)
 for(let i=0;i<=n;i++){
   const f=track.frame(track.length*i/n)
   for(const [dx,dy] of [[x,y],[x2,y2]])points.push(...f.p.clone().addScaledVector(f.r,dx).addScaledVector(f.u,dy).toArray())
   uv.push(0,i/n*repeat,1,i/n*repeat)
   const k=i*2
   if(i<n)ind.push(k,k+1,k+2,k+1,k+3,k+2)
 }
 g.setIndex(ind);g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 return mesh(parent,g,material)
}
function billboard(scene,mat,width,height,f,x,y){
 const obj=mesh(scene,plane,mat,0,0,0,width,height,1)
 place(obj,f,x,y);return obj
}
export function makeRenderer(canvas){
 const context=canvas.getContext('webgl2',{antialias:false,powerPreference:'high-performance',alpha:false})
 if(!context)throw new Error('WebGL 2 unavailable')
 const info=context.getExtension('WEBGL_debug_renderer_info')
 const renderer=new T.WebGLRenderer({canvas,context})
 renderer.software=info&&/swiftshader|llvmpipe|software/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL))
 renderer.setClearColor(0x15133b)
 return renderer
}
export function makeWorld(renderer,track,poster,drivers,objects){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1,.12,1050)
 scene.fog=new T.FogExp2([0x482b99,0x162b83,0xaa396d][track.theme],.0053)
 const ambient=new T.HemisphereLight(0xfffaff,0xa9afff,1.85)
 scene.add(ambient)
 const sun=new T.DirectionalLight(0xffedde,2.35);sun.position.set(-15,32,7);scene.add(sun)
 const blue=new T.DirectionalLight(0x52bfff,2.7);blue.position.set(4,1,-6);scene.add(blue)
 const face=faceTexture(poster),portrait=imageMat(face)
 const sky=mesh(scene,new T.SphereGeometry(790,56,32),imageMat(space(track.theme)))
 sky.material.side=T.BackSide;sky.material.fog=false
 const planetMap=planet(track.theme),planets=[]
 for(let i=0;i<3;i++){
   const p=new T.Sprite(new T.SpriteMaterial({map:planetMap,fog:false,depthWrite:false}))
   p.scale.setScalar(380-i*60);scene.add(p);planets.push(p)
 }
 const road=pavement(track.theme);road.wrapT=T.RepeatWrapping;road.anisotropy=renderer.software?1:4
 ribbon(scene,track,-10,0,10,0,imageMat(road),Math.round(track.length/20))
 const white=plain(0xfffee7),navy=plain(0x1d1459),gold=plain(0xffb526),cyan=plain(0x40edff)
 const rail=surface(256)
 rail.fillStyle='#170d49';rail.fillRect(0,0,256,256)
 rail.fillStyle='#ffb124';rail.fillRect(0,10,256,230)
 rail.fillStyle='#fff7b5';rail.fillRect(0,92,256,70)
 rail.fillStyle='#301659';rail.fillRect(0,0,25,256)
 const railTex=texture(rail);railTex.wrapT=T.RepeatWrapping;railTex.wrapS=T.RepeatWrapping
 const mark=imageMat(railTex)
 for(const s of [-1,1]){
   const x=s*10
   ribbon(scene,track,x,-.7,x,.74,navy)
   ribbon(scene,track,x,.74,x+s*.32,.74,white)
   ribbon(scene,track,x-.01*s,.21,x-.01*s,.68,mark,Math.round(track.length/4))
   ribbon(scene,track,x-.16*s,.02,x-.36*s,.02,white)
   ribbon(scene,track,x,-.72,x,-.44,cyan)
 }
 const start=track.frame(46)
 const grid=billboard(scene,imageMat(sign('grid')),20,3,start,0,.04);grid.rotateX(-PI/2)
 const banner=imageMat(sign('banner',face))
 for(const s of [-1,1]){
   for(const [x,h,m] of [[10.5,1.3,navy],[10, .18,cyan],[11,.2,gold]]){
     const post=mesh(scene,box,m,0,0,0,h,12,1.2)
     place(post,start,x*s,5.3)
   }
 }
 billboard(scene,banner,23,5.7,start,0,9.2)
 const ringGeo=new T.TorusGeometry(12,.24,7,50,PI)
 const ringMats=[plain(0xff42bd),plain(0x41ffff),plain(0xffee5a)]
 for(let i=0;i<3;i++)for(let j=0;j<8;j++){
   const f=track.frame(track.length*(.19+i*.32)+j*7)
   place(mesh(scene,ringGeo,ringMats[(i+j)%3]),f)
 }
 for(let i=0;i<12;i++){
   const f=track.frame(track.length*(i+.58)/12),s=i%2?1:-1
   place(mesh(scene,box,navy,0,0,0,.8,5,.8),f,s*15,.65)
   const panel=new T.Group();scene.add(panel);place(panel,f,s*15,8);panel.rotateY(-s*.5);panel.rotateZ(s*.21)
   mesh(panel,box,ringMats[i%3],0,0,0,8.9,10.6,.35)
   mesh(panel,plane,portrait,0,0,.21,8.2,10,1)
 }
 const coin=imageMat(sign('coin',face));coin.transparent=true;coin.alphaTest=.1
 const item=imageMat(sign('item')),pad=imageMat(sign('pad'))
 for(const o of objects){
   const f=track.frame(o.d)
   if(o.type==='coin')o.model=billboard(scene,coin,1.65,1.65,f,o.x,1.46)
   else if(o.type==='item'){
     o.model=mesh(scene,box,item,0,0,0,1.9,1.9,1.9);place(o.model,f,o.x,1.75)
   }else{
     o.model=billboard(scene,pad,5.6,5.4,f,o.x,.095);o.model.rotateX(-PI/2)
   }
   o.f=f
 }
 const shade=surface(128)
 const grad=shade.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'#0b0629fd');grad.addColorStop(.68,'#0e0838bd');grad.addColorStop(1,'#18002100')
 shade.fillStyle=grad;shade.fillRect(0,0,128,128)
 const shadow=imageMat(texture(shade));shadow.transparent=true;shadow.depthWrite=false
 const paint=new T.MeshPhongMaterial({vertexColors:true,shininess:28,specular:0x9696b9})
 const badge=surface(256,128)
 badge.fillStyle='#fff';badge.beginPath();badge.ellipse(128,64,119,62,0,0,PI*2);badge.fill()
 badge.textAlign='center';badge.font='italic 110px Race';badge.fillStyle='#dc112b';badge.fillText('D',121,104)
 const emblem=imageMat(texture(badge));emblem.transparent=true
 const fire=plain(0xff9225),core=plain(0xffff93)
 const exhaust=new T.ConeGeometry(.19,1,10).rotateX(PI/2)
 for(const d of drivers){
   const kart=d.kart=new T.Group();scene.add(kart)
   mesh(kart,body(d.color),paint)
   mesh(kart,plane,shadow,0,.055,.03,4.5,4.7,1).rotation.x=-PI/2
   d.face=mesh(kart,plane,portrait,0,2.38,.27,1.48,1.8,1)
   d.face.rotation.z=.3
   d.flames=new T.Group();kart.add(d.flames)
   for(const s of [-1,1]){
     mesh(d.flames,exhaust,fire,.38*s,.48,2.18,1.34,1.34,1.55)
     mesh(d.flames,exhaust,core,.38*s,.48,1.85,1.49,1.49,.86)
   }
   if(d.player){
     mesh(kart,plane,emblem,0,.79,1.393,.66,.34)
     const glow=plain(0x8deeff)
     d.sparks=[]
     for(const s of [-1,1])for(let j=0;j<9;j++){
       const spark=mesh(kart,box,glow,s*1.15,.1,1,.05,.06,.39)
       spark.rotation.y=s*(.16+j*.065);d.sparks.push(spark)
     }
   }
 }
 let lastW,lastH,quality=renderer.software?.65:Math.min(devicePixelRatio*1.18,1.75),smooth=0,slow=0
 function resize(){
   lastW=innerWidth;lastH=innerHeight;camera.aspect=lastW/lastH
   renderer.setPixelRatio(Math.min(quality,Math.sqrt(2350000/(lastW*lastH))))
   renderer.setSize(lastW,lastH,false)
 }
 resize()
 function render(time,dt,player,charge){
   if(lastW!==innerWidth||lastH!==innerHeight)resize()
   if(dt>.033)slow++;else slow=Math.max(0,slow-1)
   if(slow>70&&quality>.7){quality=Math.max(.7,quality*.8);resize();slow=0}
   for(const d of drivers){
     const f=track.frame(d.d)
     const rel=T.MathUtils.euclideanModulo(d.d-player.d+track.length/2,track.length)-track.length/2
     d.kart.visible=d.player||(rel>-3.8&&rel<280)
     if(!d.kart.visible)continue
     place(d.kart,f,d.x,.035)
     d.kart.rotateY(d.stun>0?d.stun*10:-(d.steer||0)*(d.drifting?.44:.19))
     d.face.rotation.z=.29+Math.sin(time*6+d.x)*.04+(d.steer||0)*.18
     d.flames.visible=d.boost>0;d.flames.scale.z=1+.13*Math.sin(time*75)
     if(d.player)for(let i=0;i<d.sparks.length;i++){
       const spark=d.sparks[i]
       spark.visible=charge>.1
       if(!spark.visible)continue
       const p=(time*4.3+i*.354)%1,s=Math.sign(spark.position.x)
       spark.position.set(s*(1.18+p*(.4+i%4*.24)),.07+p*p*(i%5)*.16,1+p*1.5)
       spark.material.color.setHex(charge>1.15?0xffcb19:0x6bffff)
     }
   }
   for(const o of objects){
     const dist=T.MathUtils.euclideanModulo(o.d-player.d+15,track.length)
     o.model.visible=dist<240&&o.used<=0
     if(o.model.visible&&o.type!=='pad'){
       place(o.model,o.f,o.x,(o.type==='coin'?1.41:1.68)+.17*Math.sin(time*4+o.d))
       if(o.type==='item'){o.model.rotateY(time*1.7);o.model.rotateZ(.35)}
       else o.model.rotateY(.74*Math.sin(time*3+o.d*.05))
     }
   }
   const f=track.frame(player.d),portraitMode=camera.aspect<1
   const back=portraitMode?10.2:8.3
   smooth+=(player.x-smooth)*(1-Math.exp(-dt*11))
   camera.position.copy(f.p).addScaledVector(f.r,smooth*.94).addScaledVector(f.u,portraitMode?5.1:4.3).addScaledVector(f.t,-back)
   camera.up.copy(f.u).lerp(V(0,1,0),.33).normalize()
   const aim=track.frame(player.d+12)
   const bend=aim.p.clone().sub(f.p).dot(f.r)
   camera.lookAt(aim.p.addScaledVector(f.r,smooth*.87-(portraitMode?.65:.18)*bend).addScaledVector(f.u,portraitMode?2.15:1.8))
   camera.fov+=((portraitMode?72:61)+(player.boost>0?10:player.v*.045)-camera.fov)*(1-Math.exp(-dt*5))
   camera.updateProjectionMatrix()
   sky.position.copy(camera.position)
   planets.forEach((p,i)=>{
     const a=.58+i*PI*2/3+track.theme*.27
     p.position.copy(camera.position).add(V(Math.sin(a)*470,140-i*27,-Math.cos(a)*470))
   })
   renderer.render(scene,camera)
 }
 function dispose(){
   const resources=new Set()
   scene.traverse(m=>{if(m.geometry)resources.add(m.geometry);if(m.material){resources.add(m.material);if(m.material.map)resources.add(m.material.map)}})
   resources.forEach(r=>r.dispose())
 }
 return {render,dispose}
}
