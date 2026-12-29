const section = document.querySelector('#explore');
const get = selector => section.querySelector(selector);
const panel = get('.experiment'), title = get('#asset-name');
const stage = get('.model-stage'), still = get('.model-still');
const canvas = get('canvas'), path = get('.joint-path'), grip = get('.grip');
const slider = get('input'), output = get('output'), play = get('.animate');
const video = get('video'), link = get('.grasp a');
const choices = [...section.querySelectorAll('[data-asset]')];
const modes = [...section.querySelectorAll('[data-mode]')];
const copy = {
  128: 'The handle rises and moves back as the lid pivots around its rear hinge.',
  225: 'The tip of the barrier travels in an arc around the pivot inside the post.',
  269: 'The handle traces a full circle while the base stays still.',
  294: 'For every 10 mm the platform rises, the counterweight on the right drops 6 mm.',
  391: 'The bolt slides along a straight guide. Pull it left to clear the keeper on the right.',
  130: 'The lever turns a quarter circle around the vertical valve stem.'
};
let active = choices[0], mode = 'model', scene, range, value, trace, gesture;
let queued, animation, failed = false, loading = false;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

function describe() {
  get('#explore-help').textContent = mode === 'model'
    ? 'Drag the teal point to move a joint. Drag the background to rotate the view.'
    : 'Watch the simulated gripper approach, grasp and release each handle in MuJoCo.';
  const note = get('.explore-note');
  note.textContent = copy[active.dataset.asset];
  note.hidden = false;
  title.textContent = active.getAttribute('aria-label') || active.textContent.trim();
  choices.forEach(a => a.setAttribute('aria-pressed', String(a === active)));
  modes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
}

function scheduleDraw() {
  if (queued || !scene || mode !== 'model') return;
  queued = requestAnimationFrame(() => {
    queued = 0;
    if (scene && mode === 'model') scene.draw(value);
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
  if (!scene || !range || mode !== 'model' || !stage.clientWidth) return;
  trace = scene.frame(stage.clientWidth,stage.clientHeight);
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
get('.home-view').addEventListener('click', () => {
  stop();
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
  if (!scene || !trace || gesture || e.button!==0) return;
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
  range = scene.load(active.dataset.asset);
  value = range.start;
  slider.min = range.min;
  slider.max = range.max;
  slider.setAttribute('aria-label',title.textContent+(range.rotation ? ' angle' : ' travel'));
  grip.hidden = false;
  path.removeAttribute('hidden');
  get('.joint-tools').hidden = false;
  frame();
  still.hidden = true;
}

function setMode(next,autoplay=false) {
  stop();
  gesture=null;
  mode = next;
  const clip = mode==='clip';
  panel.classList.toggle('show-clip',clip);
  get('.grasp').hidden = !clip;
  stage.hidden = clip;
  get('.joint-tools').hidden = clip || !scene;
  describe();
  if (clip) {
    if (video.src !== active.href) {
      video.hidden=false;
      if (failed) video.poster=active.querySelector('img').src;
      link.hidden=true;
      link.href=active.href;
      video.setAttribute('aria-label','Simulated gripper operating the '+title.textContent.toLowerCase());
      video.src=active.href;
      video.load();
    }
    if (autoplay) video.play().catch(()=>{ /* Native controls remain available. */ });
  } else {
    video.pause();
    if (range) frame();
    else if (scene) loadModel();
    else prepare();
  }
}
video.addEventListener('error',()=>{video.hidden=true;link.hidden=false});
function fallback() {
  failed=true;
  scene=null;
  get('.switch').hidden=true;
  setMode('clip');
}
async function prepare() {
  if (loading || scene || failed || mode!=='model') return;
  loading=true;
  try {
    const {makeScene}=await import('./scene.js');
    scene=makeScene(canvas);
    if (mode==='model') loadModel();
  } catch { fallback(); }
  finally { loading=false; }
}
canvas.addEventListener('webglcontextlost',fallback);
modes.forEach(button=>button.addEventListener('click',()=>{
  if (mode!==button.dataset.mode) setMode(button.dataset.mode,true);
}));
for (const a of choices) {
  a.setAttribute('role','button');
  a.addEventListener('keydown',e=>{
    if (e.key===' ') { e.preventDefault(); a.click(); }
  });
  a.addEventListener('click',e=>{
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (active===a) return;
    active=a;
    range=null;
    still.src=a.querySelector('img').src;
    setMode(mode,true);
  });
}
get('.explorer').classList.add('ready');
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
