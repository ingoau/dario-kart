import * as T from './assets/three.module.min.js'

export const courses = [
  {name:'Rainbow Rush',level:'Easy',theme:0,
   pts:[[0,0,0],[0,3,-130],[65,16,-205],[176,29,-188],[233,19,-123],[286,3,-40],[401,0,-47],[451,12,59],[363,33,135],[216,5,130],[134,0,212],[35,15,186],[0,5,100]]},
  {name:'Dario Double Loop',level:'Medium',theme:1,
   pts:[[0,0,0],[0,0,-110],[28,8,-184],[122,26,-229],[195,37,-156],[156,40,-58],[36,37,5],[-78,24,36],[-144,0,128],[-63,-22,234],[62,-12,196],[142,2,113],[100,6,63],[16,0,63]]},
  {name:'Cosmic Corkscrew',level:'Hard',theme:2,
   pts:[[0,0,0],[0,12,-108],[-60,25,-161],[-49,4,-246],[40,-8,-250],[124,6,-143],[187,31,-188],[177,36,-312],[267,16,-325],[341,0,-210],[306,-7,-114],[190,-3,-63],[283,15,62],[206,36,151],[110,24,124],[73,6,57],[20,0,62]]}
]
export const V=(...args)=>new T.Vector3(...args)
export const clamp=T.MathUtils.clamp
export function circuit(id){
 const config=courses[id],path=new T.CatmullRomCurve3(config.pts.map(p=>V(...p)),true)
 path.arcLengthDivisions=2600
 const length=path.getLength(), n=Math.ceil(length),samples=[]
 const at=d=>path.getPointAt(((d/length)%1+1)%1)
 const Y=V(0,1,0)
 for(let i=0;i<n;i++){
   const d=length*i/n,p=at(d),t=at(d+1).sub(at(d-1)).normalize(),r=t.clone().cross(Y).normalize()
   const turn=at(d+10).add(at(d-10)).addScaledVector(p,-2).dot(r)/100
   r.applyAxisAngle(t,clamp(turn*12,-.43,.43))
   const u=r.clone().cross(t)
   samples.push({p,t,r,u,turn,q:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(r,u,t.clone().negate()))})
 }
 function frame(d){
   const i=(((d/length)%1+1)%1)*n,j=Math.floor(i)%n,k=i-Math.floor(i),a=samples[j],b=samples[(j+1)%n]
   const lerp=key=>a[key].clone().lerp(b[key],k)
   return {p:lerp('p'),r:lerp('r'),u:lerp('u'),t:lerp('t'),q:a.q.clone().slerp(b.q,k),turn:a.turn+(b.turn-a.turn)*k}
 }
 const points=samples.filter((_,i)=>i%4===0).map(s=>s.p)
 const bounds=new T.Box3().setFromPoints(points),center=bounds.getCenter(V()),size=bounds.getSize(V())
 function drawMap(canvas,drivers=[]){
   const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,s=Math.min((w-48)/size.x,(h-48)/size.z)
   const xy=p=>[w/2+(p.x-center.x)*s,h/2+(p.z-center.z)*s]
   ctx.clearRect(0,0,w,h)
   ctx.beginPath()
   for(const p of points)ctx.lineTo(...xy(p))
   ctx.closePath()
   ctx.lineJoin='round'
   for(const [color,l] of [['#060622ca',19],['#ffffffcf',10]]){
     ctx.lineWidth=l;ctx.strokeStyle=color;ctx.stroke()
   }
   const [x,y]=xy(frame(46).p)
   ctx.fillStyle='#ffe027';ctx.fillRect(x-14,y-5,28,10)
   for(const d of drivers){
     ctx.beginPath();ctx.arc(...xy(frame(d.d).p),d.player?14:9,0,Math.PI*2)
     ctx.fillStyle=d.color;ctx.fill();ctx.lineWidth=d.player?6:3;ctx.strokeStyle=d.player?'#fff793':'#141342';ctx.stroke()
   }
 }
 return {...config,length,frame,drawMap}
}
