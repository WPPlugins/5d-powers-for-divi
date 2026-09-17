(() => {
  'use strict';

  const __ = window.wp?.i18n?.__ || ((text) => text);

  const page = new URLSearchParams(window.location.search).get('page') || '';
  if (!page.startsWith('divi-powers')) {
    return;
  }

  let relocationQueued = false;
  let observer = null;

  const isHero = (element) => {
    if (!(element instanceof HTMLElement)) {
      return false;
    }

    return element.matches(
      [
        '.divi-powers-hero',
        'header[class*="__hero"]',
        'div[class*="__hero"]',
        'section[class*="__hero"]',
      ].join(',')
    );
  };

  const isGlobalNotice = (element) => {
    if (!(element instanceof HTMLElement)) {
      return false;
    }

    return element.matches('.notice, .updated, .error, .update-nag');
  };

  const shouldRelocate = (notice, hero, wrap) => {
    if (!isGlobalNotice(notice)) {
      return false;
    }

    if (notice.closest('.divi-powers-admin-notices')) {
      return false;
    }

    /*
     * Anything WordPress or another plugin placed inside the visual
     * hero must always be moved. Outside the hero, keep intentional
     * Divi Powers inline confirmations where the page rendered them.
     */
    if (hero && hero.contains(notice)) {
      return true;
    }

    return notice.parentElement === wrap && !notice.classList.contains('inline');
  };

  const getNoticeZone = (wrap) => {
    let zone = Array.from(wrap.children).find(
      (child) => child.classList && child.classList.contains('divi-powers-admin-notices')
    );

    if (!zone) {
      zone = document.createElement('div');
      zone.className = 'divi-powers-admin-notices';
      zone.setAttribute('role', 'region');
      zone.setAttribute('aria-label', __('WordPress administration notices', '5d-powers-for-divi'));
      wrap.insertBefore(zone, wrap.firstChild);
    }

    return zone;
  };

  const relocateInWrap = (wrap) => {
    if (!(wrap instanceof HTMLElement)) {
      return;
    }

    const hero = Array.from(wrap.children).find(isHero);
    if (!hero) {
      return;
    }

    const zone = getNoticeZone(wrap);
    const candidates = new Set();

    hero
      .querySelectorAll('.notice, .updated, .error, .update-nag')
      .forEach((notice) => candidates.add(notice));

    Array.from(wrap.children)
      .filter(isGlobalNotice)
      .forEach((notice) => candidates.add(notice));

    candidates.forEach((notice) => {
      if (shouldRelocate(notice, hero, wrap)) {
        zone.appendChild(notice);
      }
    });

    zone.hidden = zone.children.length === 0;
  };

  const relocate = () => {
    relocationQueued = false;

    document.querySelectorAll('.wrap').forEach(relocateInWrap);
  };

  const queueRelocation = () => {
    if (relocationQueued) {
      return;
    }

    relocationQueued = true;
    window.requestAnimationFrame(relocate);
  };

  const start = () => {
    relocate();

    /*
     * WordPress common.js and third-party plugins can move or inject
     * notices after DOM ready, so keep watching the admin content.
     */
    observer = new MutationObserver(queueRelocation);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    window.setTimeout(queueRelocation, 100);
    window.setTimeout(queueRelocation, 500);
    window.setTimeout(queueRelocation, 1500);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  window.addEventListener('load', queueRelocation, { once: true });
})();
