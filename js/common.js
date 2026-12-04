// общие штуки для всех страниц: язык, ползунки, канвас под размер экрана

const Lang = {
  get() { return document.documentElement.dataset.lang || 'ru'; },
  set(l) {
    document.documentElement.dataset.lang = l;
    document.documentElement.lang = l;
    try { localStorage.setItem('lang', l); } catch (e) {}
    document.querySelectorAll('.lang-btn').forEach(b => { b.textContent = l === 'ru' ? 'EN' : 'RU'; });
    document.dispatchEvent(new CustomEvent('langchange', { detail: l }));
  },
  init() {
    let l = 'ru';
    try { l = localStorage.getItem('lang') || (navigator.language.startsWith('ru') ? 'ru' : 'en'); } catch (e) {}
    Lang.set(l);
    document.querySelectorAll('.lang-btn').forEach(b => {
      b.addEventListener('click', () => Lang.set(Lang.get() === 'ru' ? 'en' : 'ru'));
    });
  }
};

// t({ru: '...', en: '...'}) для текста, который рисуется из js
function t(s) { return typeof s === 'string' ? s : (s[Lang.get()] || s.ru); }

// ползунок <input type=range data-key=...> + <output for=...>
function bindSliders(root, onChange) {
  const vals = {};
  root.querySelectorAll('input[type=range]').forEach(inp => {
    const out = root.querySelector('output[for="' + inp.id + '"]');
    const fmt = inp.dataset.fmt ? new Function('v', 'return ' + inp.dataset.fmt) : (v => v);
    const upd = () => {
      vals[inp.dataset.key] = parseFloat(inp.value);
      if (out) out.textContent = fmt(parseFloat(inp.value));
      if (onChange) onChange(inp.dataset.key, vals[inp.dataset.key]);
    };
    inp.addEventListener('input', upd);
    upd();
  });
  return vals;
}

// канвас с учётом devicePixelRatio, cb(w, h) вызывается при каждом ресайзе
function fitCanvas(canvas, cb) {
  const ctx = canvas.getContext('2d');
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (cb) cb(r.width, r.height);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  return ctx;
}

document.addEventListener('DOMContentLoaded', Lang.init);
