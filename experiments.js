// The chapter times follow the cuts in the three recordings (seconds).
(() => {
  const section = document.getElementById('experiments');
  const get = selector => section.querySelector(selector);
  const player = get('.study-player');
  const video = get('video');
  const tabs = [...section.querySelectorAll('[data-study]')];
  const caption = get('figcaption');
  const play = get('.study-toggle');
  const seek = get('.study-seek');
  const clock = get('.study-clock');
  const chapter = get('.study-chapter select');
  const rate = get('.study-rate');
  const expand = get('.study-expand');
  const studies = {
    households: {
      duration: 93.8,
      label: video.getAttribute('aria-label'),
      caption: caption.textContent,
      chapters: [[0,'Drawer cabinet'], [13.4,'Dishwasher'], [26.8,'Microwave'],
        [40.2,'Refrigerator'], [53.6,'Toaster'], [67,'Countertop oven'], [80.4,'Window']]
    },
    checkpoints: {
      duration: 1103 / 30,
      label: 'Predicted and measured motion at different RSI checkpoints',
      caption: 'R0 predicts that the turntable handle slides. By R2, the predicted path follows the measured arc. On the sliding bolt, R15 finds the stop on the third probe, leaving the fourth to check the fit.',
      chapters: [[0,'Overview'], [5.7,'Turntable'], [14.7,'Telescopic rail'],
        [23.7,'Sliding bolt'], [32.7,'Results']]
    },
    noise: {
      duration: 43.8,
      label: 'Motion predictions under high and low measurement noise',
      caption: 'These six examples show high and low measurement noise during probing. On the telescopic rail, predicted travel rises from 61.5 mm at R6 to 108.7 mm at R10, close to the measured 108.6 mm. The final scores include all three noise levels.',
      chapters: [[0,'Overview'], [4,'Yarn winder'], [9.8,'Cam lift'], [15.6,'Telescopic rail'],
        [21.4,'Counterweighted lift'], [27.2,'Syringe plunger'], [33,'Sliding bolt'], [38.8,'Results']]
    }
  };
  let current = studies.households;
  const time = seconds => Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0');
  function update() {
    const seconds = video.currentTime;
    const end = Math.round(current.duration);
    const shown = video.ended ? end : Math.floor(seconds);
    seek.value = seconds;
    seek.style.setProperty('--played', (100*seconds/current.duration) + '%');
    clock.textContent = time(shown) + ' / ' + time(end);
    seek.setAttribute('aria-valuetext',time(shown) + ' of ' + time(end));
    const index = current.chapters.filter(([start])=>seconds + .001 >= start).length - 1;
    if (chapter.selectedIndex !== index) chapter.selectedIndex = index;
  }
  function updateButton() {
    const paused = video.paused || video.ended;
    play.children[0].toggleAttribute('hidden',!paused);
    play.children[1].toggleAttribute('hidden',paused);
    play.title = paused ? 'Play' : 'Pause';
    play.setAttribute('aria-label',play.title);
  }
  function load(tab) {
    current = studies[tab.dataset.study];
    tabs.forEach(item=>item.setAttribute('aria-pressed',String(item===tab)));
    video.setAttribute('aria-label',current.label);
    video.poster = tab.href.replace('.mp4', '.jpg');
    caption.textContent = current.caption;
    seek.max = current.duration;
    chapter.replaceChildren(...current.chapters.map(([start,name])=>new Option(name,start)));
    video.playbackRate = Number(rate.value);
    update();
    updateButton();
  }
  function start() {
    video.play().catch(error=>{
      if (error.name !== 'AbortError') updateButton();
    });
  }
  function toggle() {
    if (video.paused || video.ended) start();
    else video.pause();
  }
  function jump(target) {
    // Seeking the untouched poster must load a frame even while paused.
    if (video.readyState === 0 && video.paused && video.preload === 'none') {
      video.preload = 'metadata';
      video.load();
    }
    video.currentTime = Math.min(current.duration,Math.max(0,target));
    update();
  }
  for (const tab of tabs) {
    tab.setAttribute('role','button');
    tab.addEventListener('keydown',event=>{
      if (event.key===' ') { event.preventDefault(); tab.click(); }
    });
    tab.addEventListener('click',event=>{
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || video.error) return;
      event.preventDefault();
      if (current !== studies[tab.dataset.study]) {
        video.pause();
        video.src = tab.href;
        video.load();
        load(tab);
      }
      start();
    });
  }
  chapter.addEventListener('change',()=>{ jump(Number(chapter.value)); start() });
  rate.addEventListener('change',()=>{video.playbackRate=Number(rate.value)});
  seek.addEventListener('input',()=>jump(seek.valueAsNumber));
  seek.addEventListener('keydown',event=>{
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
      event.preventDefault();
      jump(video.currentTime + (['ArrowLeft','ArrowDown'].includes(event.key) ? -1 : 1));
    }
  });
  video.addEventListener('timeupdate',update);
  video.addEventListener('loadedmetadata',()=>{video.playbackRate=Number(rate.value);update()});
  ['play','pause','ended'].forEach(name=>video.addEventListener(name,updateButton));
  play.addEventListener('click',toggle);
  video.addEventListener('click',toggle);
  // On iPhones the media element may be the only available fullscreen surface.
  const canExpand = document.fullscreenEnabled && player.requestFullscreen;
  if (canExpand || video.webkitEnterFullscreen) {
    expand.addEventListener('click',async()=>{
      if (document.fullscreenElement===player) { await document.exitFullscreen(); return; }
      if (canExpand) {
        try { await player.requestFullscreen(); return; } catch { /* Try native playback. */ }
      }
      if (video.webkitEnterFullscreen) {
        if (!video.readyState) {
          video.addEventListener('loadedmetadata',()=>video.webkitEnterFullscreen(),{once:true});
          start();
        } else video.webkitEnterFullscreen();
      } else window.open(video.src,'_blank','noopener');
    });
    document.addEventListener('fullscreenchange',()=>{
      expand.title = document.fullscreenElement===player ? 'Exit full screen' : 'Full screen';
      expand.setAttribute('aria-label',expand.title);
    });
  } else expand.hidden=true;
  video.addEventListener('error',()=>{
    get('.study-tools').hidden=true;
    video.controls=true;
    caption.textContent='Select a video title above to open the recording directly.';
  });
  load(tabs[0]);
  player.classList.add('enhanced');
  get('.study-tools').hidden=false;
  video.controls=false;
})();
