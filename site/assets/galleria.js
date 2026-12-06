import {
  loadCatalog, GAITS, GAIT_ORDER, esc, badge, thumbButton, createLightbox, renderLicense,
  formatDate, galleryAbsUrl, breedLabel, showError, speciesWords,
} from './common.js';

const main = document.getElementById('gallery');
const colorSelect = document.getElementById('filter-color');
const gaitSelect = document.getElementById('filter-gait');
const bestSelect = document.getElementById('filter-best');

try {
  const c = await loadCatalog();
  const gid = new URLSearchParams(location.search).get('g');
  const g = c.galleryById[gid];
  if (!g) {
    main.innerHTML = '<p class="empty">Galleriaa ei löytynyt. <a href="./">Takaisin etusivulle</a></p>';
  } else {
    init(c, g);
  }
} catch (err) {
  showError(main, err);
}

function init(c, g) {
  const title = `${g.title} ${formatDate(g.date)}`;
  document.title = `${title} – Anniina Sipria - Valokuvat`;
  document.getElementById('title').textContent = title;

  const words = speciesWords(g.species);
  if (g.species === 'koira') document.getElementById('filter-gait-label').textContent = 'Liike';
  const breeds = [...new Set(g.entries.map(e => e.horse.breed))];
  const breedText = breeds.length === 1 ? breeds[0] : `${breeds.length} rotua`;
  document.getElementById('summary').textContent =
    `${g.discipline} · ${g.horses} ${words.many} · ${g.photos.toLocaleString('fi')} kuvaa`
    + (g.bestPhotos ? ` (parhaat ${g.bestPhotos})` : '') + ` · ${breedText}`;

  const colors = [...new Set(g.entries.map(e => e.horse.color))].sort((a, b) => a.localeCompare(b, 'fi'));
  for (const col of colors) colorSelect.add(new Option(col, col));
  const used = new Set(g.entries.flatMap(e => Object.keys(e.gaitCounts)));
  for (const k of GAIT_ORDER) if (used.has(k)) gaitSelect.add(new Option(GAITS[k], k));

  // Parhaat kuvat oletuksena, jos galleriaan on valittu parhaat (?kuvat=kaikki näyttää kaikki)
  const params = new URLSearchParams(location.search);
  if (g.bestPhotos) {
    document.getElementById('filter-best-label').hidden = false;
    bestSelect.value = params.get('kuvat') === 'kaikki' ? 'kaikki' : '';
  }
  const showAll = () => !g.bestPhotos || bestSelect.value === 'kaikki';

  const lightbox = createLightbox(c);

  function render() {
    const color = colorSelect.value;
    const gait = gaitSelect.value;
    main.innerHTML = '';
    for (const e of g.entries) {
      const h = e.horse;
      if (color && h.color !== color) continue;
      const ks = [];
      for (let k = e.start; k < e.start + e.count; k++) {
        if ((!gait || c.gaits[k] === gait) && (showAll() || c.isBest(k))) ks.push(k);
      }
      if (!ks.length) continue;

      const row = document.createElement('section');
      row.className = 'horse-row';
      row.id = 'h-' + h.id;

      const otherGalleries = h.entries.filter(x => x.gallery !== g).length;
      const info = document.createElement('div');
      info.className = 'horse-info';
      info.innerHTML = `
        <h2>${esc(h.name)}${e.number ? ` <span class="num">#${esc(e.number)}</span>` : ''}</h2>
        <dl>
          <dt>Rotu</dt><dd>${esc(breedLabel(h))}</dd>
          <dt>Väri</dt><dd>${esc(h.color)}</dd>
          ${h.gender ? `<dt>Sukupuoli</dt><dd>${esc(h.gender)}</dd>` : ''}
          ${h.born ? `<dt>Syntynyt</dt><dd>${esc(h.born)}</dd>` : ''}
          <dt>Kuvia</dt><dd>${showAll() ? e.count : `${e.bestCount} / ${e.count}`}</dd>
        </dl>
        <p class="desc">${esc(e.colorDesc)}${e.colorDesc && e.notes ? '<br>' : ''}${esc(e.notes)}</p>
        ${h.unnamed ? '' : `<a class="more" href="haku.html?hevonen=${encodeURIComponent(h.id)}">Kaikki kuvat ${speciesWords(h.species).of}${otherGalleries ? ` (${otherGalleries + 1} galleriaa)` : ''} →</a>`}`;
      const counts = document.createElement('div');
      counts.className = 'gait-counts';
      const gc = showAll() ? e.gaitCounts : e.bestGaitCounts;
      for (const k of GAIT_ORDER) if (gc[k]) counts.appendChild(badge(k, `${GAITS[k]} ${gc[k]}`));
      info.appendChild(counts);

      const strip = document.createElement('div');
      strip.className = 'strip';
      ks.forEach((k, i) => {
        const btn = thumbButton(c, k, { showFile: true });
        btn.addEventListener('click', () => lightbox.open(ks, i));
        strip.appendChild(btn);
      });

      row.append(info, strip);
      main.appendChild(row);
    }
    if (!main.children.length) main.innerHTML = '<p class="empty">Ei kuvia valituilla suodattimilla.</p>';
  }

  colorSelect.addEventListener('change', render);
  gaitSelect.addEventListener('change', render);
  bestSelect.addEventListener('change', () => {
    const u = new URL(location.href);
    if (bestSelect.value) u.searchParams.set('kuvat', bestSelect.value); else u.searchParams.delete('kuvat');
    history.replaceState(null, '', u);
    render();
  });
  render();
  renderLicense(document.getElementById('license'), g.credit, galleryAbsUrl(g.id));

  // Linkki suoraan hevosen riville (#h-<id>)
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
}
