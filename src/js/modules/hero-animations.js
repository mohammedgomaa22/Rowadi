import { gsap } from 'gsap';
import { animate } from 'motion';

export function animateHome(header, reduced) {
  if (reduced.matches) return;
  const entrance = gsap.timeline({ defaults: { duration: .48, ease: 'power2.out', clearProps: 'opacity,transform' } });
  entrance.from(header.querySelector('.studio-bar'), { opacity: .7, y: -8 })
    .from('[data-reveal]', { opacity: .45, y: 12, stagger: .065 }, .08);

  let navigation;
  const enter = (target) => {
    if (reduced.matches) return;
    navigation?.progress(1);
    navigation = gsap.from(target, { opacity: .65, y: -5, duration: .22, clearProps: 'opacity,transform' });
  };
  header.querySelectorAll('details').forEach(group => {
    group.addEventListener('toggle', () => {
      if (group.open && !group.closest('dialog[open]')) enter(group.querySelector('ul'));
    });
  });
  const drawer = header.querySelector('dialog');
  const drawerTop = drawer.querySelector('.studio-drawer__top');
  const rows = drawer.parentElement.querySelectorAll('.studio-nav > *');
  const footerControls = header.querySelector('.studio-controls');
  const descriptor = drawer.querySelector('.studio-drawer__descriptor');
  const drawerElements = [drawer, drawerTop, ...rows, footerControls, descriptor];
  let drawerMotion;
  let finishClosing;

  header.addEventListener('studio-drawer-open', () => {
    if (reduced.matches) return;
    drawerMotion = gsap.timeline({ defaults: { ease: 'power2.out', duration: .22 } })
      .from(drawer, { opacity: 0, duration: .14 }, 0)
      .from(drawerTop, { opacity: .45, y: -8 }, .02)
      .from(rows, { opacity: .38, y: 7, stagger: .019 }, .055)
      .from([footerControls, descriptor], { opacity: .45, y: 6 }, .12);
  });
  header.addEventListener('studio-drawer-close', event => {
    if (reduced.matches || !drawerMotion?.progress()) return;
    finishClosing = event.detail;
    drawerMotion.eventCallback('onReverseComplete', finishClosing).timeScale(1.65).reverse();
    event.preventDefault();
  });
  header.addEventListener('studio-drawer-closed', () => {
    drawerMotion?.kill();
    drawerMotion = undefined;
    finishClosing = undefined;
    gsap.set(drawerElements, { clearProps: 'opacity,transform' });
  });

  const footerCta = document.querySelector('.footer-cta');
  if (footerCta) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (!reduced.matches) gsap.from(footerCta.querySelectorAll('[data-footer-reveal]'), {
        opacity: .76, y: 8, duration: .36, stagger: .08, clearProps: 'opacity,transform',
      });
    }, { threshold: .15 });
    observer.observe(footerCta);
  }
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      entrance.progress(1);
      navigation?.progress(1);
      if (finishClosing) finishClosing();
      else drawerMotion?.progress(1);
    }
  });

  for (const action of document.querySelectorAll('.studio-button:not(.service-action), .footer-cta__link')) {
    const arrow = action.querySelector('.studio-arrow');
    let shift;
    let offset = 0;
    const move = (distance) => {
      shift?.stop();
      if (reduced.matches) return;
      const direction = document.documentElement.dir === 'rtl' ? -1 : 1;
      shift = animate(offset, distance * direction, {
        duration: .2,
        onUpdate: (value) => {
          offset = value;
          arrow.style.translate = value + 'px';
        },
      });
    };
    action.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch') move(3);
    });
    action.addEventListener('pointerleave', () => move(0));
    reduced.addEventListener('change', () => {
      shift?.stop();
      offset = 0;
      arrow.style.removeProperty('translate');
    });
  }

  for (const button of document.querySelectorAll('button[data-micro], .footer-social__link, .footer-top')) {
    let feedback;
    let currentScale = 1;
    const updateScale = (value) => {
      currentScale = value;
      button.style.scale = String(value);
    };
    const scale = (value) => {
      feedback?.stop();
      if (!reduced.matches) feedback = animate(currentScale, value, { duration: .16, onUpdate: updateScale });
    };
    button.addEventListener('pointerdown', () => scale(.92));
    for (const event of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) {
      button.addEventListener(event, () => scale(1));
    }
    button.addEventListener('click', event => {
      if (!event.detail && !reduced.matches) feedback = animate(1, [1, .94, 1], { duration: .19, onUpdate: updateScale });
    });
    reduced.addEventListener('change', () => {
      feedback?.stop();
      currentScale = 1;
      button.style.removeProperty('scale');
    });
  }
}
