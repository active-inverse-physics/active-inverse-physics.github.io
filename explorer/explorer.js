const section = document.querySelector('#explore');
const get = selector => section.querySelector(selector);
const panel = get('.experiment'), title = get('#asset-name');
const stage = get('.model-stage'), still = get('.model-still');
const canvas = get('canvas'), path = get('.joint-path'), grip = get('.grip');
const slider = get('input'), output = get('output'), play = get('.animate');
const video = get('video'), link = get('.grasp a');
const choices = [...section.querySelectorAll('[data-asset]')];
const modes = [...section.querySelectorAll('[data-mode]')];
const families = [...section.querySelectorAll('[data-group]')];
const selected = new Map();
const ruler = get('.scale-reference');
const focus = get('.focus-view');
const copy = {
  drawer: 'The top drawer slides straight out on rails. Switch to the tilt-out bin to try the same handle with a different joint.',
  tilt: 'The bin pivots about its lower edge. The handle follows an arc even though the front looks just like the sliding drawer.',
  microwave: 'A vertical hinge on the left makes the handle sweep sideways as the door opens.',
  oven: 'The door tilts down about a horizontal hinge below the rack.',
  toaster: 'The front lever travels 65 mm straight down along the guide beside the timer.',
  fryer: 'The basket slides forward while the housing and controls stay in place.',
  128: 'The handle rises and moves back as the lid pivots around its rear hinge.',
  225: 'The barrier rises around a pivot inside the post. Follow the arc at the free end.',
  269: 'The handle traces a full circle while the base stays still.',
  294: 'This tabletop lift has a 258 × 160 mm base and 97 mm of vertical travel. For every 10 mm the platform rises, the counterweight drops 6 mm.',
  391: 'The bolt slides along a straight guide. Pull it left to clear the keeper on the right.',
  130: 'The lever turns a quarter circle around the vertical valve stem.'
};
const initialId = new URLSearchParams(location.search).get('asset');
let active = choices.find(a=>a.dataset.asset===initialId) || choices[0];
let mode = 'arm', scene, range, value, trace, gesture;
let zoomed = false, armReady = false, failed = false;
const replay = () => failed || (mode === 'arm' && scene && !armReady);
const live = () => mode !== 'clip' && !replay();
let queued, animation, loading = false;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

function describe() {
  const recorded = mode === 'clip', withArm = mode === 'arm';
  title.textContent = active.textContent.trim();
  get('#asset-type').textContent = recorded ? 'MuJoCo · Recorded grasp'
    : replay() ? 'Pro-m6-696 · Kinematic replay'
    : withArm ? 'Pro-m6-696 · Kinematic demo' : 'Interactive 3D model';
  get('#explore-help').textContent = recorded && failed ? 'This recording shows the original gripper test in MuJoCo.' : recorded
    ? 'Watch a recorded gripper test in MuJoCo. Choose “With arm” to return to the interactive demo.'
    : replay() ? 'Use the video controls to explore the recorded arm motion.'
    : 'Drag the teal point to move the joint. Drag anywhere else to rotate the view.';
  const note = get('.explore-note');
  note.textContent = copy[active.dataset.asset];
  note.hidden = false;
  selected.set(active.dataset.family,active);
  choices.forEach(a => {
    a.setAttribute('aria-pressed',String(a === active));
    a.hidden = a.dataset.family !== active.dataset.family;
  });
  families.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.group === active.dataset.family)));
  modes.forEach(b => {
    b.setAttribute('aria-pressed',String(b.dataset.mode === mode));
    b.hidden = (b.dataset.mode === 'clip' && !active.dataset.clip) || (b.dataset.mode === 'model' && failed);
  });
  get('.experiment-head .switch').hidden = modes.filter(b=>!b.hidden).length < 2;
  focus.hidden = !withArm;
  focus.setAttribute('aria-pressed',String(zoomed));
  focus.title = zoomed ? 'Show full arm' : 'Zoom in on object';
  focus.setAttribute('aria-label',focus.title);
}

function scheduleDraw() {
  if (queued || !scene || !live()) return;
  queued = requestAnimationFrame(() => {
    queued = 0;
    if (scene && live() && range) { scene.draw(value); still.hidden = true; }
  });
}

function move(next) {
  value = clamp(next, range.min, range.max);
  const t = (value - range.min) / (range.max - range.min);
  const digits = Math.round(value*10)/10;
  const label = String(digits).replace('-', '−') + (range.rotation ? '°' : ' mm');
  slider.value = value;
  slider.style.setProperty('--pos', (100*t) + '%');
  slider.setAttribute('aria-valuetext', label);
  output.value = label;
  const i = Math.min(trace.length-2,Math.floor(t*(trace.length-1)));
  const s = t*(trace.length-1)-i;
  const point = trace[i].map((a,k) => a + s*(trace[i+1][k]-a));
  grip.style.left = point[0] + 'px';
  grip.style.top = point[1] + 'px';
  scheduleDraw();
}

function frame() {
  if (!scene || !range || !live() || !stage.clientWidth) return;
  trace = scene.frame(stage.clientWidth,stage.clientHeight,window.devicePixelRatio,zoomed);
  // Keep the reference readable at both object and full-arm magnifications.
  const pxPerCm = scene.pixelsPerMetre()/100;
  const target = Math.min(74,stage.clientWidth*.15);
  const cm = [1,2,5,10,20,50,100].reduce((a,b)=>
    Math.abs(b*pxPerCm-target)<Math.abs(a*pxPerCm-target) ? b : a);
  ruler.textContent = cm+' cm';
  ruler.style.setProperty('--length', (cm*pxPerCm)+'px');
  ruler.hidden = false;
  get('polyline').setAttribute('points',trace.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' '));
  path.querySelectorAll('circle').forEach((circle,i) => {
    const [x,y] = trace[i ? trace.length-1 : 0];
    circle.setAttribute('cx',x);
    circle.setAttribute('cy',y);
  });
  move(value);
}
function setPlaying(on) {
  play.children[0].toggleAttribute('hidden',on);
  play.children[1].toggleAttribute('hidden',!on);
  play.title = on ? 'Pause joint motion' : 'Play joint motion';
  play.setAttribute('aria-label',play.title);
}
function stop() {
  if (animation) cancelAnimationFrame(animation);
  animation = 0;
  setPlaying(false);
}
play.addEventListener('click', () => {
  if (animation) { stop(); return; }
  const {min,max} = range;
  const start = performance.now();
  const phase = Math.acos(clamp(1-2*(value-min)/(max-min),-1,1));
  setPlaying(true);
  function tick(now) {
    const angle = phase + (now-start)*Math.PI/2800;
    move(min + (1-Math.cos(angle))*(max-min)/2);
    animation = requestAnimationFrame(tick);
  }
  animation = requestAnimationFrame(tick);
});
slider.addEventListener('pointerdown', stop);
slider.addEventListener('input', () => {stop(); move(slider.valueAsNumber)});
slider.addEventListener('keydown', e => {
  const direction = {ArrowRight:1, ArrowUp:1, ArrowLeft:-1, ArrowDown:-1}[e.key];
  if (!direction) return;
  e.preventDefault();
  stop();
  move(value+direction*(e.shiftKey ? 10 : 1));
});
focus.addEventListener('click', () => {
  zoomed = !zoomed;
  describe();
  frame();
});
get('.home-view').addEventListener('click', () => {
  stop();
  zoomed = false;
  describe();
  scene.reset();
  value = range.start;
  frame();
});

// Use the screen-space projection of the actual 3D handle trajectory. Testing
// segments rather than vertices keeps small strokes continuous on touch screens.
function nearest(x,y) {
  let dist=Infinity, t=0;
  for (let i=1;i<trace.length;i++) {
    const [a,b]=trace[i-1], u=trace[i][0]-a, v=trace[i][1]-b;
    const s=clamp(((x-a)*u+(y-b)*v)/(u*u+v*v||1),0,1);
    const d=Math.hypot(x-a-u*s,y-b-v*s);
    if (d<dist) {dist=d; t=(i-1+s)/(trace.length-1)}
  }
  return {dist, q:range.min+t*(range.max-range.min)};
}
stage.addEventListener('pointerdown', e => {
  if (!scene || !range || !trace || gesture || e.button!==0) return;
  stop();
  const box=stage.getBoundingClientRect();
  const x=e.clientX-box.left, y=e.clientY-box.top;
  const hit=nearest(x,y);
  const dx=x-parseFloat(grip.style.left), dy=y-parseFloat(grip.style.top);
  const handle=Math.hypot(dx,dy)<25;
  gesture={id:e.pointerId,x,y,dx:handle?dx:0,dy:handle?dy:0,move:handle || hit.dist<12};
  stage.setPointerCapture(e.pointerId);
  if (!handle && gesture.move) move(hit.q);
});
stage.addEventListener('pointermove', e => {
  if (gesture?.id!==e.pointerId) return;
  const box=stage.getBoundingClientRect(), x=e.clientX-box.left,y=e.clientY-box.top;
  if (gesture.move) move(nearest(x-gesture.dx,y-gesture.dy).q);
  else {
    scene.orbit(x-gesture.x,y-gesture.y);
    gesture.x=x; gesture.y=y;
    frame();
  }
});
stage.addEventListener('lostpointercapture', () => {gesture=null});

function loadModel() {
  range = scene.load(active.dataset.asset, mode === 'arm');
  value ??= range.start;
  slider.min = range.min;
  slider.max = range.max;
  slider.setAttribute('aria-label',title.textContent+(range.rotation ? ' angle' : ' travel'));
  grip.hidden = false;
  path.removeAttribute('hidden');
  get('.joint-tools').hidden = false;
  frame();
}

function armPoster() { return 'explorer/preview/'+active.dataset.asset+'-arm.webp?v=2'; }

function setMode(next,autoplay=false) {
  stop();
  gesture=null;
  zoomed=false;
  range=null;
  trace=null;
  mode=next;
  const clip=!live();
  panel.classList.toggle('show-clip',clip);
  get('.grasp').hidden= !clip;
  stage.hidden=clip;
  get('.joint-tools').hidden=clip || !scene;
  describe();
  const poster=armPoster();
  if (clip) {
    const url=mode==='clip'?active.dataset.clip:active.getAttribute('href');
    if (video.getAttribute('src') !== url) {
      video.hidden=false;
      link.hidden=true;
      link.href=url;
      video.poster=mode==='clip'?active.querySelector('img').src:poster;
      video.setAttribute('aria-label',get('#asset-type').textContent+' with '+title.textContent);
      video.src=url;
      video.load();
    }
    if (autoplay) video.play().catch(()=>{ /* Native controls remain available. */ });
  } else {
    video.pause();
    if (scene) loadModel();
    else {
      still.src=mode==='arm'?poster:active.querySelector('img').src;
      still.alt=title.textContent;
      prepare();
    }
  }
}
video.addEventListener('error',()=>{video.hidden=true;link.hidden=false});
function fallback() {
  failed=true;
  scene=null;
  setMode(mode==='clip'?'clip':'arm');
}
async function prepare() {
  if (loading || scene || failed || !live()) return;
  loading=true;
  try {
    const {makeScene}=await import('./scene.js?v=3');
    const viewer=makeScene(canvas);
    try {
      await viewer.prepareArm();
      armReady=true;
    } catch { /* Keep the object-only viewer and the rendered arm replay. */ }
    if(failed)return;
    scene=viewer;
    if(mode!=='clip')setMode(mode);
  } catch { fallback(); }
  finally { loading=false; }
}
canvas.addEventListener('webglcontextlost',fallback);
modes.forEach(button=>button.addEventListener('click',()=>{
  if (mode!==button.dataset.mode) setMode(button.dataset.mode,true);
}));
function choose(a) {
  if(active===a)return;
  active=a;
  value=null;
  setMode(mode==='clip'&&!a.dataset.clip?'arm':mode,true);
}
families.forEach(button=>button.addEventListener('click',()=>{
  const name=button.dataset.group;
  choose(selected.get(name)||choices.find(a=>a.dataset.family===name));
}));
for (const a of choices) {
  a.setAttribute('role','button');
  a.addEventListener('keydown',e=>{
    if (e.key===' ') { e.preventDefault(); a.click(); }
  });
  a.addEventListener('click',e=>{
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    choose(a);
  });
}
get('.categories').hidden=false;
get('.explorer').classList.add('ready');
if(active!==choices[0]) {
  still.src=armPoster();
  still.alt=active.textContent.trim();
}
panel.hidden=false;
describe();
if ('ResizeObserver' in window) new ResizeObserver(frame).observe(stage);
else window.addEventListener('resize',frame);
if ('IntersectionObserver' in window) {
  const lazy=new IntersectionObserver(entries=>{
    if (entries[0].isIntersecting) {lazy.disconnect();prepare()}
  },{rootMargin:'360px'});
  lazy.observe(panel);
  new IntersectionObserver(entries=>{
    if (!entries[0].isIntersecting) {stop();video.pause()}
  }).observe(panel);
} else prepare();
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) {stop();video.pause()}
});
