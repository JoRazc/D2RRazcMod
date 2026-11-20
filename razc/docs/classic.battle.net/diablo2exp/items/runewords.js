(function () {
  'use strict';
  const form = document.getElementById('filters');
  const search = document.getElementById('search');
  const type = document.getElementById('type');
  const cards = Array.from(document.querySelectorAll('.runeword'));
  const count = document.getElementById('result-count');
  const empty = document.getElementById('empty');
  const normalise = s => s.toLocaleLowerCase('en').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[−–]/g, '-');
  const params = new URLSearchParams(location.search);
  search.value = params.get('q') || '';
  if (Array.from(type.options).some(o => o.value === params.get('type'))) type.value = params.get('type');
  for (const name of ['sockets','era']) {
    const selected = (params.get(name) || '').split(',');
    form.querySelectorAll('input[name="' + name + '"]').forEach(input => { input.checked = selected.includes(input.value); });
  }
  const selected = name => Array.from(form.querySelectorAll('input[name="'+name+'"]:checked'), i => i.value);
  const runeNames = new Set('el eld tir nef eth ith tal ral ort thul amn sol shael dol hel io lum ko fal lem pul um mal ist gul vex ohm lo sur ber jah cham zod'.split(' '));
  const data = cards.map(card => ({card, types:card.dataset.types.split(' '), sockets:card.dataset.sockets, era:card.dataset.era, runes:card.dataset.runes.split(' '), text:normalise(card.dataset.search)}));
  function update(changeUrl) {
    const terms = normalise(search.value).trim().split(/\s+/).filter(Boolean);
    const sockets = selected('sockets'), eras = selected('era');
    let matches = 0;
    for (const item of data) {
      const show = (type.value === 'all' || item.types.includes(type.value)) && (!sockets.length || sockets.includes(item.sockets)) && (!eras.length || eras.includes(item.era)) && terms.every(t => runeNames.has(t) ? item.runes.includes(t) : item.text.includes(t));
      item.card.hidden = !show;
      if (show) matches++;
      item.card.querySelectorAll('.rune-variant').forEach(v => { v.hidden = type.value !== 'all' && !v.dataset.types.split(' ').includes(type.value); });
    }
    count.textContent = matches + ' of ' + cards.length + ' rune words';
    empty.hidden = matches !== 0;
    if (changeUrl) {
      const query = new URLSearchParams();
      if (search.value.trim()) query.set('q', search.value.trim());
      if (type.value !== 'all') query.set('type', type.value);
      if (sockets.length) query.set('sockets', sockets.join(','));
      if (eras.length) query.set('era', eras.join(','));
      // Some browsers restrict history changes on local file URLs; filtering still works.
      try { history.replaceState(null, '', location.pathname + (query.size ? '?' + query.toString() : '') + location.hash); } catch (_) {}
    }
  }
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', () => update(true));
  form.addEventListener('change', () => update(true));
  form.addEventListener('reset', () => {
    // URL initialisation must not become the reset defaults.
    search.value = ''; type.value = 'all';
    form.querySelectorAll('input[type="checkbox"]').forEach(i => { i.checked = false; });
    setTimeout(() => update(true), 0);
  });
  document.getElementById('clear-empty').addEventListener('click', () => { form.reset(); search.focus(); });
  update(false);
  if (location.hash && location.hash !== '#jump' && location.hash !== '#filters') {
    const wanted = decodeURIComponent(location.hash.slice(1));
    const target = document.getElementById(wanted) || document.getElementById(wanted.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''));
    if (target) target.scrollIntoView();
  }
})();
