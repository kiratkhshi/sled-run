export class Audio {
  active=true
  unlock(){
    if(!this.active || !window.AudioContext)return
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext()
      const out=this.out=ctx.createGain()
      out.gain.value=.46
      out.connect(ctx.destination)
      const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
      let samples=buffer.getChannelData(0)
      for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
      const noise=ctx.createBufferSource()
      noise.buffer=buffer
      noise.loop=true
      noise.start()
      this.wind=ctx.createBiquadFilter()
      this.wind.type='lowpass'
      this.vol=ctx.createGain()
      this.vol.gain.value=0
      noise.connect(this.wind).connect(this.vol).connect(out)
      this.buffer=buffer
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
  }
  toggle(){
    this.active=!this.active
    this.unlock()
    if(this.ctx)this.out.gain.setTargetAtTime(this.active?.46:0,this.ctx.currentTime,.015)
  }
  ride(g,on) {
    if(!this.ctx)return
    const t=this.ctx.currentTime
    this.wind.frequency.setTargetAtTime(g.jump?390:620+g.speed*16+Math.abs(g.vx)*133,t,.07)
    this.vol.gain.setTargetAtTime(on&&!g.crash?.12+g.speed*.004:0,t,.08)
  }
  effect(type,g){
    if(!this.ctx || !this.active)return
    const ctx=this.ctx
    const note=(pitch,end,length,volume,delay=0)=>{
      const t=ctx.currentTime+delay
      const gain=ctx.createGain()
      const s=pitch?ctx.createOscillator():ctx.createBufferSource()
      if(pitch){
        s.frequency.value=pitch
        s.frequency.exponentialRampToValueAtTime(end,t+length)
      }else s.buffer=this.buffer
      const filter=ctx.createBiquadFilter()
      filter.frequency.value=pitch?8000:end
      gain.gain.setValueAtTime(.0001,t)
      gain.gain.linearRampToValueAtTime(volume,t+.009)
      gain.gain.exponentialRampToValueAtTime(.0001,t+length)
      s.connect(filter).connect(gain).connect(this.out)
      s.start(t)
      s.stop(t+length)
    }
    if(type==='collect'){
      let f=[659,784,988,1175,1319][(g.streak-1)%5]
      note(f,f,.55,.28)
      note(f*2,f*2,.33,.09,.045)
    }
    if(type==='spin')note(280,1150,.43,.12)
    if(type==='launch')note(0,2200,.43,.46)
    if(type==='land'||type==='crash'){
      const hit=type==='crash'
      note(hit?116:83,32,.36,hit?.82:.5)
      note(0,hit?3800:1400,hit?.64:.3,hit?.86:.52)
      if(hit)note(0,850,.48,.72,.072)
    }
    if(type==='start'||type==='restart'){
      note(392,392,.22,.14)
      note(784,784,.4,.16,.075)
    }
  }
}
