import * as T from './vendor/three.module.min.js'
import {Build,sled,scenery,terrain,lantern} from './models.js'
import {ground,hill,random,clamp,mix} from './run.js'
import {panorama,sky} from './sky.js'

const vertex=`
  attribute vec3 tint;
  varying vec3 col,world;
  void main() {
    col=tint;
    vec4 p=modelMatrix*vec4(position,1.);
    world=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`
const fragment=`
  varying vec3 col,world;
  uniform vec3 rider;
  uniform vec3 lamps[6];
  uniform float light,flash;
  void main() {
    float dist=length(world-cameraPosition);
    float fog=1.-exp(-dist*dist*.00034-dist*.002);
    vec3 c=col;
    #ifdef OBSTACLE
      // Fade near misses where a branch would pass between camera and sled.
      vec2 ray=mix(rider.xy,cameraPosition.xy,clamp((world.z-rider.z)/(cameraPosition.z-rider.z),0.,1.));
      float fade=smoothstep(.55,2.9,world.z-rider.z)*(1.-smoothstep(1.2,2.55,abs(world.x-ray.x)));
      if(fade>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
    #endif
    vec2 delta=world.xz-rider.xz;
    #ifdef FLOOR
      float side=abs(world.x-3.6*sin(-world.z*.023)+2.2*sin(-world.z*.037));
      c*=vec3(.88,.92,1.)*(1.-.34*smoothstep(4.,16.,side));
      vec2 spot=delta*vec2(.5,.33);
      float warmth=exp(-dot(spot,spot))*(.22+.78*light)*exp(-rider.y*.55);
      c=mix(c,vec3(1.,.67,.38),warmth*.75)+vec3(.18,.18,.09)*warmth;
      vec2 footprint=delta*vec2(1.13,.65);
      c*=1.-.54*exp(-dot(footprint,footprint))/(1.+rider.y*.6);
      for(int i=0;i<6;i++) {
        vec2 v=world.xz-lamps[i].xz;
        float glow=exp(-dot(v,v)*.34)*lamps[i].y;
        c=mix(c,vec3(1.,.485,.145),glow*.92)+vec3(.29,.25,.14)*glow;
      }
      c+=vec3(.21,.15,.06)*flash*exp(-dot(delta,delta)*.06);
    #endif
    #ifndef PLAYER
      c*=.74+.26*light;
      c=mix(c,vec3(.435,.59,.91),fog);
    #else
      c+=vec3(.15,.047,.009)*light;
    #endif
    gl_FragColor=vec4(c,1.);
  }`

function shade(uniforms,defines={}) {
  return new T.ShaderMaterial({uniforms,defines,side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment})
}

function shadows(row) {
  const b=new Build()
  for(const o of row.obstacles) {
    const t=o.type==='tree'
    const s=o.size
    const project=(len,w)=>{
      const x=o.x+(-len+.32*w)*s,d=o.d-(len*.32+w)*s
      return [x,ground(x,d)+.065,-d]
    }
    const corners=t?[[0,.26],[.82,.26],[.82,1.39],[2.24,.87],[2.08,1.24],[3.54,.66],[3.36,1],[5.45,0]]:[[0,.85],[.8,1],[1.57,.55],[1.9,0]]
    for(let j=1;j<corners.length;j++){
      const [x,w]=corners[j-1],[u,v]=corners[j]
      b.quad(project(x,w),project(u,v),project(u,-v),project(x,-w),0x3b5baf)
    }
    for(let j=0;j<10;j++) {
      const p=k=>project(Math.cos(k*.62832)*.93,Math.sin(k*.62832)*.91)
      b.tri(project(0,0),p(j),p(j+1),0x3657a8)
    }
  }
  return b.geo()
}
function dynamic(num,mat) {
  const geo=new T.BufferGeometry()
  for(const attr of ['position','tint']) geo.setAttribute(attr,new T.BufferAttribute(new Float32Array(3*num),3).setUsage(T.DynamicDrawUsage))
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  return (scene=>{
    scene.add(mesh)
    return b=>{
      geo.attributes.position.array.set(b.p)
      geo.attributes.tint.array.set(b.c)
      geo.attributes.position.needsUpdate=geo.attributes.tint.needsUpdate=true
      geo.setDrawRange(0,b.p.length/3)
    }
  })
}

function cloud(scene,n,glow,uniforms){
  const geo=new T.BufferGeometry()
  const mat=new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    blending:glow?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`
      attribute vec4 shade;
      attribute float size;
      uniform float pixels;
      varying vec4 c;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(pixels*size/(-p.z),1.,512.);
        c=shade;
      }`,
    fragmentShader:`
      varying vec4 c;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float f=dot(d,d);
        if(f>1.) discard;
        gl_FragColor=vec4(c.rgb,c.w*${glow?'pow(1.-sqrt(f),2.4)':'(1.-smoothstep(.46,1.,f))'});
      }`
  })
  const p=new T.Points(geo,mat)
  p.frustumCulled=false
  p.renderOrder=glow?3:2
  scene.add(p)
  for(const [key,k] of [['position',3],['shade',4],['size',1]]) geo.setAttribute(key,new T.BufferAttribute(new Float32Array(n*k),k).setUsage(T.DynamicDrawUsage))
  let i=0
  const a=geo.attributes
  return {
    add(x,y,z,s,r,g,b,opacity) {
      if(i===n)return
      a.position.setXYZ(i,x,y,z)
      a.shade.setXYZW(i,r,g,b,opacity)
      a.size.setX(i++,s)
    },
    end(){
      geo.setDrawRange(0,i)
      for(const k in a)a[k].needsUpdate=true
      i=0
    }
  }
}

export class View {
  constructor(canvas) {
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    const scene=this.scene=new T.Scene()
    this.cam=new T.PerspectiveCamera(59,1,.08,180)
    const u=this.u={}
    for(const k of ['clock','pan','view','lift','bank','flash','light','pixels']) u[k]={value:0}
    u.painting={value:null}
    u.rider={value:new T.Vector3()}
    u.lamps={value:Array.from({length:6},()=>new T.Vector3())}
    scene.add(sky(u))
    this.floor=shade(u,{FLOOR:1})
    this.solid=shade(u,{OBSTACLE:1})
    this.player=shade(u,{PLAYER:1})
    this.shadow=shade(u)
    this.shadow.polygonOffset=true
    this.shadow.polygonOffsetFactor=-1
    this.shadow.polygonOffsetUnits=-2
    this.body=new T.Mesh(sled(),this.player)
    this.scarf=dynamic(300,this.player)(this.body)
    scene.add(this.body)
    const b=new Build()
    lantern(b,0,0,0,1.04)
    const lamp=b.geo()
    this.lights=Array.from({length:22},()=>{
      const m=new T.Mesh(lamp,this.solid)
      scene.add(m)
      return m
    })
    this.glimmer=cloud(scene,70,true,u)
    this.snow=cloud(scene,2000,false,u)
    this.tracks=dynamic(7000,this.shadow)(scene)
    this.streaks=dynamic(400,this.player)(scene)
    this.map=new Map()
    this.opening=new Map()
    const r=random(811)
    this.flakes=Array.from({length:970},()=>[r()*50-25,r()*17,r()*60,r()])
    this.quality=1
    this.resize()
    this.reset()
  }
  reset(){
    this.trail=[]
    this.puffs=[]
    this.shake=this.heat=this.turn=this.clock=this.jolt=0
    this.lastMark=-1
  }
  resize(){
    const w=innerWidth||1,h=innerHeight||1
    const ratio=Math.min(devicePixelRatio,1.65,Math.sqrt(2100000/(w*h)))*this.quality
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w,h,false)
    this.cam.aspect=w/h
    this.u.pixels.value=h*ratio
    this.u.view.value=clamp(w/h,.72,2.65)/3.2
    if(this.aspect!==w/h){
      this.aspect=w/h
      this.u.painting.value?.dispose()
      this.u.painting.value=panorama(w/h)
    }
  }
  tiles(g){
    const start=Math.floor((g.d-12)/24), end=Math.floor((g.d+129)/24)
    const active=new Set()
    const add=(key,make,mat)=>{
      active.add(key)
      if(!this.map.has(key)) {
        const m=this.opening.get(key)??new T.Mesh(make(),mat)
        if(!g.d)this.opening.set(key,m)
        this.scene.add(m)
        this.map.set(key,m)
      }
    }
    for(let i=start;i<=end;i++)add('t'+i,()=>terrain(i,g.seed),this.floor)
    for(const row of g.course.rows) {
      add(row.i,()=>scenery(row,g.seed),this.solid)
      add('s'+row.i,()=>shadows(row),this.shadow)
    }
    for(const [key,m] of this.map) if(!active.has(key)){
      this.scene.remove(m)
      if(!this.opening.has(key))m.geometry.dispose()
      this.map.delete(key)
    }
  }
  burst(x,y,d,n,power,gold=false) {
    for(let i=0;i<n;i++){
      const r=Math.random,a=r()*Math.PI*2,v=power*(.12+r())
      this.puffs.push({x,y,d,vx:Math.cos(a)*v,vy:r()*power*1.3,vd:Math.sin(a)*v-1,life:r()*.36+.32,size:(.035+r()**2*.22)*power*.19,gold})
    }
  }
  event(type,g,l) {
    if(type==='restart') this.reset()
    if(type==='collect'){
      this.heat=1
      this.burst(l.x,hill(l.d)+l.h,l.d,36,3.8,true)
    }
    if(type==='launch'){ this.jolt=.16;this.burst(g.x,hill(g.d)+1,g.d,62,4) }
    if(type==='land'){ this.shake=.14; this.jolt=-.32; this.burst(g.x,hill(g.d),g.d,105,6) }
    if(type==='crash'){ this.shake=.48; this.burst(g.x,hill(g.d)+.3,g.d,570,11) }
  }
  rider(g,intro){
    const {body,clock,turn}=this
    const y=hill(g.d)+g.y
    body.visible=!g.crash
    body.position.set(g.x,y+.032,-g.d)
    body.rotation.order='YXZ'
    body.rotation.set(g.jump?.32-.58*((g.d-g.jump.d)/g.jump.length):g.y>0?.19:(hill(g.d+1)-hill(g.d)),g.spin-turn*.55,-turn*.18,'YXZ')
    const b=new Build()
    const point=(i,k)=>{
      const t=i/16
      return [-.18-t*(.9+.16*Math.cos(6*t-8*clock)+turn*.46),1.32+.09*k-.27*t+.095*Math.sin(9*t-clock*10)*t,.28+t*(intro?.68:1.22)]
    }
    for(let i=0;i<16;i++){
      const c=[12,14].includes(i)?0xffdf70:i%4===1?0xff4122:0xfe2711
      b.quad(point(i,-1),point(i,1),point(i+1,1),point(i+1,-1),c)
    }
    this.scarf(b)
    if(!g.crash){
      const p=body.localToWorld(new T.Vector3(.49,.74,.81))
      this.glimmer.add(p.x,p.y,p.z,1.78,1,.39,.035,.57+.43*g.light)
    }
  }
  pickups(g){
    let i=0
    for(const row of g.course.rows) for(const l of row.lights){
      if(l.taken||l.d<g.d-4||i>=this.lights.length) continue
      const lamp=this.lights[i],phase=this.clock*3+l.d
      const y=hill(l.d)+l.h+.085*Math.sin(phase)
      lamp.position.set(l.x,y,-l.d)
      lamp.rotation.y=.27*Math.cos(phase)
      lamp.visible=true
      if(i<6)this.u.lamps.value[i].set(l.x,1.2/l.h,-l.d)
      const fade=clamp(1-(l.d-g.d)/94,0,1)
      this.glimmer.add(l.x,y,.34-l.d,4.6,1,.32,.012,1.18*fade)
      this.glimmer.add(l.x,y,.36-l.d,1.78,1,.69,.13,.8*fade)
      if(l.d<g.d+42)for(let k=0;k<10;k++){
        const f=(this.clock*.64+k*.381)%1
        this.snow.add(l.x+Math.sin(phase+k*11)*.52,y-.4+f*1.79,-l.d+.42*Math.cos(phase+k),.055,1,.81,.25,1-f)
      }
      i++
    }
    for(let k=i;k<6;k++)this.u.lamps.value[k].y=0
    while(i<this.lights.length)this.lights[i++].visible=false
    this.glimmer.end()
  }
  powder(g,dt,intro) {
    const {trail,snow,clock,turn}=this
    if(!trail.length)for(let i=40;i>0;i--)trail.push([.011*i*i/5,-i*.3,0])
    if(g.d-this.lastMark>.21){
      trail.push([g.x,g.d,g.y])
      this.lastMark=g.d
    }
    while(trail[0][1]<g.d-14)trail.shift()
    const b=new Build()
    for(let i=1;i<trail.length;i++){
      const a=trail[i-1],p=trail[i]
      if(a[2]||p[2])continue
      const pt=(u,k)=>[u[0]+k,hill(u[1])+.043,-u[1]]
      for(const s of [-.56,.56]){
        b.quad(pt(a,s-.07),pt(a,s+.07),pt(p,s+.07),pt(p,s-.07),0x5278bf)
        b.quad(pt(a,s+.07),pt(a,s+.105),pt(p,s+.105),pt(p,s+.07),0xc8e8ff)
      }
    }
    this.tracks(b)
    if(!intro&&!g.crash&&!g.jump) {
      const r=Math.random
      for(let i=0;i<Math.min(48,dt*(360+350*Math.abs(turn)));i++){
        const k=r()<.5?1:-1
        this.puffs.push({x:g.x+.57*k-turn*.32,y:hill(g.d)+g.y+.1,d:g.d-.5-r()*.6,vx:k*(.8+r()*4)-g.vx*.26,vy:r()*(2.8+Math.abs(turn)*2),vd:-r()*4,life:.22+r()*.35,size:.024+r()**3*.14})
      }
    }
    for(let i=this.puffs.length-1;i>=0;i--){
      const p=this.puffs[i]
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.d+=p.vd*dt
      p.vy-=dt*11;p.life-=dt
      if(p.life<=0 || p.d<g.d-9){this.puffs[i]=this.puffs[this.puffs.length-1];this.puffs.pop();continue}
      snow.add(p.x,p.y,-p.d,p.size,1,p.gold?.73:.98,p.gold?.1:1,Math.min(1,p.life*4))
    }
    for (const [x,y,z,s] of this.flakes){
      const d=(z-((g.d+clock*1.24)%60)+60)%60-4
      const opacity=Math.min(1,(56-d)*.15)*(.44+.55*s)
      snow.add(x+Math.cos(clock*.58+y),hill(g.d)+(y+17-clock*(.51+s*.34)%17)%17,-g.d-d,.017+s*.065,.86,.957,1,opacity)
    }
    snow.end()
    const streak=new Build()
    if(!intro&&!g.crash)for(let i=0;i<32;i++) {
      const t=(clock*1.16+i*.138)%1,a=i*13.79
      const x=g.x+Math.cos(a)*6.1,y=hill(g.d)+2.5+Math.sin(a)*4.9,z=-g.d-9+t*13
      const w=.002+g.speed*.00022
      streak.tri([x-w,y-w,z],[x+w,y+w,z],[x,y,z-.065*g.speed],0xd2eaff)
    }
    this.streaks(streak)
  }
  draw(g,dt,intro) {
    this.clock+=dt
    this.heat=Math.max(0,this.heat-dt*3.65)
    this.shake*=Math.exp(-dt*8.2)
    this.jolt*=Math.exp(-dt*7)
    this.turn=mix(this.turn,g.vx/g.turnSpeed,1-Math.exp(-dt*8))
    const {cam,turn,u,shake}=this
    const wide=clamp((1.15-this.aspect)*1.4,0,1)
    const up=g.y*.57
    const jitter=()=>shake*(Math.random()-.5)
    cam.fov=(intro?58:59+g.speed*.157)+wide*10+this.heat*1.45
    cam.updateProjectionMatrix()
    cam.position.set(g.x-turn*1.03+jitter(),hill(g.d)+(intro?2.82:3.64)+up+this.jolt+jitter()+wide*.8,-g.d+(intro?6.55:6.44)+wide*1.15)
    const pitch=(intro?-.154:-.174)-up*.034
    cam.rotation.set(pitch,-turn*.135,-turn*.057+jitter()*.17,'YXZ')
    u.clock.value=this.clock
    u.light.value=g.light
    u.flash.value=this.heat
    u.rider.value.set(g.x,g.y,-g.d)
    u.lift.value=-pitch-.154
    u.pan.value=g.x*.0014+turn*.021
    u.bank.value=-turn*.057*this.aspect
    this.tiles(g)
    this.rider(g,intro)
    this.pickups(g)
    this.powder(g,dt,intro)
    this.renderer.render(this.scene,cam)
  }
}
