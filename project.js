'use strict';

const film = document.querySelector('.film video');
const playFilm = document.querySelector('.play-film');
film.controls = false;
playFilm.hidden = false;
function showControls() {
  playFilm.hidden = true;
  film.controls = true;
}
playFilm.addEventListener('click', () => {
  // Also prefer the smaller stream on a metered or slow desktop connection.
  const network = navigator.connection;
  const poster = performance.getEntriesByName(film.poster)[0];
  const slowPoster = poster?.transferSize > 0 && poster.duration > 1000;
  if (network?.saveData || ['slow-2g', '2g', '3g'].includes(network?.effectiveType) || slowPoster) {
    film.src = film.querySelector('source[media]').src;
  }
  showControls();
  film.focus({ preventScroll: true });
  film.play().catch(() => {
    // Permit a retry from the poster if playback was blocked or interrupted.
    if (!film.error && film.paused) {
      film.controls = false;
      playFilm.hidden = false;
      playFilm.focus({ preventScroll: true });
    }
  });
});
film.addEventListener('play', showControls, { once: true });

function buttonGroup(id, onSelect) {
  const group = document.getElementById(id);
  const buttons = group.querySelectorAll('button');
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', String(button === item)));
      onSelect(button, index);
    });
  });
  group.hidden = false;
}

const cabinets = [...document.querySelectorAll('#cabinets img')].map(image => ({
  image, open: image.getAttribute('src'), description: image.alt
}));
buttonGroup('cabinet-control', button => {
  const closed = button.dataset.view === 'closed';
  for (const { image, open, description } of cabinets) {
    image.alt = closed ? 'Closed wooden cabinet with a single handle.' : description;
    image.src = closed ? 'media/closed.webp' : open;
  }
});

// Noise-free SPR, in probe order, from the manuscript's strategy comparison.
const notes = [
  'Before interaction, all strategies use the same initial twin. It passes 66 of 1,050 held-out sequences.',
  'The first probe helps reveal how the handle moves. AIP and the three fixed strategies each pass 10.3% of sequences.',
  'Fixed diagonal leads after two probes at 71.4%. AIP passes 65.7% and has two more opportunities to test its candidates.',
  'AIP reaches 91.7% on the third probe. This already exceeds the best fixed strategy’s four-probe result of 86.0%.',
  document.getElementById('takeaway').textContent
];
const costs = ['Before interaction', '1 probe in 1.63 s', '2 probes in 4.23 s', '3 probes in 5.86 s', '4 probes in 7.49 s'];
buttonGroup('probe-control', (_, index) => {
  document.querySelectorAll('[data-rates]').forEach(row => {
    const rate = row.dataset.rates.split(' ')[index] + '%';
    row.querySelector('b').style.width = rate;
    row.querySelector('strong').textContent = rate;
  });
  document.getElementById('cost').textContent = costs[index];
  document.getElementById('takeaway').textContent = notes[index];
});

const copy = document.getElementById('copy');
const citation = document.getElementById('citation');
const statusText = document.getElementById('copy-status');
let timer;
copy.hidden = false;
copy.addEventListener('click', async () => {
  const label = copy.querySelector('span');
  clearTimeout(timer);
  try {
    await navigator.clipboard.writeText(citation.textContent);
    label.textContent = 'Copied';
    statusText.textContent = 'Citation copied to the clipboard.';
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(citation);
    label.textContent = 'Selected';
    statusText.textContent = 'Citation selected. Use your device’s copy command.';
  }
  timer = setTimeout(() => {
    label.textContent = 'Copy';
    statusText.textContent = '';
  }, 2500);
});

const viewer = document.getElementById('viewer');
if (typeof viewer.showModal === 'function') {
  const fullImage = viewer.querySelector('img');
  document.querySelectorAll('a.zoom').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      fullImage.alt = link.querySelector('img').alt;
      fullImage.src = link.href;
      viewer.showModal();
      viewer.querySelector('.viewport').scrollTo(0, 0);
    });
  });
  viewer.querySelector('button').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('close', () => fullImage.removeAttribute('src'));
}
