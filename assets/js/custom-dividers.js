(function () {
  'use strict';

  const shapes = window.diviPowersDividerShapes;
  if (!Array.isArray(shapes) || !shapes.length || window.diviPowersDividerRuntimeStarted) return;

  window.diviPowersDividerRuntimeStarted = true;
  const supported = new Set(shapes);
  const selector = '[data-dp-dividers], [class*="-ontop"], [class*="-onbottom"]';
  const owned = new WeakMap();

  function legacyConfig(owner, edge) {
    if (!document.body.classList.contains('dp-hacks-css-custom-dividers')
        || document.body.classList.contains('divi-hacks-custom-dividers')) return null;
    const suffix = '-on' + edge;
    const token = Array.from(owner.classList).find((name) =>
      name.endsWith(suffix) && supported.has(name.slice(0, -suffix.length)));
    if (!token) return null;

    const both = owner.classList.contains(edge + '-flip-xy');
    const x = both || owner.classList.contains(edge + '-flip-x');
    const y = both || owner.classList.contains(edge + '-flip-y');
    return { shape: token.slice(0, -suffix.length), flip: x && y ? 'xy' : x ? 'x' : y ? 'y' : '', legacy: true };
  }

  function nativeConfig(owner) {
    try {
      return JSON.parse(owner.getAttribute('data-dp-dividers')) || {};
    } catch {
      return {};
    }
  }

  function cssLength(value, allowNegative = false) {
    const input = String(value ?? '').trim();
    const parts = input.match(/^(-?(?:\d+\.?\d*|\.\d+))(px|%|em|rem|vw|vh|dvh)?$/i);
    if (!parts || (!allowNegative && Number(parts[1]) < 0)) return '';
    return parts[1] + (parts[2] || 'px');
  }

  function paint(owner, edge, config, old) {
    if (!config) {
      old?.remove();
      return null;
    }

    const divider = old || document.createElement('span');
    const classes = ['dp-custom-divider', 'dp-divider--' + edge, 'dp-divider--shape-' + config.shape];
    if (config.legacy) classes.push('dp-divider--legacy');
    if (/zigzag|castle|points|bumps/.test(config.shape)) classes.push('dp-divider--short');
    if (config.shape.includes('corners')) classes.push('dp-divider--medium');
    if (['x', 'xy'].includes(config.flip)) classes.push('dp-divider--flip-x');
    if (['y', 'xy'].includes(config.flip)) classes.push('dp-divider--flip-y');
    divider.className = classes.join(' ');
    divider.setAttribute('aria-hidden', 'true');

    const color = String(config.color ?? '');
    const styles = {
      width: cssLength(config.width),
      height: cssLength(config.height),
      offset: cssLength(config.offset, true),
      color: CSS.supports('color', color) ? color : '',
    };
    Object.entries(styles).forEach(([name, value]) => {
      if (value) divider.style.setProperty('--dp-divider-' + name, value);
      else divider.style.removeProperty('--dp-divider-' + name);
    });

    if (divider.parentNode !== owner) {
      if (edge === 'top') owner.prepend(divider);
      else owner.append(divider);
    }

    return divider;
  }

  function refresh(owner) {
    if (!owner.isConnected || !owner.matches('div, section, article, aside, header, footer, main, nav, figure, li, a')) return;
    const old = owned.get(owner);
    const config = nativeConfig(owner);
    const next = {};
    let hasDivider = false;
    for (const edge of ['top', 'bottom']) {
      const native = config[edge];
      next[edge] = paint(owner, edge, supported.has(native?.shape) ? native : legacyConfig(owner, edge), old?.[edge]);
      hasDivider ||= !!next[edge];
    }

    if (hasDivider) {
      if (!owner.classList.contains('dp-divider-anchor') && getComputedStyle(owner).position === 'static') {
        owner.classList.add('dp-divider-anchor');
      }
      owned.set(owner, next);
    } else if (old) {
      owner.classList.remove('dp-divider-anchor');
      owned.delete(owner);
    }
  }

  function initialize() {
    function scan(root) {
      if (root.nodeType !== 1) return;
      if (root.matches(selector)) refresh(root);
      root.querySelectorAll(selector).forEach(refresh);
    }

    scan(document.body);
    const observer = new MutationObserver((records) => {
      const dirty = new Set();
      for (const { type, target, addedNodes, removedNodes } of records) {
        if (type === 'attributes') {
          if (target === document.body) scan(target);
          else if (target.matches(selector) || owned.has(target)) dirty.add(target);
          continue;
        }
        addedNodes.forEach(scan);
        if (removedNodes.length && owned.has(target)) dirty.add(target);
      }
      dirty.forEach(refresh);
    });
    observer.observe(document.body, {
      attributes: true, attributeFilter: ['class', 'data-dp-dividers'], childList: true, subtree: true,
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
}());
