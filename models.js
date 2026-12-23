import * as T from './vendor/three.module.min.js'
import {ground,random,hill,center} from './run.js'

const pi=Math.PI, tau=pi*2
const rgb = c => [(c>>16)/255, ((c>>8)&255)/255,(c&255)/255]
function tint(c,f) {
  return rgb(c).map(v=>v*f)
}
// Triangle soup for flat facets. All vertices use display-space colors.
export class Build {
  p=[]
  c=[]
  stamp(template,x,y,z,s) {
    const {p,c}=template
    for(let i=0;i<p.length;i+=3){
      this.p.push(x+p[i]*s,y+p[i+1]*s,z+p[i+2]*s)
      this.c.push(c[i],c[i+1],c[i+2])
    }
  }
  tri(a,b,c,color) {
    this.p.push(...a,...b,...c)
    if (typeof color==='number') color=rgb(color)
    this.c.push(...color,...color,...color)
  }
  quad(a,b,c,d,color) {
    this.tri(a,b,d,color)
    this.tri(b,c,d,color)
  }
  strip(top,bot,c,f=.36) {
    for(let i=0;i<top.length;i++) {
      const j=(i+1)%top.length
      const k=1-f*(.55-.5*Math.sin((i+.5)*tau/top.length))
      this.quad(top[i],top[j],bot[j],bot[i],tint(c,k))
    }
  }
  tube(x,y,z,a,b,h,n,c,f=.38) {
    const t=ring(x,y+h,z,b,n),s=ring(x,y,z,a,n)
    this.strip(t,s,c,f)
    for(let i=0;i<n;i++) this.tri(t[i],t[(i+1)%n],[x,y+h,z],c)
  }
  box(x,y,z,w,h,d,c) {
    const rect = dy=>[[x-w/2,dy,z+d/2],[x+w/2,dy,z+d/2],[x+w/2,dy,z-d/2],[x-w/2,dy,z-d/2]]
    const t=rect(y+h/2), b=rect(y-h/2)
    this.quad(...t,c)
    this.quad(...b,tint(c,.48))
    for(let i=0;i<4;i++) this.quad(t[i],t[(i+1)%4],b[(i+1)%4],b[i],tint(c,[.83,.97,.71,.61][i]))
  }
  blob(x,y,z,w,h,d,c,n=10,m=6) {
    let prev
    for(let i=0;i<=m;i++){
      const a=(i/m-.5)*pi
      let pts=ring(x,y+h*Math.sin(a),z,Math.cos(a),n)
      for(const p of pts) {p[0]=x+(p[0]-x)*w;p[2]=z+(p[2]-z)*d}
      if(prev) {
        for(let j=0;j<n;j++){
          const k=(j+1)%n
          const v=.8+.22*Math.sin(a)+.16*Math.cos(a)*Math.sin((j+.5)*tau/n)
          this.quad(pts[j],pts[k],prev[k],prev[j],tint(c,v))
        }
      }
      prev=pts
    }
  }
  bar(a,b,w,c,n=6) {
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir)
    const loop=o=>ring(0,0,0,w,n).map(p=>new T.Vector3(...p).applyQuaternion(q).add(new T.Vector3(...o)).toArray())
    this.strip(loop(a),loop(b),c)
  }
  geo() {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    geo.setAttribute('tint',new T.Float32BufferAttribute(this.c,3))
    return geo
  }
}

function ring(x,y,z,s,n) {
  return Array.from({length:n},(_,i)=>[x+s*Math.sin(i*tau/n),y,z+s*Math.cos(i*tau/n)])
}

function tree(b,x,y,z,s,r,far) {
  const n=far?6:9
  b.tube(x,y-.28,z,.23*s,.125*s,2*s,6,0x382747)
  const count=far?3:4
  const phase=r()*tau
  for(let i=0;i<count;i++){
    const f=i/count
    const w=s*(1.55-f*1.04)*(1+r()*.1)
    const a=y+s*(.6+f*4.05)
    const h=s*(far?2.38:1.96)
    let bottom=ring(x,a,z,w,n),snow=ring(x,a+.26*s,z,w*.94,n)
    let crown=ring(x,a+h,z,w*.06,n)
    for(let j=0;j<n;j++) {
      const v=1+r()*.19
      for (let p of [bottom[j],snow[j],crown[j]]) {
        p[0]=x+(p[0]-x)*v
        p[2]=z+(p[2]-z)*v
      }
      const sag = Math.sin(j*4+phase+i)*.14*s
      snow[j][1]+=sag
      bottom[j][1]+=sag
      let k=(j+1)%n
      b.tri(bottom[j],bottom[k],[x,a+.12*s,z],0x0c1636)
    }
    b.strip(snow,bottom,0x123053,.59)
    const variation=r()
    for(let j=0;j<n;j++){
      const k=(j+1)%n
      const u=Math.sin((j+.5)*tau/n)
      const color = u>.65?0xb7e6ff:u>.2?0x8abaf5:u>-.35?0x557eda:0x3553a2
      const c=tint(color,.80+f*.24+.08*variation)
      const tip=[x,a+h,z]
      if(far) b.tri(snow[j],snow[k],tip,c)
      else {
        const e=snow[j],t=snow[k]
        let mid=[(e[0]+t[0])*.5,(e[1]+t[1])*.5-.19*s,(e[2]+t[2])*.5]
        b.tri(e,mid,t,tint(0x385696,1+u*.45))
        b.tri(e,t,tip,c)
        b.tri(bottom[j],bottom[k],[x,a+h*.8,z],0x0e2846)
      }
    }
  }
}
function rock(b,x,y,z,s,r) {
  const sides=7
  const bottom=ring(x,y-.17,z,1.14*s,sides),mid=ring(x,y+.64*s,z,.94*s,sides),top=ring(x+.1*s,y+1.03*s,z,.58*s,sides)
  for(let j=0;j<sides;j++){
    mid[j][1]+=s*(r()-.5)*.44
    top[j][1]+=s*(r()-.5)*.18
    top[j][0]+=.23*s
  }
  b.strip(mid,bottom,0x494d78,.7)
  b.strip(top,mid,0xa5ccff,.58)
  for(let j=0;j<sides;j++)b.tri(top[j],top[(j+1)%sides],[x+.24*s,y+s*1.18,z],0xb5dcff)
}

export function scenery(row,seed) {
  const b=new Build(),r=random(seed ^ Math.imul(row.i+1,78667))
  function place(x,d,type,s) {
    const y=ground(x,d)
    if(type==='tree') tree(b,x,y,-d,s,r,false)
    else rock(b,x,y,-d,s,r)
  }
  for(const o of row.obstacles) place(o.x,o.d,o.type,o.size)
  if(row.ramp) {
    const x=row.x, d=row.d
    const pt=(p,t,h=0)=>[x+p,hill(d-5*t)+1.04*(1-t)+h,5*t-d]
    for(let j=0;j<14;j++){
      let a=j/14,bottom=a+.068
      b.quad(pt(-1.8,a),pt(1.8,a),pt(1.8,bottom),pt(-1.8,bottom),[0xc97836,0x994027,0xbd5e31][j%3])
    }
    for(const k of [-1,1]) {
      b.tri(pt(k*1.8,0),pt(k*1.8,0,-1.1),pt(k*1.8,1),0x623338)
      b.bar(pt(k*1.74,.99),pt(k*1.74,0),.075,0xffb439)
      b.tube(x+k*1.77,hill(d),-d,.074,.074,1.75,6,0xf85028)
      b.tube(x+k*1.77,hill(d)+1.64,-d,.118,.118,.21,6,0xfff496)
      for(let t of [.14,.43,.72])
        b.quad(pt(0,t,.045),pt(k*1.12,t+.12,.045),pt(k*1.12,t+.21,.045),pt(0,t+.09,.045),0xffef80)
    }
  }
  return b.geo()
}

const templates=Array.from({length:18},(_,i)=>{
  const b=new Build(),r=random(i+366)
  if(i<12)tree(b,0,0,0,1,r,i>=6)
  else rock(b,0,0,0,1,r)
  return b
})
// Independent scenery tiles keep forest density stable as gate spacing increases.
export function terrain(index,seed) {
  const b=new Build(),r=random(seed ^ Math.imul(index+366,5713))
  for(let d=index*24;d<(index+1)*24;d+=2){
    for(let x=-36;x<36;x+=2){
      const point=(u,v)=>{
        const n=Math.sin(619.34*u+v*468.45)
        const a=u+.54*n, t=v+.61*Math.cos(u*273.45-v*725.1)
        return [a,ground(a,t)+n*.025,-t]
      }
      const a=point(x,d),m=point(x+2,d),e=point(x+2,d+2),f=point(x,d+2)
      let v=1-.14*Math.min(1,Math.abs(x-center(d))/11)
      b.tri(a,m,f,tint(0x86aff4,v+r()*.046))
      b.tri(e,m,f,tint(0x86aff4,v+r()*.046))
    }
  }
  for(const side of [-1,1]) {
    for(let i=0;i<26;i++){
      const d=index*24+r()*24
      const x=center(d)+side*(9.6+r()*r()*23)
      const s=(.59+r()*.91)*(d>=0&&d<48?.64:1)
      b.stamp(templates[(i>6?6:0)+i%6],x,ground(x,d)-.48,-d,s)
    }
    for(let i=0;i<9;i++) {
      const d=index*24+r()*24,x=center(d)+side*(9.4+r()*4)
      b.stamp(templates[12+i%6],x,ground(x,d)-.17,-d,.45+r()*1.28)
    }
  }
  return b.geo()
}

export function lantern(b,x,y,z,s) {
  const brass=0xff9830,iron=0x863325
  b.tube(x,y-.36*s,z,.25*s,.285*s,.71*s,8,0xfffd9c,.08)
  for(const h of [-.4,.34]){
    b.tube(x,y+h*s,z,.348*s,.347*s,.08*s,8,iron)
    b.tube(x,y+(h+.065)*s,z,.33*s,.33*s,.046*s,8,brass)
  }
  b.tube(x,y+.435*s,z,.34*s,.12*s,.135*s,8,0xb4461c)
  for(const a of [-1,1])for(const k of [-1,1])
    b.box(x+a*.196*s,y,z+k*.196*s,.046*s,.715*s,.046*s,0xeb681c)
  for(let i=0;i<10;i++){
    const p=j=>[x+Math.cos(pi*j/10)*.155*s,y+(.55+Math.sin(pi*j/10)*.21)*s,z]
    b.bar(p(i),p(i+1),.026*s,iron,4)
  }
}

export function sled() {
  const b=new Build()
  for(const k of [-1,1]){
    const x=k*.56
    b.box(x,.105,.04,.114,.15,2.16,0xab4721)
    b.box(x,.045,.04,.12,.055,2.22,0xa4bfde)
    b.box(x,.117,1.127,.079,.07,.015,0xffb448)
    for(const z of [-.65,.73]){
      b.box(x,.23,z,.095,.29,.128,0xb65a24)
      b.box(0,.313,z,1.29,.095,.15,0x854129)
    }
    let last=[x,.12,-1]
    for(let i=1;i<=9;i++){
      const a=i*.27,p=[x,.12+.34*(1-Math.cos(a)),-1-.34*Math.sin(a)]
      b.bar(last,p,.068,0xed8c37)
      last=p
    }
    b.bar([x,.475,-.81],last,.035,0x693122)
  }
  for(let i=-3;i<=3;i++){
    const x=i*.186
    b.box(x,.394,.05,.175,.1,1.94,i%2?0xf2a345:0xffbf68)
    for(let z of [-.67,.78]) b.tube(x,.443,z,.022,.022,.009,6,0x673d31)
  }
  b.box(0,.48,.91,1.34,.13,.134,0xd76b28)
  for(let x of [-.53,.53]) b.box(x,.485,.91,.1,.157,.149,0x74372a)
  // Boots, mittens and quilted jacket
  for(let k of [-1,1]){
    b.blob(.31*k,.592,-.56,.165,.166,.46,0x1b2548)
    b.blob(.33*k,.63,-.842,.164,.22,.19,0x5a2e30)
    b.blob(.408*k,.932,-.076,.157,.232,.24,0xe52b1b)
    b.blob(.5*k,.79,-.225,.136,.165,.205,0xff4822)
    b.blob(.525*k,.694,-.36,.131,.124,.153,0x321e39)
    b.bar([.525*k,.694,-.36],[.56*k,.58,-1.22],.022,0xc17440)
  }
  b.blob(0,.61,.009,.47,.165,.392,0x26203b)
  for(let i=0;i<3;i++) b.blob(0,.74+i*.173,0,.424+.018*i,.203,.353+i*.021,[0xd32417,0xfa3216,0xff4b1c][i],12)
  b.blob(0,1.216,.019,.51,.21,.438,0xffdf98,14)
  b.blob(0,1.3,-.025,.423,.246,.37,0xc91a19,14)
  b.blob(0,1.497,-.077,.412,.41,.393,0x492138,14)
  b.blob(0,1.445,-.28,.33,.235,.24,0xffac77,12)
  b.blob(0,1.515,-.402,.395,.146,.188,0x161b3f,14)
  for(const k of [-1,1]){
    b.blob(k*.157,1.524,-.533,.156,.098,.069,0x238fc8)
    b.bar([k*.175,1.58,-.597],[k*.113,1.515,-.604],.014,0x99f5ff)
  }
  b.blob(0,1.389,-.529,.062,.043,.045,0xff835b)
  b.blob(0,1.767,-.048,.462,.415,.441,0xff3618,14)
  b.tube(0,1.614,-.05,.481,.478,.148,16,0xf52a1c)
  b.tube(0,1.767,-.05,.473,.438,.105,16,0xffedb1)
  b.tube(0,1.871,-.05,.44,.419,.05,16,0xffad24)
  b.blob(0,2.185,-.056,.151,.148,.151,0xffefc4)
  lantern(b,.49,.742,.704,.53)
  return b.geo()
}
