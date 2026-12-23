import * as T from './vendor/three.module.min.js'
import {random,clamp} from './run.js'

// A wide painted panorama. The fragment shader gives the curtains a slow ripple.
export function panorama(aspect) {
  const w = 2880, h = 900, scale = Math.min(2.65,Math.max(.72,aspect))
  const canvas = document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  const g = canvas.getContext('2d'), r=random(356987)
  const gradient = (y,b,...colors) => {
    const f=g.createLinearGradient(0,y,0,b)
    colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c))
    return f
  }
  const disk = (x,y,s,c) => {
    g.beginPath()
    g.arc(x,y,s,0,2*Math.PI)
    g.fillStyle=c
    g.fill()
  }
  const halo = (x,y,s,c) => {
    const f=g.createRadialGradient(x,y,0,x,y,s)
    f.addColorStop(0,c)
    f.addColorStop(1,'transparent')
    disk(x,y,s,f)
  }
  const poly = (c,...pts) => {
    g.fillStyle=c
    g.beginPath()
    for (let i=0;i<pts.length;i+=2) g.lineTo(pts[i],pts[i+1])
    g.closePath()
    g.fill()
  }
  g.fillStyle=gradient(0,456,'#070e38','#102569','#244cb0','#836edb','#ffb4bb')
  g.fillRect(0,0,w,h)
  for(let i=0;i<2400;i++){
    const x=r()*w,y=r()*405,s=.28+1.38*r()**4
    disk(x,y,s,'rgba(224,249,255,'+(.28+r()*.71)+')')
    if(s>1.5) {
      halo(x,y,s*5,'#74dfff80')
      poly('#f3ffff',x-1,y,x,y-5,x+1,y,x,y+5)
      poly('#f3ffff',x-4,y,x,y-.9,x+4,y,x,y+.9)
    }
  }
  g.globalCompositeOperation='lighter'
  for(let layer=0;layer<3;layer++) {
    for(let x=-50;x<w;x++){
      const u=(x-w/2)/scale
      const a=u*.012+layer*1.1
      const y=112+layer*42 + Math.sin(a*.57-1.2)*66+Math.sin(a*1.48)*16+Math.cos(a*2.8)*4
      const height=100+75*(.5+.5*Math.sin(1.78*a))+r()*20
      const v=g.createLinearGradient(x,y+14,x+22,y-height)
      const c=layer===0?'24,255,172':layer===1?'0,224,234':'108,86,241'
      for(const [t,b] of [[0,0],[.085,.6],[.17,.48],[.4,.25],[.8,.08],[1,0]])
        v.addColorStop(t,'rgba('+c+','+b+')')
      g.globalAlpha=clamp(.57+.34*Math.sin(a+.65)+.11*Math.sin(a*3.4)+r()*.2,0,1)*(layer===0?1:.64)
      poly(v,x,y+14,x+1.25,y+14,x+23,y-height,x+21.75,y-height)
    }
  }
  g.globalAlpha=1
  g.globalCompositeOperation='source-over'
  const mx=w/2+scale*283, my=124, radius=Math.min(63,Math.max(44,scale*55))
  // Counteract the panorama crop at very tall or very wide aspect ratios.
  g.save()
  g.translate(mx,my)
  g.scale(scale/aspect,1)
  g.translate(-mx,-my)
  halo(mx,my,236,'#75e8ffc9')
  halo(mx,my,radius*1.65,'#dfffff')
  disk(mx,my,radius+4,'#eaffff58')
  disk(mx,my,radius,gradient(my-radius,my+radius,'#ffffff','#fffadb','#ffedbb'))
  g.save()
  g.clip()
  for(let i=0;i<48;i++){
    let a=r()*6.28,b=radius*Math.sqrt(r())
    disk(mx+b*Math.cos(a),my+b*Math.sin(a),radius*(.025+r()*.18),'#f7c99132')
  }
  g.restore()
  g.restore()

  // Fractured ridges, lit from frame right.
  for(let j=0;j<3;j++){
    const base=435+j*22
    for(let x=-90;x<w+200;){
      let a=75+r()*134, b=68+r()*148
      let y = 189+47*j+r()*80+49*Math.cos((x-w/2)*.011)
      if(Math.abs(x-mx)<95) y=Math.max(y,232)
      const blues=['#525eb0','#2e4b97','#1c3578']
      const frost=['#c5dcff','#9dc9ff','#678fdb']
      const face=gradient(y,base,blues[j],'#718ae0')
      const light=gradient(y,base,frost[j],'#6077c1')
      const ridge=[x,y]
      for(let t=1;t<=5;t++) {
        ridge.push(x-t*a*.2,y+(base-y)*(.2*t+(t===5?0:r()*.16-.08)))
      }
      const foot=x-a*.36
      poly(face,...ridge,x+b,base)
      let endX=x,endY=y
      for(let t=1;t<=7;t++){
        const px=x+t*b/7, py=y+(base-y)*(t/7+(t===7?0:r()*.12-.06))
        const fx=foot+r()*b*.8
        poly(light,endX,endY,px,py,fx,base)
        poly(gradient(y,base,'#7295e0','#4a61ac'),endX,endY,fx,base,foot,base)
        endX=px;endY=py
      }
      poly(light,x,y,ridge[2],ridge[3],x-a*.17,y+(base-y)*.34,x-a*.06,y+(base-y)*.16,x-a*.03,y+(base-y)*.24)
      x+=80+r()*170
    }
  }
  for (let j=0;j<3;j++) {
    const c=['#384f99','#273f81','#1a3474'][j]
    for(let x=0;x<w;x+=2){
      const y=372+30*j+26*Math.cos((x-w/2)*.009)+12*Math.sin(x*.026+j)+r()*5
      g.fillStyle=c
      g.fillRect(x,y,3,h-y)
      const s=3+r()*(11+j*4)
      poly(c,x-s*.23,y+4,x,y-s,x+s*.23,y+4)
      if(r()<.16) {
        let p=y+7+r()*29
        halo(x,p,7,'#ff983f')
        disk(x,p,1+r(),'#ffe9a0')
      }
    }
  }
  g.fillStyle=gradient(330,460,'#779aff00','#7398ec')
  g.fillRect(0,330,w,200)
  const texture = new T.CanvasTexture(canvas)
  texture.minFilter=T.LinearFilter
  texture.generateMipmaps=false
  return texture
}

export function sky(uniforms) {
  const mat=new T.ShaderMaterial({
    uniforms, depthWrite:false,depthTest:false,
    vertexShader:`
    varying vec2 st;
    void main(){ st=uv; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader:`
    varying vec2 st;
    uniform sampler2D painting;
    uniform float clock,view,pan,lift,bank;
    void main(){
      vec2 p=vec2(.5+(st.x-.5)*view+pan,1.-st.y+lift+(st.x-.5)*bank);
      float ripple = sin(clock*.43+18.*p.x)+.45*sin(52.*p.x-clock*.52);
      float space = smoothstep(.026,.054,abs(p.x-(.5+view*.314)));
      p.y+=.009*ripple*space*(1.-smoothstep(.17,.29,p.y));
      gl_FragColor=texture2D(painting,vec2(p.x,1.-p.y));
    }`
  })
  const object=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  object.renderOrder=-1000
  object.frustumCulled=false
  return object
}
