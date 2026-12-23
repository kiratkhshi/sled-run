import {Run,clamp,step,seedOf} from './run.js'
import {View} from './view.js'
import {Audio} from './audio.js'

const $=key=>document.getElementById(key)
const params=new URLSearchParams(location.search)
const demo=params.get('demo')==='1'
const view=new View($('scene'))
const audio=new Audio()
let intro=!demo,paused=false,record=0,previous=0
let pointer=null,trick=false,accumulator=0
const keys=new Set()
const number=n=>Math.floor(n).toLocaleString('en-US')
try{record=Number(localStorage.sledRecord)||0}catch{}
$('record').textContent=number(record)
function pop(id,text) {
  const node=$(id)
  node.className=''
  node.textContent=text
  void node.offsetWidth
  node.className='pop'
}
function event(type,item){
  view.event(type,game,item)
  audio.effect(type,game)
  if(type==='collect'){
    if(game.streak%3===0&&game.streak<=21)pop('bonus','×'+game.mult+'  COMBO')
    else pop('bonus','+'+50*game.mult)
  }
  if(type==='land'&&item)pop('bonus','360°  +'+number(item))
  if(type==='dim')pop('bonus','LIGHT OUT')
  if(type==='crash'){
    $('snowout').className='boom'
    $('bonus').className=''
    previous=Math.floor(game.score)
  }
  if(type==='restart'){
    const title=previous>record?'NEW BEST  ':'LAST RUN  '
    if(!demo&&previous>record){
      record=previous
      try{localStorage.sledRecord=record}catch{}
    }
    pop('last',title+number(previous))
    if(pointer)pointer.goal=0
    setTimeout(()=>$('snowout').className='',160)
  }
}
const game=new Run(seedOf(params.get('seed')),event)
function ui(){
  document.body.className=intro?'intro':paused?'paused':'running'
  $('start').lastElementChild.textContent=paused?'RESUME':'START RUN'
}
function play(){
  audio.unlock()
  if(intro)audio.effect('start',game)
  paused=intro=false
  ui()
}
function release(){
  keys.clear()
  pointer=null
  trick=false
}
function pause(){
  if(intro)return
  if(paused)return play()
  paused=true
  release()
  audio.ride(game,false)
  ui()
}
function sound(){
  audio.toggle()
  $('sound').classList.toggle('muted',!audio.active)
  $('sound').setAttribute('aria-label',audio.active?'Mute sound':'Enable sound')
}
$('start').onclick=play
$('pause').onclick=pause
$('sound').onclick=sound
document.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>b.blur()))
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
  const k=e.code
  if(k==='KeyM')return sound()
  if(k==='Escape'||k==='KeyP')return pause()
  if(!['Space','KeyA','KeyD','ArrowLeft','ArrowRight','Enter'].includes(k))return
  if((k==='Space'||k==='Enter')&&e.target instanceof HTMLButtonElement)return
  e.preventDefault()
  if(intro||paused)play()
  if(k==='Space')trick=true
  keys.add(k)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
$('scene').addEventListener('pointerdown',e=>{
  if(e.button!==0||paused)return
  if(intro)play()
  audio.unlock()
  if(game.jump||game.y>0)trick=true
  if(pointer)return
  pointer={id:e.pointerId,x:e.clientX,goal:game.x}
  $('scene').setPointerCapture(e.pointerId)
})
window.addEventListener('pointermove',e=>{
  if(pointer?.id!==e.pointerId)return
  pointer.goal=clamp(pointer.goal+(e.clientX-pointer.x)*16/Math.min(innerWidth,innerHeight),game.x-6,game.x+6)
  pointer.x=e.clientX
})
for(const kind of ['pointerup','pointercancel'])window.addEventListener(kind,e=>{
  if(e.pointerId===pointer?.id)pointer=null
})
addEventListener('blur',()=>{release(); if(!demo&&!intro&&!paused)pause()})
addEventListener('resize',()=>{
  view.resize()
  if(paused)view.draw(game,0,false)
})
function control(){
  if(demo)return game.pilot()
  const key=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'))
  return key||(!pointer?0:clamp((pointer.goal-game.x)*.64,-1,1))
}
function hud(){
  $('score').textContent=number(game.score)
  $('multi').textContent='×'+game.mult
  $('level').style.transform='scaleX('+game.light+')'
}
ui()
let last=performance.now(),samples=0,elapsed=0
function frame(now) {
  const dt=clamp((now-last)/1000,0,.1)
  last=now
  if(!paused){
    if(!intro){
      accumulator+=dt
      while(accumulator>=step){
        game.tick(control(),demo||trick||keys.has('Space'))
        trick=false
        accumulator-=step
      }
      hud()
      audio.ride(game,true)
    }
    view.draw(game,dt,intro)
    samples++
    elapsed+=dt
    if(elapsed>2){
      if(samples/elapsed<46&&view.quality>.63) {
        view.quality*=.84
        view.resize()
      }
      elapsed=samples=0
    }
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
