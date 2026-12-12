const SIMS = [
  {
    href: 'sims/orbits/', img: 'img/orbits.svg',
    title: { ru: 'Солнечная система', en: 'Solar system' },
    text: { ru: 'Гравитация, орбиты и законы Кеплера. Запусти свою планету или комету.',
            en: 'Gravity, orbits and Kepler laws. Launch your own planet or comet.' },
  },
  {
    href: 'sims/slingshot/', img: 'img/slingshot.svg',
    title: { ru: 'Гравитационная праща', en: 'Gravity assist' },
    text: { ru: 'Как зонд разгоняется о планету и почему это не бесплатно для неё.',
            en: 'How a probe gets faster by flying past a planet.' },
  },
  {
    href: 'sims/blackhole/', img: 'img/blackhole.svg',
    title: { ru: 'Чёрная дыра', en: 'Black hole' },
    text: { ru: 'Как гнётся свет около горизонта и откуда берётся тень.',
            en: 'How light bends near the horizon and where the shadow comes from.' },
  },
  {
    href: 'sims/pendulum/', img: 'img/pendulum.svg',
    title: { ru: 'Двойной маятник', en: 'Double pendulum' },
    text: { ru: 'Хаос: два почти одинаковых маятника через несколько секунд ведут себя совсем по-разному.',
            en: 'Chaos: two almost identical pendulums move in totally different ways after a few seconds.' },
  },
  {
    href: 'sims/lagrange/', img: 'img/lagrange.svg',
    title: { ru: 'Точки Лагранжа', en: 'Lagrange points' },
    text: { ru: 'Где можно висеть рядом с планетой, и почему у Юпитера тысячи попутчиков.',
            en: 'Where you can hang next to a planet, and why Jupiter has thousands of companions.' },
  },
];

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
