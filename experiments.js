import {catalog,comparison} from './explorer/studies.js';

const section=document.querySelector('#experiments');
const get=s=>section.querySelector(s);
const all=s=>[...section.querySelectorAll(s)];
const tabs=all('[data-study]'), list=get('.study-list'), choices=get('.study-choices');
const slider=get('#study-time'), run=get('.study-run'), help=get('#study-help');
const panes=all('.study-pane').map(el=>({
  name:el.querySelector('strong'),action:el.querySelector('figcaption span'),
  reading:el.querySelector('.reading'),force:el.querySelector('.force'),
  box:el.querySelector('.study-object'),image:el.querySelector('img'),
  canvas:el.querySelector('canvas'),path:el.querySelector('.study-path'),
  trace:el.querySelector('.study-trace polyline'),marker:el.querySelector('.study-trace line')
}));
const canvases=panes.map(p=>p.canvas), selections=new Map();
let study, data, index, view, paths, requested, failed=false, loading=false;
let animation=0, gesture, lastPaths;
const image=name=>'explorer/experiments/'+name+'.webp';
function button(kind,id,text) {
  const b=document.createElement('button');
  b.type='button';b.dataset[kind]=id;b.textContent=text;
  return b;
}
function setRun(on) {
  run.title=on?'Pause motion':'Run the command';
  run.setAttribute('aria-label',run.title);
  run.children[0].toggleAttribute('hidden',on);
  run.children[1].toggleAttribute('hidden',!on);
}
function stop(){
  if(animation)cancelAnimationFrame(animation);
  animation=0;
  setRun(false);
}
function move(i) {
  index=i;
  const time=data.times[i],end=data.times.at(-1);
  const label=time.toFixed(2)+' s';
  slider.value=i;
  slider.setAttribute('aria-valuetext',label);
  slider.style.setProperty('--pos',(i/(data.times.length-1)*100)+'%');
  get('output').value=label+' / '+end.toFixed(2)+' s';
  panes.forEach((p,k)=>{
    const {values,unit,force}=data.panels[k];
    p.reading.textContent=values[i].toFixed(1)+unit;
    p.force.textContent=force?force[i].toFixed(2)+' N':'';
    const x=360*time/end;
    p.marker.setAttribute('x1',x);p.marker.setAttribute('x2',x);
  });
  schedule();
}
function schedule(){
  if(requested||!view)return;
  requested=requestAnimationFrame(()=>{
    requested=0;
    if(!view||!panes[0].box.clientWidth)return;
    const w=panes[0].box.clientWidth,h=panes[0].box.clientHeight;
    paths=view.draw(canvases,index,w,h,Math.max(1.5,window.devicePixelRatio));
    panes.forEach((p,k)=>{
      p.canvas.hidden=false;
      p.image.hidden=true;
      const trace=paths[k], [cx,cy]=trace[index];
      if(paths!==lastPaths){
        const points=trace.map(([x,y])=>x.toFixed(1)+','+y.toFixed(1)).join(' ');
        p.path.children[0].setAttribute('points',points);
        p.path.children[1].setAttribute('points',points);
      }
      const dot=p.path.lastElementChild;
      dot.setAttribute('cx',cx);dot.setAttribute('cy',cy);
      p.path.removeAttribute('hidden');
    });
    lastPaths=paths;
  });
}

function caption(){
  const text=data.note||view?.note()||{
    appearance:'Only the finish changes. The motion and force readings match the original.',
    scale:'The two models are shown at the same scale, so their dimensions can be compared directly.',
    physics:'The surfaces look the same. Compare the reaction forces at the start of the command.'
  }[data.choice];
  get('#study-caption').textContent=text;
  const graph=study==='households'?'Curves show reaction force (0–30 N).':'Curves show travel in the units above.';
  help.textContent=(failed?'Static views at '+(study==='households'?'1.74':'1.15')+' s. Move the slider to inspect the readings. '
    :'Drag either object to rotate both views. Scrub the slider or either curve to compare motion. ')+graph;
}
function useImages(){
  panes.forEach((p,k)=>{
    const {id,version,label}=data.panels[k];
    const suffix=['baseline','truth','physics'].includes(version)?'':'-'+version;
    p.image.src=image(id+suffix);p.image.alt=data.label+' · '+label;
    p.image.hidden=false;p.canvas.hidden=true;
    p.path.setAttribute('hidden','');
  });
}
function fallback(){
  failed=true;view=null;paths=null;
  useImages();caption();
}
async function prepare(){
  if(view||loading||failed)return;
  loading=true;
  try{
    const {makeStudyView}=await import('./explorer/study-view.js');
    view=makeStudyView(schedule,fallback);
    view.load(data.panels);caption();schedule();
  }catch(e){console.warn('3D comparison unavailable',e);fallback()}
  finally{loading=false}
}
function show(id,choice,keepTime=false) {
  stop();gesture=null;paths=null;
  const old=data;
  data=comparison(study,id,choice);
  selections.set(study,{id,choice:data.choice});
  get('#study-object').textContent=data.label;
  get('#study-command').textContent=data.info;
  get('.study-board').dataset.compare=data.choice;
  for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.case===id));
  if(!keepTime){
    choices.replaceChildren(...Object.entries(data.options).map(([key,text])=>{
      const b=button('choice',key,text);
      b.addEventListener('click',()=>{if(data.choice!==key)show(id,key,true)});
      return b;
    }));
  }
  choices.setAttribute('aria-label',study==='households'?'Choose a variant':'Choose an RSI checkpoint');
  for(const b of choices.children)b.setAttribute('aria-pressed',String(b.dataset.choice===data.choice));
  slider.max=data.times.length-1;
  panes.forEach((p,k)=>{
    const m=data.panels[k];
    p.name.textContent=m.label;
    p.action.textContent=m.action;
    p.force.hidden=!m.force;
    const values=m.force||m.values;
    const limit=m.force?30:Math.max(1,...data.panels.filter(b=>b.unit===m.unit).flatMap(b=>b.values));
    p.trace.setAttribute('points',values.map((v,i)=>
      (360*data.times[i]/data.times.at(-1)).toFixed(1)+','+(36-32*v/limit).toFixed(2)).join(' '));
  });
  if(view)view.load(data.panels,keepTime);
  else useImages();
  caption();
  // Dynamics has the same exterior. Start on the early reaction-force
  // comparison highlighted in each original household experiment.
  const changeMoment=data.choice==='physics'||old?.choice==='physics';
  move(keepTime&&!changeMoment?index:data.start);
}
function selectStudy(name){
  study=name;
  for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.study===name));
  const items=catalog(study);
  list.style.setProperty('--count',items.length);
  list.dataset.count=items.length;
  list.replaceChildren(...items.map(({id,label,noise})=>{
    const b=button('case',id,label);
    const pic=new Image(126,82);
    pic.src=image(id);pic.alt='';pic.loading='lazy';b.prepend(pic);
    if(noise){
      const n=document.createElement('small');n.textContent=noise+' noise';b.append(n);
    }
    b.addEventListener('click',()=>{if(data.id!==id)show(id,study==='households'?data.choice:undefined)});
    return b;
  }));
  const previous=selections.get(study);
  show(previous?.id||items[0].id,previous?.choice);
}
function nearest(t) {
  let i=0;
  while(i<data.times.length-1&&(data.times[i]+data.times[i+1])/2<t)i++;
  return i;
}
run.addEventListener('click',()=>{
  if(animation){stop();return}
  // Start a full stroke from the overview. Resume a paused partial stroke.
  if(index===data.start||index===data.times.length-1)move(0);
  const begin=performance.now(),offset=data.times[index],end=data.times.at(-1);
  setRun(true);
  function tick(now){
    const t=Math.min(end,offset+(now-begin)/1800);
    const i=nearest(t);
    if(i!==index)move(i);
    if(t>=end)stop();else animation=requestAnimationFrame(tick);
  }
  animation=requestAnimationFrame(tick);
});
slider.addEventListener('pointerdown',stop);
slider.addEventListener('input',()=>{stop();move(slider.valueAsNumber)});
get('.study-reset').addEventListener('click',()=>{stop();view?.reset();move(data.start)});
tabs.forEach(b=>b.addEventListener('click',()=>{if(b.dataset.study!==study)selectStudy(b.dataset.study)}));
panes.forEach((p,k)=>{
  const plot=p.marker.ownerSVGElement;
  function scrub(e){
    const box=plot.getBoundingClientRect();
    move(nearest((e.clientX-box.left)/box.width*data.times.at(-1)));
  }
  plot.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    stop();plot.setPointerCapture(e.pointerId);scrub(e);
  });
  plot.addEventListener('pointermove',e=>{
    if(plot.hasPointerCapture(e.pointerId))scrub(e);
  });
  p.box.addEventListener('pointerdown',e=>{
    if(!paths||gesture||e.button!==0)return;
    stop();
    const r=p.box.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const [gx,gy]=paths[k][index];
    const stroke=paths[k].some(([a,b])=>Math.hypot(a-gx,b-gy)>14);
    gesture={id:e.pointerId,x,y,drag:stroke&&Math.hypot(x-gx,y-gy)<20,dx:x-gx,dy:y-gy};
    p.box.setPointerCapture(e.pointerId);
  });
  p.box.addEventListener('pointermove',e=>{
    if(!view||gesture?.id!==e.pointerId)return;
    const r=p.box.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    if(gesture.drag){
      let distance=Infinity,target=index;
      paths[k].forEach(([a,b],i)=>{
        const d=Math.hypot(a-x+gesture.dx,b-y+gesture.dy);
        if(d<distance){target=i;distance=d}
      });
      move(target);
    }else{
      view.orbit(x-gesture.x,y-gesture.y);
      gesture.x=x;gesture.y=y;schedule();
    }
  });
  p.box.addEventListener('lostpointercapture',()=>{gesture=null});
});
get('.study-still').hidden=true;
for(const el of [get('.study-tabs'),list,get('.study-board'),help])el.hidden=false;
// Share a specific case without changing the independent asset library.
const params=new URLSearchParams(location.search);
const initial=tabs.find(b=>b.dataset.study===params.get('study'))?.dataset.study||'households';
const entry=catalog(initial).find(v=>v.id===params.get('case'));
if(entry){
  const options=comparison(initial,entry.id).options;
  const choice=Object.keys(options).find(key=>key===params.get('compare'));
  selections.set(initial,{id:entry.id,choice});
}
selectStudy(initial);
if('ResizeObserver' in window)new ResizeObserver(schedule).observe(panes[0].box);
else window.addEventListener('resize',schedule);
if('IntersectionObserver' in window) {
  new IntersectionObserver(([entry])=>{if(entry.isIntersecting)prepare();else stop()},{rootMargin:'200px'}).observe(section);
}else prepare();
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
