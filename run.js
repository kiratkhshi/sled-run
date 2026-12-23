export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const mix = (a,b,t) => a+(b-a)*t
export const step = 1/120
export function random(seed) {
  let s = seed | 0
  return () => {
    s = s + 0x6D2B79F5 | 0
    let v = Math.imul(s ^ s >>> 15, 1 | s)
    v ^= v + Math.imul(v ^ v >>> 7, 61 | v)
    return ((v ^ v >>> 14) >>> 0) / 4294967296
  }
}
export function seedOf(value) {
  if (value == null) return Math.floor(Math.random()*4294967296)
  if (Number.isSafeInteger(+value)) return +value >>> 0
  let n = 0
  for (const c of value) n = Math.imul(31,n)+c.charCodeAt(0) | 0
  return n >>> 0
}
export function center(d) {
  return 3.6*Math.sin(d*.023) - 2.2*Math.sin(d*.037)
}
export function hill(d) {
  return .44*Math.cos(d*.058) + .19*Math.sin(d*.105)
}
export function ground(x,d) {
  const side = Math.max(0, Math.abs(x-center(d))-7)
  return hill(d) + side*(.23+.08*Math.cos(d*.23+x))
}
const pace = d => 16 + 24*(1-Math.exp(-d/860)) + 1.1*Math.log1p(d/1100)

class Course {
  constructor(seed) {
    this.rand = random(seed)
    this.rows = []
    this.n = 0
    this.nextRamp = 3
    this.d = 0
    this.last = 0
    this.append()
  }
  append() {
    const r = this.rand, i = this.n++, d = this.d
    const ramp = i === this.nextRamp
    const lead = i+1 === this.nextRamp
    let offset = clamp(this.last + (r()>.5 ? 1 : -1)*(2.2+r()*3),-4.6,4.6)
    if (Math.abs(offset-this.last)<1.8) offset = this.last*.15
    if (lead) offset *= .55
    if (ramp) offset = this.last
    if (i<=3) offset = [0,-1.92,1.75,1.75][i]
    if(i) {
      const previous = this.rows[this.rows.length-1].x-center(d)
      offset = clamp(offset,previous-5.6,previous+5.6)
    }
    this.last = offset
    const x = center(d)+offset
    const row = {i,d,x,ramp, obstacles:[], lights:[]}
    const obstacle = (dx, type, size) => {
      row.obstacles.push({x:center(d)+dx,d,type,size,radius:(type==='tree'?.59:.77)*size+.37})
    }
    if (i===0) {
      obstacle(-5.84,'tree',1.05)
      obstacle(5.98,'tree',.97)
    } else if (i===1) {
      obstacle(-5.46,'tree',.94)
      obstacle(4.65,'rock',1.15)
    } else if (i===2) {
      obstacle(-2.85,'rock',1.05)
      obstacle(6.7,'tree',1.12)
    } else {
      for (const sign of [-1,1]) {
        let p = offset + sign*((ramp?3.9:2.75)+r()*1.65)
        while (Math.abs(p)<7.5) {
          obstacle(p, r()<.61?'tree':'rock', .8+r()*.53)
          p += sign*(3.25+2*r())
        }
      }
    }
    if (ramp) {
      row.length = pace(d)*1.21
      for (const t of [.25,.5,.75]) {
        row.lights.push({x, d:d+row.length*t, h:arc(t)+.87})
      }
      this.nextRamp += 4+Math.floor(r()*3)
    } else if (i && (i<=2 || lead || r()>.26)) {
      row.lights.push({x,d,h:1.04})
    }
    this.rows.push(row)
    this.d += i<3 ? [7,10,11][i] : ramp ? row.length+pace(d)*.62 :
      Math.max(11.8, pace(d)*(.68+r()*.21))
  }
  update(d) {
    while (this.d < d+155) this.append()
    while (this.rows[1].d < d-18) this.rows.shift()
  }
  guide(d) {
    let k = 0
    while (this.rows[k+1].d<d) k++
    const a = this.rows[k], b = this.rows[k+1], start = a.d+(a.length||0)*.79
    const t = clamp((d-start)/(b.d-start),0,1)
    return mix(a.x,b.x,t*t*(3-2*t))
  }
}
export const arc = t => (1-t)*(1.04+11.6*t)
export function rampHeight(row,d,x) {
  return row.ramp && Math.abs(row.x-x)<1.8 && d<=row.d ?
    1.04*clamp(1-(row.d-d)/5,0,1) : 0
}

export class Run {
  constructor(seed,event=()=>{}) {
    this.seed = seed
    this.event = event
    this.reset()
  }
  reset() {
    this.course = new Course(this.seed)
    this.course.update(0)
    this.d = this.x = this.vx = this.y = this.time = this.score = this.spin = 0
    this.speed = pace(0)
    this.mult = this.light = 1
    this.streak = this.crash = this.buffer = 0
    this.jump = null
  }
  pilot() {
    const target = this.course.guide(this.d+this.speed*.092)
    return clamp((target-this.x)*9/this.turnSpeed,-1,1)
  }
  get turnSpeed() { return 12+this.speed*.13 }
  tick(steer, trick) {
    if (this.crash) {
      this.crash -= step
      if (this.crash<=0) {
        this.reset()
        this.event('restart')
      }
      return
    }
    this.time += step
    const prev = this.d
    this.speed = pace(prev)
    this.d += this.speed*step
    this.course.update(this.d)
    this.vx += (steer*this.turnSpeed-this.vx)*.091
    this.x = clamp(this.x+this.vx*step,center(this.d)-8,center(this.d)+8)
    this.score += (this.d-prev)*this.mult
    this.light = Math.max(0,this.light-step*.137)
    if (!this.light && this.streak) {
      this.streak = 0
      this.mult = 1
      this.event('dim')
    }
    this.buffer = trick ? .32 : Math.max(0,this.buffer-step)
    this.y = 0
    if (this.jump) {
      const j = this.jump
      const t = (this.d-j.d)/j.length
      if (t<.48 && this.buffer && !j.start) {
        j.start = t
        j.sign = this.vx>0 ? -1:1
        this.event('spin')
      }
      if (j.start) {
        let f = clamp((t-j.start)/(.97-j.start),0,1)
        this.spin = j.sign*Math.PI*2*f*f*(3-2*f)
      }
      this.y = Math.max(0,arc(t))
      if (t>=1) {
        this.jump = null
        this.spin = 0
        let bonus = j.start?250*this.mult:0
        this.score += bonus
        this.event('land',bonus)
      }
    }
    for (const row of this.course.rows) {
      if (row.d>this.d+6) break
      if (!this.jump && row.ramp) {
        this.y = rampHeight(row,this.d,this.x)
        if (row.d>prev && row.d<=this.d && Math.abs(this.x-row.x)<1.8) {
          this.jump = {d:row.d,length:row.length}
          this.y = 1.04
          this.event('launch')
        }
      }
      for (const l of row.lights) {
        if (!l.taken && Math.abs(l.d-this.d)<1.04 && Math.abs(this.x-l.x)<1.14 && Math.abs(this.y+.85-l.h)<1.46) {
          l.taken = true
          this.light = Math.min(1,this.light+.36)
          this.mult = Math.min(8,1+Math.floor(++this.streak/3))
          this.score += 50*this.mult
          this.event('collect',l)
        }
      }
      if (Math.abs(row.d-this.d)<1.75) {
        for (const o of row.obstacles) {
          if (o.type==='rock' && this.y>o.size) continue
          if ((this.x-o.x)**2+((this.d-o.d)*1.18)**2<o.radius**2) {
            this.crash = .48
            this.event('crash')
            return
          }
        }
      }
    }
  }
}
