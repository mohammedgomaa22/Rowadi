export function mountPackages(section) {
  const articles = [...section.querySelectorAll('article')];
  const links = section.querySelectorAll('nav a');
  const layers = section.querySelectorAll('.layer');
  const stage = section.querySelector('.stage');
  const desktop = matchMedia('(min-width: 1024px) and (min-height: 700px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  let active = -1, frame, animation, engine;
  function update() {
    frame = 0;
    let index = 0;
    articles.forEach((article, i) => {
      if (article.getBoundingClientRect().top <= innerHeight * .44) index = i;
    });
    if (index === active) return;
    active = index;
    animation?.revert();
    layers.forEach((layer, i) => {
      layer.dataset.current = i === index ? 'yes' : 'no';
      if (i === index) links[i].setAttribute('aria-current', 'step');
      else links[i].removeAttribute('aria-current');
    });
    stage.querySelector('b').textContent = links[index].textContent;
    stage.style.setProperty('--progress', (index + 1) * 100 / articles.length + '%');
    stage.querySelector('.action').textContent = articles[index].querySelector('.action').textContent;
    if (reduced.matches || navigator.connection?.saveData) return;
    const illustration = desktop.matches ? layers[index].querySelector('svg') : articles[index].querySelector('.plate');
    engine ??= import('gsap');
    engine.then(({ gsap }) => {
      if (controller.signal.aborted || active !== index || reduced.matches) return;
      animation?.revert();
      animation = gsap.timeline().fromTo(illustration, { y: 16, scale: .95 }, { y: 0, scale: 1, duration: .55, ease: 'power3.out' });
      animation.fromTo(articles[index].querySelector('h3 span'), { y: 8 }, { y: 0, duration: .35 }, 0);
    }).catch(() => {});
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function refresh() {
    active = -1;
    schedule();
  }
  window.addEventListener('scroll', schedule, options);
  window.addEventListener('resize', schedule, options);
  desktop.addEventListener('change', refresh, options);
  reduced.addEventListener('change', refresh, options);
  update();
  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    animation?.revert();
  };
}
