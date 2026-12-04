const SIMS = [];

function renderCards() {
  const box = document.getElementById('cards');
  box.innerHTML = '';
  for (const s of SIMS) {
    const a = document.createElement('a');
    a.className = 'card';
    a.href = s.href;
    a.innerHTML = '<img loading="lazy" alt="" src="' + s.img + '">' +
      '<div class="body"><h2></h2><p></p></div>';
    a.querySelector('h2').textContent = t(s.title);
    a.querySelector('p').textContent = t(s.text);
    box.appendChild(a);
  }
}

document.addEventListener('DOMContentLoaded', renderCards);
document.addEventListener('langchange', () => { if (document.getElementById('cards')) renderCards(); });
