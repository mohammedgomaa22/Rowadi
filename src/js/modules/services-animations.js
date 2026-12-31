import { gsap } from 'gsap';
import { animate } from 'motion';

export function initServicesAnimations(section, reduced) {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const entrances = new Set();
  const interactions = [];
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (reduced.matches) continue;
      const isHeader = target.matches('.services-intro');
      const elements = isHeader ? target.querySelectorAll('[data-services-intro]') : [target];
      const timeline = gsap.timeline({ defaults: { duration: .34, ease: 'power2.out', clearProps: 'opacity,transform' } });
      entrances.add(timeline);
      timeline.eventCallback('onComplete', () => entrances.delete(timeline));
      timeline.from(elements, { opacity: .72, y: 8, stagger: .055 });
      const artwork = target.querySelector('.service-art');
      if (artwork) timeline.from(artwork, { opacity: .66, y: 5 }, .06);
    }
  }, { threshold: .12 });
  section.querySelectorAll('.services-intro, .service-entry, .services-end').forEach(el => observer.observe(el));

  for (const entry of section.querySelectorAll('.service-entry')) {
    const layer = entry.querySelector('.art-foreground');
    const base = entry.querySelector('.art-depth');
    const arrow = entry.querySelector('.studio-arrow');
    let movement;
    let offset = 0;
    let pointerInside = matchMedia('(any-hover: hover)').matches && entry.matches(':hover');
    let focusInside = entry.contains(document.activeElement);
    const direction = section.matches(':dir(rtl)') ? -1 : 1;
    const render = value => {
      offset = value;
      layer.style.translate = '0 ' + (-value * 5) + 'px';
      base.style.translate = '0 ' + (value * 2) + 'px';
      arrow.style.translate = (value * direction * 3) + 'px';
    };
    const update = () => {
      movement?.stop();
      if (!reduced.matches) movement = animate(offset, Number(pointerInside || focusInside), { duration: .2, onUpdate: render });
    };
    entry.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      pointerInside = true;
      update();
    }, options);
    entry.addEventListener('pointerleave', () => {
      pointerInside = false;
      update();
    }, options);
    entry.addEventListener('focusin', () => {
      focusInside = true;
      update();
    }, options);
    entry.addEventListener('focusout', event => {
      if (entry.contains(event.relatedTarget)) return;
      focusInside = false;
      update();
    }, options);
    if (pointerInside || focusInside) update();
    interactions.push(() => {
      movement?.stop();
      render(0);
    });
  }

  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    entrances.forEach(timeline => timeline.progress(1));
    interactions.forEach(reset => reset());
  }, options);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    observer.disconnect();
    listeners.abort();
    entrances.forEach(timeline => timeline.kill());
    interactions.forEach(reset => reset());
  }, options);
}
