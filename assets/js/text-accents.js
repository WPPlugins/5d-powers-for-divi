(function () {
  'use strict';

  const scope = '[data-dp-text-accents]';
  const gradientTarget = 'span.dp-gradient';
  const css = window.CSS;
  const paths = {
    brush: '<path fill="currentColor" stroke="none" d="M1 6L8 4 29 2 63 1 98 3 94 5 99 6 88 8 68 7 42 9 12 11 3 10 7 8Z"/>',
    swoosh: '<path fill="currentColor" stroke="none" d="M1 10Q24 -1 63 6Q83 11 99 2Q88 13 64 8Q32 2 1 10Z"/>',
    double: '<path d="M2 3Q45 1 98 3M12 9Q49 6 90 9"/>',
    wave: '<path d="M2 6Q8 1 14 6T26 6 38 6 50 6 62 6 74 6 86 6 98 6"/>',
    zigzag: '<path stroke-linejoin="round" d="M2 9L10 3 18 9 26 3 34 9 42 3 50 9 58 3 66 9 74 3 82 9 90 3 98 9"/>',
    dashed: '<path stroke-width="4" d="M3 7L18 5M29 7L45 4M56 7L70 5M81 6L97 4"/>',
    block: '<rect x="0" y="0" width="100" height="12" fill="currentColor" stroke="none"/>',
    marker: '<path fill="currentColor" stroke="none" d="M1 3L7 2 15 3 40 1 81 2 98 1 96 4 100 5 97 9 75 9 50 11 20 10 2 11 4 8 0 7Z"/>',
    clean: '<rect x="1" y="1" width="98" height="10" fill="currentColor" stroke="none"/>',
    'dry-brush': '<path fill="currentColor" stroke="none" d="M0 4L14 1L53 2L97 1L92 3L100 4L91 5L99 6L92 7L98 8L79 10L24 11L2 10L9 8L1 7L13 5Z M17 4L77 3L71 4L27 5Z M29 8L88 7L62 9L41 9Z" fill-rule="evenodd"/>',
    'double-pass': '<path fill="currentColor" stroke="none" d="M0 2Q34 0 98 2L95 5Q55 4 2 6Z M3 7Q58 4 100 6L97 9Q50 10 0 11Z"/>',
    circle: '<path d="M77 3C61 -1 20 1 7 5C-6 9 14 15 46 15C74 16 98 13 98 8C98 4 85 2 65 2"/>',
  };
  const defaults = {
    accentUnderlineStyle: 'brush', accentUnderlineColor: '#a500ff',
    accentUnderlineSize: '4', accentUnderlineOffset: '0',
    accentMarkerStyle: 'brush', accentMarkerColor: '#ffd54a',
    accentMarkerOpacity: '55', accentMarkerHeight: '65', accentMarkerOffset: '10',
    accentOutlineColor: '#a500ff', accentOutlineWidth: '1',
    accentCircleColor: '#ff4c70', accentCircleWidth: '2', accentCirclePadding: '4',
  };

  function layerList(value) {
    let depth = 0, quote = '', start = 0, escaped = false;
    const layers = [];
    for (let i = 0; i < value.length; i += 1) {
      const char = value[i];
      if (escaped) { escaped = false; continue; }
      if (char === '\\') { escaped = true; continue; }
      if (quote) { if (char === quote) quote = ''; continue; }
      if (char === '"' || char === "'") { quote = char; continue; }
      if (char === '(') depth += 1;
      if (char === ')') depth -= 1;
      if (char === ',' && depth === 0) {
        layers.push(value.slice(start, i).trim());
        start = i + 1;
      }
    }
    layers.push(value.slice(start).trim());
    return layers;
  }

  function draw(style, color, width, opacity = 1) {
    const viewBox = style === 'circle' ? '-2 -2 104 20' : '0 0 100 12';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="none" color="${color}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}">${paths[style]}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  const configured = new WeakMap();

  const breakpoints = window.diviPowersTextAccentBreakpoints || { tablet: 980, phone: 767 };
  const atBreakpoint = (device) => window.matchMedia?.(`(max-width: ${breakpoints[device]}px)`)?.matches;

  function configure(module, raw, settings) {
    const value = { ...defaults, ...settings };
    const number = (key, min, max, fallback = Number(defaults[key])) => {
      const input = parseFloat(value[key]);
      return Math.max(min, Math.min(max, Number.isFinite(input) ? input : fallback));
    };
    const color = (key) => {
      let input = String(value[key] ?? '').trim();
      const variable = /^var\((--[\w-]+)\)$/.exec(input);
      if (variable) input = window.getComputedStyle(module).getPropertyValue(variable[1]).trim();
      // Only plain CSS color tokens are allowed in the SVG attribute.
      return /^[#a-z0-9.,()+% /-]+$/i.test(input) && css?.supports('color', input) ? input : defaults[key];
    };
    const transform = (effect) => ({
      rotate: number(`accent${effect}Rotate`, -25, 25, 0),
      scale: effect === 'Circle'
        ? number('accentCircleScale', 65, 200, 150) / 100
        : number(`accent${effect}Scale`, 65, 145, 100) / 100,
    });

    const underline = ['brush', 'swoosh', 'double', 'wave', 'zigzag', 'dashed', 'block'].includes(value.accentUnderlineStyle)
      ? value.accentUnderlineStyle : 'brush';
    const markerOpacity = number('accentMarkerOpacity', 0, 100) / 100;
    const markerColor = color('accentMarkerColor');
    const markerStyle = ['dry-brush', 'double-pass'].includes(value.accentMarkerStyle) ? value.accentMarkerStyle : 'marker';
    const cleanMarker = `color-mix(in srgb, ${markerColor} ${markerOpacity * 100}%, transparent)`;
    const underlineTransform = transform('Underline');
    const markerTransform = transform('Marker');
    const circleTransform = transform('Circle');
    const vars = {
      '--dp-underline': draw(underline, color('accentUnderlineColor'), 1.7),
      '--dp-underline-size': `${number('accentUnderlineSize', 1, 120)}px`,
      '--dp-underline-offset': `${number('accentUnderlineOffset', -16, 16)}px`,
      '--dp-marker': value.accentMarkerStyle === 'clean'
        ? `linear-gradient(${cleanMarker}, ${cleanMarker})`
        : draw(markerStyle, markerColor, 1, markerOpacity),
      '--dp-marker-height': `${number('accentMarkerHeight', 5, 100)}%`,
      '--dp-marker-offset': `${number('accentMarkerOffset', 0, 100)}%`,
      '--dp-outline-color': color('accentOutlineColor'),
      '--dp-outline-width': `${number('accentOutlineWidth', 0.25, 8)}px`,
      '--dp-circle': draw('circle', color('accentCircleColor'), number('accentCircleWidth', 0.5, 5)),
      '--dp-underline-z': value.accentUnderlinePlacement === 'behind' ? '-1' : '1',
      '--dp-marker-z': value.accentMarkerPlacement === 'front' ? '1' : '-1',
      '--dp-circle-z': value.accentCirclePlacement === 'behind' ? '-1' : '1',
      '--dp-underline-rotation': `${underlineTransform.rotate}deg`,
      '--dp-marker-rotation': `${markerTransform.rotate}deg`,
      '--dp-circle-rotation': `${circleTransform.rotate}deg`,
      '--dp-underline-scale': underlineTransform.scale,
      '--dp-marker-scale': markerTransform.scale,
      '--dp-circle-scale': circleTransform.scale,
      '--dp-circle-padding': `${number('accentCirclePadding', 0, 16)}px`,
    };
    Object.entries(vars).forEach(([key, style]) => module.style.setProperty(key, style));
    if (value.accentOutlineTransparent === 'on') module.setAttribute('data-dp-outline-transparent', '1');
    else module.removeAttribute('data-dp-outline-transparent');
    configured.set(module, raw);
    return value;
  }

  function refresh(module) {
    const raw = module.getAttribute('data-dp-text-accents');
    if (!raw) return;
    let value;
    try {
      const settings = JSON.parse(raw);
      value = (atBreakpoint('phone') && settings.phone)
        || (atBreakpoint('tablet') && settings.tablet) || settings;
      // An inherited palette can change without changing the saved module settings.
      let key = JSON.stringify(value);
      if (key.includes('var(--')) {
        const palette = window.getComputedStyle(module);
        for (const [, name] of key.matchAll(/var\((--[\w-]+)\)/g)) {
          key += '|' + palette.getPropertyValue(name).trim();
        }
      }
      if (configured.get(module) !== key) configure(module, key, value);
    } catch {
      return;
    }

    // Divi resolves presets, variables and viewport rules before we read the background.
    module.removeAttribute('data-dp-gradient-active');
    if (!css || !css.supports('background-clip', 'text') && !css.supports('-webkit-background-clip', 'text')
        || !Array.from(module.querySelectorAll(gradientTarget)).some((span) => span.closest(scope) === module)) {
      module.style.removeProperty('--dp-text-gradient');
      return;
    }

    const hasDedicatedGradient = Object.hasOwn(value, 'accentTextGradient');
    const computed = window.getComputedStyle(module);
    const stored = hasDedicatedGradient ? value.accentTextGradient : computed.backgroundImage;
    const variable = hasDedicatedGradient && /^var\((--gvid-[\w-]+)\)$/i.exec(stored);
    const source = variable ? computed.getPropertyValue(variable[1]).trim() : stored;
    const gradient = layerList(source).find((layer) =>
      /^(?:repeating-)?(?:linear|radial|conic)-gradient\(/i.test(layer)
    );
    if (!gradient || !css.supports('background-image', gradient)) {
      module.style.removeProperty('--dp-text-gradient');
      return;
    }

    module.style.setProperty('--dp-text-gradient', gradient);
    module.setAttribute('data-dp-gradient-active', hasDedicatedGradient || value.accentKeepBackground === 'on' ? 'keep' : 'move');
  }

  let wrappedStyle;
  const watchedModules = new Set();
  let wrapObserver;

  function refreshWrappedAccents(modules) {
    accentRules.clear();
    const current = new Set();
    modules.forEach((module) => {
      const accents = Array.from(module.querySelectorAll('span:is(.dp-marker,.dp-underline,.dp-circle)'))
        .filter((span) => span.closest(scope) === module);
      if (!accents.length) return;
      current.add(module);
      if (!watchedModules.has(module)) wrapObserver?.observe(module);
      accents.forEach(measureAccent);
    });
    watchedModules.forEach((module) => { if (!current.has(module)) wrapObserver?.unobserve(module); });
    watchedModules.clear();
    current.forEach((module) => watchedModules.add(module));
    writeAccentRules();
  }

  // A typewriter changes line widths even when its module keeps the same height.
  const accentRules = new Map();
  const dirtyWriters = new Set();
  let writerFrame = 0;
  function queueWriterAccent(span) {
    if (!span.matches('span:is(.dp-marker,.dp-underline,.dp-circle)') || !span.closest(scope)) return;
    dirtyWriters.add(span);
    if (writerFrame) return;
    writerFrame = requestAnimationFrame(() => {
      writerFrame = 0;
      dirtyWriters.forEach(measureAccent);
      dirtyWriters.clear();
      writeAccentRules();
    });
  }

  function measureAccent(span) {
    accentRules.delete(span);
    if (!span.isConnected || !document.body.contains(span)) return;
    const output = span.querySelector(':scope > .dp-typewriter-output');
    const rects = Array.from(span.getClientRects()).filter((rect) => rect.width && rect.height);
    if (!rects.length) return;
    // Fit only the decoration. Never add inline styles to editable text.
    if (span.matches?.('.dp-circle')) {
      const box = rects[0];
      const zoom = Number(span.currentCSSZoom) || 1;
      const center = box.left + box.width / 2;
      const viewport = document.documentElement.clientWidth;
      if (center <= 0 || center >= viewport) return;
      const room = 2 * Math.min(center, viewport - center) / zoom;
      // Limit the first paint to the phrase. WebKit can retain overflow from
      // an initially oversized decoration even after its width is corrected.
      const path = [];
      for (let node = span; node && node !== document.body; node = node.parentElement) {
        if (!node.parentElement) return;
        path.unshift(':nth-child(' + (Array.prototype.indexOf.call(node.parentElement.children, node) + 1) + ')');
      }
      accentRules.set(span, `body>${path.join('>')}.dp-circle::after{--dp-circle-room:${Math.max(box.width / zoom, room - 1)}px}`);
      return;
    }
    // Keep Phrase Together uses one inline-block even when its text wraps.
    // Measure glyphs inside that box, retaining the normal single-line art.
    const together = span.classList.contains('dp-keep-together');
    let fragments = rects;
    if (output || together) {
      const range = document.createRange();
      range.selectNodeContents(output || span);
      fragments = Array.from(range.getClientRects()).filter((r) => r.width && r.height);
      if (together && fragments.length > 1) {
        // A nested inline element can contribute both its box and its text.
        // Combine overlapping runs on the same line, including RTL runs.
        const rows = [];
        for (const r of fragments.sort((a, b) => a.top - b.top || a.left - b.left)) {
          const row = rows[rows.length - 1];
          if (row && row.top + row.height - r.top >= Math.min(row.height, r.height) / 2) {
            const right = Math.max(row.left + row.width, r.left + r.width);
            row.left = Math.min(row.left, r.left);
            row.width = right - row.left;
            row.height = Math.max(row.height, r.top + r.height - row.top);
          } else {
            rows.push({ left: r.left, top: r.top, width: r.width, height: r.height });
          }
        }
        fragments = rows;
      }
    }
    if (!output && new Set(fragments.map((rect) => rect.top)).size < 2) return;
    const rules = [];
    const style = window.getComputedStyle(span);
    const origin = style.direction === 'rtl' ? rects[rects.length - 1] : rects[0];
    const zoom = Number(span.currentCSSZoom) || 1;
    const path = [];
    for (let node = span; node !== document.body; node = node.parentElement) {
      path.unshift(':nth-child(' + (Array.prototype.indexOf.call(node.parentElement.children, node) + 1) + ')');
    }
    const number = (key) => parseFloat(style.getPropertyValue('--dp-' + key)) || 0;
    for (const [effect, pseudo] of [['marker', 'before'], ['underline', 'after']]) {
      if (!span.classList.contains('dp-' + effect)) continue;
      if (!fragments.length) {
        rules.push(`body>${path.join('>')}:is(.dp-underline,.dp-marker).dp-${effect}::${pseudo}{background:none}`);
        continue;
      }
      const scale = number(effect + '-scale') || 1;
      const layers = fragments.map((rect) => {
        const width = rect.width / zoom * scale;
        const lineHeight = rect.height / zoom;
        const height = effect === 'marker' ? lineHeight * number('marker-height') / 100 * scale : number('underline-size') * scale;
        const left = (rect.left - origin.left) / zoom - span.clientLeft + (rect.width / zoom - width) / 2;
        const offset = effect === 'marker' ? lineHeight * (0.5 + number('marker-offset') / 100) : lineHeight - number('underline-offset');
        const top = (rect.top - rects[0].top) / zoom - span.clientTop + offset - height / 2;
        return { left, top, width, height };
      });
      // Bound the pseudo-element to the painted strokes to avoid mobile overflow.
      const x = Math.min(...layers.map((r) => r.left));
      const y = Math.min(...layers.map((r) => r.top));
      const width = Math.max(...layers.map((r) => r.left + r.width)) - x;
      const height = Math.max(...layers.map((r) => r.top + r.height)) - y;
      const background = layers.map((r) =>
        `var(--dp-${effect}) ${r.left - x}px ${r.top - y}px/${r.width}px ${r.height}px no-repeat`).join(',');
      const rotate = layers.length === 1 ? `var(--dp-${effect}-rotation,0deg)` : 'none';
      rules.push(`body>${path.join('>')}:is(.dp-underline,.dp-marker).dp-${effect}::${pseudo}{inset:${y}px auto auto ${x}px;width:${width}px;height:${height}px;translate:none;rotate:${rotate};background:${background}}`);
    }
    accentRules.set(span, rules.join(''));
  }

  function writeAccentRules() {
    if (!wrappedStyle && accentRules.size) {
      wrappedStyle = document.createElement('style');
      document.head.append(wrappedStyle);
    }
    const next = Array.from(accentRules.values()).join('');
    if (wrappedStyle && wrappedStyle.textContent !== next) wrappedStyle.textContent = next;
  }

  const animationAttr = 'data-dp-phrase-animation';
  const animationSelector = 'span[' + animationAttr + ']';
  const motionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reveal = [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 -25% 0 -25%)' }];
  const phraseAnimations = {
    fade: [{ opacity: 0, transform: 'translateY(.35em)' }, { opacity: 1, transform: 'none' }],
    wipe: reveal,
    draw: reveal,
    bounce: [{ transform: 'none' }, { transform: 'translateY(-.32em)' }, { transform: 'none' },
      { transform: 'translateY(-.12em)' }, { transform: 'none' }],
    tada: [{ transform: 'none' }, { transform: 'scale(.94)' }, { transform: 'scale(1.08) rotate(-4deg)' },
      { transform: 'scale(1.08) rotate(4deg)' }, { transform: 'scale(1.04) rotate(-2deg)' }, { transform: 'none' }],
  };
  const activeAnimations = new WeakMap();
  const entered = new WeakSet();
  let animationObserver;

  const writerAttr = 'data-dp-typewriter';
  const writerSelector = 'span[' + writerAttr + ']';
  const writers = new Map();

  function writerSettings(phrase) {
    let value;
    try { value = JSON.parse(phrase?.getAttribute(writerAttr)); } catch { return null; }
    if (!value || !Array.isArray(value.phrases)) return null;
    const number = (raw, fallback, min, max) => Number.isFinite(raw)
      ? Math.min(max, Math.max(min, Math.round(raw))) : fallback;
    return {
      phrases: value.phrases.filter((text) => typeof text === 'string' && text.trim()).map((text) => text.trim()),
      speed: number(value.speed, 70, 20, 200),
      pause: number(value.pause, 1400, 200, 5000),
      loop: value.loop === true,
      shuffle: value.shuffle === true,
    };
  }

  function shufflePhrases(list, previous) {
    for (let end = list.length - 1; end > 0; end--) {
      const swap = Math.floor(Math.random() * (end + 1));
      [list[end], list[swap]] = [list[swap], list[end]];
    }
    if (list.length > 1 && list[0] === previous) {
      const swap = 1 + Math.floor(Math.random() * (list.length - 1));
      [list[0], list[swap]] = [list[swap], list[0]];
    }
  }

  // Animate a visual copy so assistive technology reads one stable phrase.
  // Returning the original nodes also preserves inline formatting and links.
  function playTypewriter(phrase, settings) {
    if (!settings || motionPreference?.matches || !phrase.textContent.trim() ||
        phrase.querySelector('a,button,input,select,textarea,[tabindex]')) return () => {};
    const words = [phrase.textContent, ...settings.phrases];
    const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter();
    const playlist = settings.shuffle ? Array.from(new Set(words)) : words;
    const characters = playlist.map((word) => segmenter
      ? Array.from(segmenter.segment(word), (entry) => entry.segment) : Array.from(word));
    if (settings.shuffle) shufflePhrases(characters);
    const original = document.createElement('span');
    original.className = 'dp-typewriter-original';
    original.append(...Array.from(phrase.childNodes));
    const visual = document.createElement('span');
    visual.className = 'dp-typewriter-output';
    visual.setAttribute('aria-hidden', 'true');
    const output = document.createTextNode('');
    visual.append(output);
    phrase.append(original, visual);
    let index = 0;
    let length = 0;
    let erasing = false;
    let timer;
    let paused = false;
    const control = settings.loop && phrase.id && Array.from(document.querySelectorAll('button[data-dp-pause-typewriter]'))
      .find((button) => button.dataset.dpPauseTypewriter === phrase.id);
    const pauseLabel = control && control.textContent;
    function togglePause() {
      paused = !paused;
      clearTimeout(timer);
      if (paused) {
        output.data = characters[index].join('');
        queueWriterAccent(phrase);
        length = characters[index].length;
        erasing = true;
      } else {
        timer = setTimeout(tick, settings.pause);
      }
      control.textContent = paused ? control.dataset.resumeLabel || 'Resume animation' : pauseLabel;
    }
    if (control) {
      control.hidden = false;
      control.addEventListener('click', togglePause);
    }
    function stop() {
      clearTimeout(timer);
      if (control) {
        control.removeEventListener('click', togglePause);
        control.textContent = pauseLabel;
        control.hidden = true;
      }
      if (original.parentNode === phrase) original.replaceWith(...Array.from(original.childNodes));
      visual.remove();
      queueWriterAccent(phrase);
    }
    function tick() {
      if (!phrase.isConnected || motionPreference?.matches) return stop();
      const letters = characters[index];
      length += erasing ? -1 : 1;
      output.data = letters.slice(0, length).join('');
      queueWriterAccent(phrase);
      let delay = erasing ? Math.max(16, settings.speed / 2) : settings.speed;
      if (!erasing && length === letters.length) {
        if (index === characters.length - 1 && !settings.loop) {
          visual.classList.add('dp-typewriter-complete');
          return;
        }
        erasing = true;
        delay = settings.pause;
      } else if (erasing && length === 0) {
        erasing = false;
        index++;
        if (index === characters.length) {
          if (settings.shuffle) shufflePhrases(characters, letters);
          index = 0;
        }
      }
      timer = setTimeout(tick, delay);
    }
    tick();
    return stop;
  }

  let writerObserver;
  function replayWriter(phrase) {
    const state = writers.get(phrase);
    if (!state) return;
    state.stop?.();
    state.stop = playTypewriter(phrase, writerSettings(phrase));
  }

  function refreshWriters() {
    if (window.diviPowersTextAccents === true) return;
    writers.forEach((state, phrase) => {
      if (phrase.isConnected && state.value === phrase.getAttribute(writerAttr)) return;
      state.stop?.();
      writerObserver?.unobserve(phrase);
      writers.delete(phrase);
    });
    document.querySelectorAll(writerSelector).forEach((phrase) => {
      if (writers.has(phrase) || phrase.isContentEditable || !writerSettings(phrase)) return;
      writers.set(phrase, { value: phrase.getAttribute(writerAttr) });
      if (writerObserver) writerObserver.observe(phrase);
      else replayWriter(phrase);
    });
  }

  function startTypewriters() {
    if (window.diviPowersTextAccents === true) return;
    if (window.IntersectionObserver) {
      writerObserver = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) {
          writerObserver.unobserve(target);
          replayWriter(target);
        }
      }));
    }
    document.addEventListener('click', (event) => {
      const replay = event.target.closest?.('button[data-dp-replay-typewriter]');
      const target = replay && document.getElementById(replay.dataset.dpReplayTypewriter);
      if (target) {
        writerObserver?.unobserve(target);
        replayWriter(target);
      }
    });
    motionPreference?.addEventListener?.('change', () => {
      writers.forEach((state, phrase) => {
        state.stop?.();
        if (!motionPreference.matches) {
          if (writerObserver) writerObserver.observe(phrase);
          else replayWriter(phrase);
        }
      });
    });
  }

  function animationSettings(phrase) {
    try {
      return JSON.parse(phrase?.getAttribute(animationAttr) || '{}') || {};
    } catch {
      return {};
    }
  }

  function playPhrase(phrase) {
    const { preset, duration, delay } = animationSettings(phrase);
    if (!phrase?.animate || motionPreference?.matches || !Object.hasOwn(phraseAnimations, preset)) return;
    activeAnimations.get(phrase)?.forEach((animation) => animation.cancel());
    const timing = { duration: Math.max(100, Math.min(5000, Number(duration) || 650)),
      delay: Math.max(0, Math.min(5000, Number(delay) || 0)), easing: 'ease-out', fill: 'backwards' };
    const animations = [];
    if (preset === 'draw') {
      const selector = '.dp-underline,.dp-marker,.dp-circle';
      const accents = [phrase.closest(selector), ...phrase.querySelectorAll(selector)].filter(Boolean);
      accents.forEach((accent) => {
        const before = accent.matches('.dp-marker,.dp-circle.dp-underline');
        const after = accent.matches('.dp-circle,.dp-underline');
        [before && '::before', after && '::after'].filter(Boolean).forEach((pseudoElement) => {
          if (getComputedStyle(accent, pseudoElement).content === 'none') return;
          animations.push(accent.animate(reveal, { ...timing, pseudoElement }));
        });
      });
    } else {
      animations.push(phrase.animate(phraseAnimations[preset], timing));
    }
    activeAnimations.set(phrase, animations);
  }

  function observePhraseAnimations() {
    if (!animationObserver) return;
    document.querySelectorAll(animationSelector).forEach((phrase) => {
      const { trigger } = animationSettings(phrase);
      const linked = phrase.closest('a[href],button,[tabindex]') || phrase.querySelector('a[href],button,[tabindex]');
      if (!entered.has(phrase) && (trigger !== 'interaction' || !linked)) animationObserver.observe(phrase);
      else animationObserver.unobserve(phrase);
    });
  }

  function startPhraseAnimations() {
    if (window.diviPowersTextAccents === true) return;
    if (window.IntersectionObserver) {
      animationObserver = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        entered.add(target);
        animationObserver.unobserve(target);
        playPhrase(target);
      }));
    }
    ['pointerover', 'focusin'].forEach((type) => document.addEventListener(type, (event) => {
      const target = event.target;
      const control = target.closest?.('a[href],button,[tabindex]');
      const direct = target.closest?.(animationSelector);
      // Plain words can be hovered without creating extra keyboard tab stops.
      // A focusable control also activates any animated phrases inside it.
      const root = control || direct;
      if (!root || (event.relatedTarget instanceof Node && root.contains(event.relatedTarget))) return;
      const phrases = new Set([direct, root.closest(animationSelector), ...root.querySelectorAll(animationSelector)].filter(Boolean));
      phrases.forEach((phrase) => {
        if (animationSettings(phrase).trigger === 'interaction') playPhrase(phrase);
      });
    }));
  }

  let pending = 0;
  function schedule() {
    if (pending) return;
    pending = window.requestAnimationFrame(() => {
      pending = 0;
      const modules = document.querySelectorAll(scope);
      modules.forEach(refresh);
      refreshPhraseCss();
      refreshWrappedAccents(modules);
      observePhraseAnimations();
      refreshWriters();
    });
  }

  const phraseSelector = 'span[data-dp-phrase]';
  const phraseDevices = [['desktop', 'Desktop'], ['tablet', 'Tablet'], ['phone', 'Phone']];
  const customCssAttribute = (device) => 'data-dp-css-' + device;
  let phraseStyle;
  let appliedCss = JSON.stringify(phraseDevices.map(() => []));

  function refreshPhraseCss() {
    const declarations = phraseDevices.map(([device]) => {
      const attribute = customCssAttribute(device);
      return Array.from(new Set(Array.from(document.querySelectorAll(phraseSelector + '[' + attribute + ']'),
        (span) => span.getAttribute(attribute))));
    });
    const nextCss = JSON.stringify(declarations);
    if (nextCss === appliedCss) return;
    if (!phraseStyle) {
      phraseStyle = document.createElement('style');
      document.head.append(phraseStyle);
    }
    const sheet = phraseStyle.sheet;
    if (!sheet) return;
    appliedCss = nextCss;
    while (sheet.cssRules.length) sheet.deleteRule(0);
    const parsed = document.createElement('span').style;
    phraseDevices.forEach(([device], index) => {
      if (!declarations[index].length) return;
      const target = device === 'desktop' ? sheet : sheet.cssRules[sheet.insertRule(
        `@media (max-width: ${breakpoints[device]}px) {}`, sheet.cssRules.length)];
      const attribute = customCssAttribute(device);
      declarations[index].forEach((value) => {
        parsed.cssText = value;
        if (!parsed.length) return;
        const selector = `${phraseSelector}[${attribute}="${css.escape(value)}"]`;
        const rule = target.cssRules[target.insertRule(selector + '{}', target.cssRules.length)];
        Array.from(parsed).forEach((property) =>
          rule.style.setProperty(property, parsed.getPropertyValue(property), 'important'));
      });
    });
  }

  const phraseCommand = 'dpStyleAccentPhrase';
  const phraseFields = [
    { key: 'font-size', group: 'Typography', label: 'Exact font size (px)', type: 'number', min: 1, max: 300 },
    { key: 'font-weight', group: 'Typography', label: 'Font weight', options: ['', 'normal', '300', '400', '500', '600', '700', '800', '900'] },
    { key: 'letter-spacing', group: 'Typography', label: 'Letter spacing (px)', type: 'number', min: -20, max: 60 },
    { key: 'color', group: 'Typography', label: 'Text color', type: 'color' },
    { key: '--dp-shadow-color', group: 'Text Shadow', label: 'Shadow color', type: 'color' },
    { key: '--dp-shadow-x', group: 'Text Shadow', label: 'Horizontal offset (px)', type: 'number', min: -100, max: 100 },
    { key: '--dp-shadow-y', group: 'Text Shadow', label: 'Vertical offset (px)', type: 'number', min: -100, max: 100 },
    { key: '--dp-shadow-blur', group: 'Text Shadow', label: 'Blur (px)', type: 'number', min: 0, max: 100 },
    { key: 'background-color', group: 'Background', label: 'Background color', type: 'color' },
    { key: 'padding-left', mirror: 'padding-right', group: 'Spacing', label: 'Horizontal padding (px)', type: 'number', min: 0, max: 120 },
    { key: 'padding-top', mirror: 'padding-bottom', group: 'Spacing', label: 'Vertical padding (px)', type: 'number', min: 0, max: 120 },
    { key: 'border-color', group: 'Border', label: 'Border color', type: 'color' },
    { key: 'border-width', group: 'Border', label: 'Border width (px)', type: 'number', min: 0, max: 40 },
    { key: 'border-radius', group: 'Border', label: 'Corner radius (px)', type: 'number', min: 0, max: 120 },
  ];

  function findPhrase(editor) {
    const range = editor.selection.getRng();
    const nearest = (node) => (node.nodeType === 1 ? node : node.parentElement)?.closest(phraseSelector);
    const start = nearest(range.startContainer);
    return start && start === nearest(range.endContainer) && editor.getBody().contains(start) ? start : null;
  }

  // Divi can miss formatting-only changes made by a custom TinyMCE command.
  // Commit the editor's serialized content to the currently edited Text module.
  const pendingAccentEdits = new WeakMap();
  function notifyAccentEdit(editor) {
    const body = editor.getBody();
    if (!body?.isConnected || editor.removed) return;
    clearAccentTypingRedo(editor);
    editor.setDirty(true);
    const module = inlineAccentModule(editor);
    // Writing to the store can remount TinyMCE. Keep the controls usable
    // while switching tiles. Closing the picker commits before Save.
    if (module) pendingAccentEdits.set(editor, module);
  }

  function commitAccentEdit(editor) {
    const module = pendingAccentEdits.get(editor);
    pendingAccentEdits.delete(editor);
    if (!module || editor.removed || !editor.getBody()?.isConnected) return;
    finishAccentHistory(editor, module);
  }

  function registerPhraseStyling(editor) {
    editor.addCommand(phraseCommand, (_ui, request) => {
      const { settings, selection, device, customCss, animation, typewriter } = request;
      if (!editor.getBody().contains(selection.commonAncestorContainer)) return;
      editor.selection.setRng(selection);
      const range = editor.selection.getRng();
      let phrase = findPhrase(editor);
      if (typewriter && (phrase || selection.cloneContents()).querySelector('a,button,input,select,textarea,[tabindex]')) return;
      if (!phrase) {
        if (editor.selection.isCollapsed() || (!typewriter && !animation?.preset && !Object.keys(settings).length && !customCss)) return;
        const block = (node) => editor.dom.getParent(
          node.nodeType === 1 ? node : node.parentElement,
          (element) => editor.dom.isBlock(element)
        );
        if (block(range.startContainer) !== block(range.endContainer)) return;
      }
      editor.undoManager.transact(() => {
        if (!phrase) {
          const id = window.crypto?.randomUUID?.() || 'phrase-' + Date.now() + '-' + Math.random().toString(36).slice(2);
          phrase = editor.getDoc().createElement('span');
          phrase.setAttribute('data-dp-phrase', id);
          phrase.append(range.extractContents());
          range.insertNode(phrase);
          const selectedPhrase = editor.getDoc().createRange();
          selectedPhrase.selectNodeContents(phrase);
          editor.selection.setRng(selectedPhrase);
        }
        if (!phrase) return;
        const id = phrase.getAttribute('data-dp-phrase');
        const fragments = Array.from(editor.getBody().querySelectorAll(phraseSelector)).filter(
          (span) => span.getAttribute('data-dp-phrase') === id
        );
        if (typewriter !== undefined) {
          editor.dom.setAttrib(phrase, writerAttr, typewriter ? JSON.stringify(typewriter) : null);
        } else fragments.forEach((span) => {
          if (animation) {
            editor.dom.setAttrib(span, animationAttr, animation.preset ? JSON.stringify(animation) : '');
            return;
          }
          editor.dom.setAttrib(span, customCssAttribute(device), customCss);
          const responsive = device !== 'desktop';
          const setStyle = (key, value) => {
            // The picker displays bold as 700. Keep the original token on
            // unrelated edits so a Divi refresh cannot change the history key.
            if (key === 'font-weight' && value === '700') {
              const property = responsive ? `--dp-${device}-font-weight` : key;
              if (span.style.getPropertyValue(property).trim() === 'bold') return;
            }
            if (responsive) span.style.setProperty(`--dp-${device}-${key}`, value);
            else if (key.startsWith('--')) span.style.setProperty(key, value);
            else editor.dom.setStyle(span, key, value);
          };
          const hadShadow = phraseFields.some(({ key }) => key.startsWith('--dp-shadow-')
            && span.style.getPropertyValue(responsive ? `--dp-${device}-${key}` : key));
          phraseFields.forEach(({ key, mirror }) => {
            setStyle(key, settings[key] || '');
            if (mirror) setStyle(mirror, settings[key] || '');
          });
          setStyle('border-style', 'border-width' in settings
            ? (parseFloat(settings['border-width']) > 0 ? 'solid' : 'none') : '');
          const hasShadow = Object.keys(settings).some((key) => key.startsWith('--dp-shadow-'));
          if (hasShadow || hadShadow) setStyle('text-shadow', hasShadow
            ? `${settings['--dp-shadow-x'] || '0px'} ${settings['--dp-shadow-y'] || '2px'} ${settings['--dp-shadow-blur'] || '4px'} ${settings['--dp-shadow-color'] || '#000000'}`
            : '');
          if (responsive) {
            const properties = phraseFields.flatMap(({ key, mirror }) =>
              key in settings ? [key, mirror].filter(Boolean) : []);
            if ('border-width' in settings) properties.push('border-style');
            if (hasShadow) properties.push('text-shadow');
            editor.dom.setAttrib(span, 'data-dp-' + device, properties.join(' '));
          }
          // TinyMCE serializes its cached style. Include CSS variables written
          // through CSSStyleDeclaration as well as the editor's own changes.
          if (span.style.length) span.setAttribute('data-mce-style', span.style.cssText);
          else span.removeAttribute('data-mce-style');
        });
        const nextSelection = editor.getDoc().createRange();
        nextSelection.selectNodeContents(phrase);
        request.selection = nextSelection;
        request.applied = true;
      });
      if (request.applied) notifyAccentEdit(editor);
    });
  }

  function builderPhraseDevice() {
    const breakpoint = window.vendor?.wp?.data?.select?.('divi/app-ui')?.getBreakpoint?.();
    if (breakpoint) {
      if (breakpoint === 'phone' || breakpoint === 'phoneWide') return 'phone';
      return breakpoint === 'tablet' || breakpoint === 'tabletWide' ? 'tablet' : 'desktop';
    }
    return atBreakpoint('phone') ? 'phone' : atBreakpoint('tablet') ? 'tablet' : 'desktop';
  }

  function buildPhrasePanel(translate, apply, back, done, getPhrase) {
    const domain = '5d-powers-for-divi';
    const panel = document.createElement('div');
    panel.className = 'dp-phrase-settings';
    panel.hidden = true;
    const deviceLabel = document.createElement('label');
    deviceLabel.textContent = translate('Breakpoint', domain);
    const device = document.createElement('select');
    phraseDevices.forEach(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = translate(label, domain);
      device.append(option);
    });
    device.className = 'dp-phrase-control';
    deviceLabel.append(device);
    panel.append(deviceLabel);
    let currentDevice = 'desktop';
    let lastBuilderDevice;
    const controls = new Map();
    let group;
    let groupName;
    phraseFields.forEach((field) => {
      if (field.group !== groupName) {
        groupName = field.group;
        group = document.createElement('details');
        group.open = groupName === 'Typography';
        const summary = document.createElement('summary');
        summary.textContent = translate(groupName, domain);
        group.append(summary);
        panel.append(group);
      }

      const label = document.createElement('label');
      label.textContent = translate(field.label, domain);
      const input = document.createElement(field.options ? 'select' : 'input');
      let clear;
      if (field.options) {
        field.options.forEach((value) => input.add(new Option(value || translate('Inherit', domain), value)));
      } else {
        input.type = field.type;
        input.autocomplete = 'off';
        if (field.type === 'color') {
          clear = document.createElement('button');
          clear.type = 'button';
          clear.textContent = translate('Clear', domain);
          clear.addEventListener('click', () => {
            input.dataset.value = '';
            input.value = '#000000';
            clear.disabled = true;
          });
          input.addEventListener('input', () => {
            input.dataset.value = input.value;
            clear.disabled = false;
          });
        }
      }
      input.classList.add('dp-phrase-control');
      label.append(input);
      const row = document.createElement('div');
      row.append(label);
      const syncSlider = field.type === 'number'
        ? slider(input, field.min - 1, field.max, 1, field.min - 1, 'px', translate('Inherit', domain))
        : null;
      if (clear) row.append(clear);
      group.append(row);
      controls.set(field.key, { input, field, clear, syncSlider });
    });

    const customLabel = document.createElement('label');
    customLabel.className = 'dp-phrase-custom-css';
    customLabel.textContent = translate('Custom CSS', domain);
    const customCss = document.createElement('textarea');
    customCss.className = 'dp-phrase-control';
    customCss.rows = 3;
    customCss.placeholder = 'text-shadow: 1px 2px 4px #0005;';
    customCss.spellcheck = false;
    customLabel.append(customCss);
    const customGroup = document.createElement('details');
    const customSummary = document.createElement('summary');
    customSummary.textContent = translate('Custom CSS', domain);
    customGroup.append(customSummary, customLabel);
    panel.append(customGroup);

    function storedColor(value) {
      if (/^#[0-9a-f]{6}$/i.test(value)) return value;
      const channels = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(value);
      return channels ? '#' + channels.slice(1).map((x) => Number(x).toString(16).padStart(2, '0')).join('') : '';
    }

    const load = (phrase) => {
      customCss.value = phrase?.getAttribute(customCssAttribute(currentDevice)) || '';
      controls.forEach(({ input, field, clear, syncSlider }, key) => {
        const property = currentDevice === 'desktop' ? key : `--dp-${currentDevice}-${key}`;
        const stored = phrase?.style.getPropertyValue(property).trim() || '';
        const value = key === 'font-weight' && stored === 'bold' ? '700' : stored;
        if (input.type === 'color') {
          input.dataset.value = storedColor(value);
          input.value = input.dataset.value || '#000000';
          clear.disabled = !input.dataset.value;
        } else {
          input.value = syncSlider ? (value ? parseFloat(value) : input.min) : value;
          syncSlider?.();
        }
      });
    };

    let pending;
    let lastValue;
    const update = () => {
      window.clearTimeout(pending);
      pending = undefined;
      const settings = {};
      controls.forEach(({ input, field }, key) => {
        let value = field.type === 'color' ? input.dataset.value : input.value.trim();
        if (value && field.type === 'number') {
          const size = parseFloat(value);
          value = size >= field.min ? size + 'px' : '';
        }
        if (value && css.supports(key, value)) settings[key] = value;
      });
      const custom = customCss.value.trim();
      const serialized = JSON.stringify([settings, custom]);
      if (serialized !== lastValue && apply(settings, currentDevice, custom)) lastValue = serialized;
    };
    const queueUpdate = () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(update, 140);
    };
    const flush = () => {
      if (pending !== undefined) update();
    };
    const selectDevice = (nextDevice, phrase = getPhrase()) => {
      currentDevice = nextDevice;
      device.value = nextDevice;
      lastValue = undefined;
      load(phrase);
    };
    device.addEventListener('change', () => {
      flush();
      selectDevice(device.value);
    });
    panel.addEventListener('input', (event) => { if (event.target !== device) queueUpdate(); });
    panel.addEventListener('change', (event) => { if (event.target !== device) queueUpdate(); });
    controls.forEach(({ clear }) => clear?.addEventListener('click', queueUpdate));

    const actions = [
      ['back', 'Back', () => { flush(); back(); }],
      ['reset', 'Reset phrase styles', () => { load(null); update(); }],
      ['done', 'Done', () => { flush(); done(); }],
    ];
    return {
      panel, flush, actions,
      load(phrase) {
        lastBuilderDevice = builderPhraseDevice();
        selectDevice(lastBuilderDevice, phrase || null);
      },
      syncBreakpoint() {
        if (panel.hidden) return;
        const nextDevice = builderPhraseDevice();
        if (nextDevice === lastBuilderDevice) return;
        flush();
        lastBuilderDevice = nextDevice;
        selectDevice(nextDevice);
      },
    };
  }

  function registerPhraseEditButton(translate, domain, effects, openForPhrase) {
    const selector = ['span[data-dp-phrase]', ...effects.map(([name]) => 'span.dp-' + name)].join(',');
    const editable = '[data-et-vb-popover-tinymce]';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dp-edit-accent-phrase';
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const pencil = document.createElementNS(icon.namespaceURI, 'path');
    pencil.setAttribute('d', 'M4 16.5V20h3.5L18 9.5 14.5 6 4 16.5Zm16.7-9.7a1 1 0 0 0 0-1.4l-2.1-2.1a1 1 0 0 0-1.4 0l-1.6 1.6 3.5 3.5 1.6-1.6Z');
    icon.append(pencil);
    button.append(icon);
    button.setAttribute('aria-label', translate('Edit accented phrase', domain));
    button.title = button.getAttribute('aria-label');
    button.hidden = true;
    document.body.append(button);
    let phrase;
    let leaveTimer;
    let activation = 0;

    function hide() {
      phrase = undefined;
      button.hidden = true;
    }

    function position() {
      if (!phrase?.isConnected) return hide();
      const rect = phrase.getClientRects()[0];
      if (!rect || rect.bottom < 0 || rect.top > document.documentElement.clientHeight) return hide();
      button.style.left = Math.max(4, Math.min(rect.right - 14, document.documentElement.clientWidth - 32)) + 'px';
      button.style.top = Math.max(4, rect.top - 17) + 'px';
    }

    document.addEventListener('pointerover', (event) => {
      if (button.contains(event.target)) return window.clearTimeout(leaveTimer);
      const next = event.target.closest?.(selector);
      if (!next?.closest(editable) || !next.closest('.et_pb_text')) return;
      window.clearTimeout(leaveTimer);
      phrase = next;
      button.hidden = false;
      position();
    });
    document.addEventListener('pointerout', (event) => {
      if (!phrase || (!phrase.contains(event.target) && !button.contains(event.target))) return;
      if (phrase.contains(event.relatedTarget) || button.contains(event.relatedTarget)) return;
      window.clearTimeout(leaveTimer);
      leaveTimer = window.setTimeout(hide, 200);
    });
    window.addEventListener('scroll', position, true);
    window.addEventListener('resize', position);
    button.addEventListener('mousedown', (event) => event.preventDefault());
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      if (!phrase?.isConnected) return hide();
      const selected = phrase;
      const root = selected.closest(editable);
      if (!root) return hide();
      const all = Array.from(root.querySelectorAll(selector));
      const index = all.indexOf(selected);
      const rect = selected.getClientRects()[0];
      if (!rect || index < 0) return hide();
      const pointer = {
        button: 0, clientX: rect.left + rect.width / 2, clientY: rect.bottom,
        pageX: rect.left + rect.width / 2 + window.scrollX, pageY: rect.bottom + window.scrollY,
      };
      hide();
      const token = ++activation;
      const until = performance.now() + 1200;
      const selectPhrase = () => {
        if (token !== activation) return;
        const liveRoot = document.getElementById(root.id);
        const editorElement = liveRoot?.querySelector('.mce-content-body[id]');
        const editor = editorElement ? window.tinymce?.get(editorElement.id) : null;
        const body = editor?.getBody();
        const target = body?.querySelectorAll(selector)[index];
        if (!editor?.initialized || !target) {
          if (performance.now() < until) window.requestAnimationFrame(selectPhrase);
          return;
        }
        editor.focus();
        const dispatchPointer = (type) => target.dispatchEvent(new MouseEvent(type, {
          ...pointer, bubbles: true, cancelable: true, view: window,
        }));
        dispatchPointer('mousedown');
        const range = editor.getDoc().createRange();
        range.selectNodeContents(target);
        editor.selection.setRng(range);
        dispatchPointer('mouseup');
        editor.nodeChanged();

        // Divi mounts the toolbar asynchronously after the selection changes.
        // Only open for this editor and abandon stale clicks or changed selections.
        const showPicker = () => {
          if (token !== activation || editor.removed || !target.isConnected ||
              window.tinymce?.activeEditor !== editor) return;
          const selection = editor.selection.getRng();
          if (selection.collapsed || !selection.intersectsNode(target)) return;
          if (!openForPhrase(editor) && performance.now() < until) {
            window.requestAnimationFrame(showPicker);
          }
        };
        window.requestAnimationFrame(showPicker);
      };
      selected.dispatchEvent(new MouseEvent('click', { ...pointer, bubbles: true, cancelable: true }));
      window.requestAnimationFrame(selectPhrase);
    });
  }

  function createDragHandle(label, getRect, move) {
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'dp-inline-drag';
    handle.textContent = '⠿';
    handle.title = label;
    handle.setAttribute('aria-label', label);
    let drag;
    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      const rect = getRect();
      drag = { id: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top };
      event.preventDefault();
      event.stopPropagation();
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', (event) => {
      if (event.pointerId === drag?.id) move(event.clientX - drag.x, event.clientY - drag.y);
    });
    handle.addEventListener('lostpointercapture', () => { drag = undefined; });
    handle.addEventListener('click', (event) => event.stopPropagation());
    handle.addEventListener('keydown', (event) => {
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!direction) return;
      event.preventDefault();
      event.stopPropagation();
      const rect = getRect();
      move(rect.left + direction[0] * 12, rect.top + direction[1] * 12);
    });
    return handle;
  }

  // Divi may reinitialize TinyMCE after an inline commit, clearing its local
  // history. Only fall back to the exact pair of layout entries we created.
  const accentHistory = new WeakMap();
  // A layout undo can reset TinyMCE and discard native typing redo levels.
  // Keep only observed native undo transitions, scoped to this data store,
  // canvas, module and responsive content source. They become replayable only
  // after traversing the exact accent layout entry beneath them.
  const accentTypingRedo = new WeakMap();
  function inlineHistoryEditor(target) {
    const body = target?.closest?.('.mce-content-body');
    return (body?.id && window.tinymce?.get?.(body.id)) || window.tinymce?.activeEditor;
  }
  function accentHistoryScope(editor, data) {
    const id = editor.getBody()?.closest('.et_pb_text')?.getAttribute?.('data-id')
      || data.select('divi/module')?.getInlineEditorToolbar?.(true)?.moduleId;
    if (!id || !editor.getBody()?.closest('.et_pb_text_' + CSS.escape(id))) return;
    const content = data.select('divi/edit-post')?.getModuleAttrs?.(id)?.content?.innerContent;
    const device = builderPhraseDevice();
    const sources = device === 'phone' ? ['phone', 'tablet', 'desktop']
      : device === 'tablet' ? ['tablet', 'desktop'] : ['desktop'];
    const source = sources.find(key => typeof content?.[key]?.value === 'string' && content[key].value);
    const position = historyPosition(data);
    if (!source || !position || content[source].value.includes('@ET-DC@')) return;
    return { id, source, content, position, key: JSON.stringify([position.args.canvasId, id, source]) };
  }
  function typingRedoMap(data) {
    let entries = accentTypingRedo.get(data);
    if (!entries) accentTypingRedo.set(data, entries = new Map());
    return entries;
  }
  function clearAccentTypingRedo(editor) {
    const data = window.vendor?.wp?.data;
    const scope = data && accentHistoryScope(editor, data);
    if (scope) accentTypingRedo.get(data)?.delete(scope.key);
  }
  function rememberNativeHistory(editor, data, scope, redo) {
    const before = editor.getContent();
    const bookmark = editor.selection.getBookmark(2, true);
    const eventName = redo ? 'Redo' : 'Undo';
    const observe = () => {
      editor.off(eventName, observe);
      if (editor.removed || !editor.getBody()?.isConnected) return;
      const after = editor.getContent();
      if (before === after) return;
      const entries = typingRedoMap(data);
      let pending = entries.get(scope.key);
      if (redo) {
        if (pending?.steps.at(-1)?.before === before && pending.steps.at(-1).after === after) {
          pending.steps.pop();
          if (!pending.steps.length) entries.delete(scope.key);
        } else entries.delete(scope.key);
        return;
      }
      if (!pending || pending.steps.at(-1)?.before !== before) pending = { steps: [] };
      pending.steps.push({ before: after, after: before, bookmark });
      if (pending.steps.length > 50) pending.steps.shift();
      pending.anchor = undefined;
      pending.crossed = undefined;
      entries.set(scope.key, pending);
      if (entries.size > 32) entries.delete(entries.keys().next().value);
    };
    editor.on(eventName, observe);
    window.requestAnimationFrame(() => editor.off(eventName, observe));
  }
  function historyPosition(data) {
    const history = data.select('divi/history');
    const canvasId = data.select('divi/off-canvas')?.getActiveCanvasId?.();
    const isCanvasGridView = data.select('divi/app-ui')?.getCanvasGridView?.();
    if (!history || canvasId == null || isCanvasGridView || history.isPresetSessionActive?.()
        || history.isComponentSessionActive?.()) return;
    const args = { canvasId, isCanvasGridView: false };
    const index = history.getCurrentLayoutIndex?.(args);
    const items = history.getLayoutItems?.(args);
    if (!Array.isArray(items) || !items[index]) return;
    return { history, args, items, index, current: items[index], previous: items[index - 1], next: items[index + 1] };
  }

  const pickerStart = new WeakMap();
  function startAccentHistory(editor) {
    pickerStart.delete(editor);
    const data = window.vendor?.wp?.data;
    if (!data) return;
    editor.undoManager?.add();
    data.dispatch('divi/edit-post')?.flushPendingHistoryLayoutItems?.();
    const scope = accentHistoryScope(editor, data);
    if (!scope) return;
    const { id, source, content, position } = scope;
    const html = editor.getContent();
    pickerStart.set(editor, { id, position, html, sources: [source], storedHtml: content[source].value });
  }

  // A range input can reach Divi before Done. In that case saveText has
  // nothing left to write. Verify a single history step and both endpoints.
  function finishAccentHistory(editor, module) {
    const start = pickerStart.get(editor);
    pickerStart.delete(editor);
    const html = editor.getContent();
    // Both writes run in this same commit, so the picker does not remount
    // between typing and formatting. Flush each layout checkpoint separately.
    if (start && start.html !== start.storedHtml) {
      const data = window.vendor.wp.data;
      const content = data.select('divi/edit-post')?.getModuleAttrs?.(start.id)?.content?.innerContent;
      if (content?.[start.sources[0]]?.value === start.storedHtml) {
        module.saveText(start.html);
        start.position = historyPosition(data) || start.position;
      }
    }
    module.saveText(html);
    if (!start || start.html === html || editor.removed) return;
    const data = window.vendor.wp.data;
    const track = () => {
      const end = historyPosition(data);
      if (!end || end.previous !== start.position.current || end.args.canvasId !== start.position.args.canvasId) return;
      const attrs = data.select('divi/edit-post')?.getModuleAttrs?.(start.id)?.content?.innerContent;
      const source = start.sources.find(key => attrs?.[key]?.value === html);
      if (!source) return;
      accentHistory.set(end.current, { id: start.id, source, before: start.html, after: html,
        canvasId: end.args.canvasId, previous: end.previous });
    };
    data.dispatch('divi/edit-post')?.flushPendingHistoryLayoutItems?.();
    track();
    window.requestAnimationFrame(track);
  }

  function recordAccentChange(data, id, source, before, after, write) {
    const commits = data.dispatch('divi/edit-post');
    if (typeof commits.flushPendingHistoryLayoutItems !== 'function') return write();
    commits.flushPendingHistoryLayoutItems();
    const start = historyPosition(data);
    write();
    if (!start) return;
    commits.flushPendingHistoryLayoutItems();
    const end = historyPosition(data);
    if (end && end.previous === start.current && end.args.canvasId === start.args.canvasId) {
      const edit = { id, source, before, after, canvasId: start.args.canvasId, previous: start.current };
      accentHistory.set(end.current, edit);
      return edit;
    }
  }

  function recordAccentSettingChange(data, editor, id, device, key, write) {
    const scope = accentHistoryScope(editor, data);
    const html = editor.getContent();
    if (!scope || scope.id !== id || scope.content[scope.source].value !== html) return write();
    const read = () => JSON.stringify(data.select('divi/edit-post').getModuleAttrs(id)
      ?.diviPowersDismissible?.innerContent?.[device]?.value?.[key]);
    const before = read();
    const edit = recordAccentChange(data, id, scope.source, html, html, write);
    if (edit) edit.setting = { device, key, before, after: read() };
  }

  function matchesAccentSettingHistory(editor, data, pos, edit, redo) {
    if (!edit?.setting || !pos || edit.canvasId !== pos.args.canvasId
        || edit.previous !== (redo ? pos.current : pos.previous)
        || !editor.getBody()?.closest('.et_pb_text_' + CSS.escape(edit.id))) return false;
    const attrs = data.select('divi/edit-post').getModuleAttrs(edit.id);
    const html = redo ? edit.before : edit.after;
    const setting = edit.setting;
    return attrs?.content?.innerContent?.[edit.source]?.value === html && editor.getContent() === html
      && JSON.stringify(attrs?.diviPowersDismissible?.innerContent?.[setting.device]?.value?.[setting.key])
        === (redo ? setting.before : setting.after);
  }

  const accentSnapshotKeys = new WeakMap();
  function accentSnapshotKey(item) {
    if (!item?.postContent || typeof item.postContent !== 'object' || item.componentSourceChanges
        || item.beforeLayout || !['postContent', 'header', 'body', 'footer'].includes(item.layout)) return;
    // Divi's complete layout snapshots include all page and template modules.
    // Refuse component/global-content transitions that those snapshots omit.
    if (item.contentChanges?.some(change => change.contentId?.kind !== 'layout'
        && !(change.contentId?.kind === 'canvas' && change.contentId.canvasId === item.canvasId))) return;
    if (!accentSnapshotKeys.has(item)) {
      try {
        accentSnapshotKeys.set(item, JSON.stringify([item.canvasId, item.layout, item.isMainCanvas,
          item.postContent, item.themeBuilderTemplates]));
      } catch (_) { return; }
    }
    return accentSnapshotKeys.get(item);
  }

  function findAccentSettingHistory(editor, data, pos, redo) {
    if (!pos) return;
    const immediate = accentHistory.get(redo ? pos.next : pos.current);
    if (matchesAccentSettingHistory(editor, data, pos, immediate, redo)) return { edit: immediate, position: pos };
    if (redo || typeof data.dispatch('divi/history')?.jumpToLayoutItem !== 'function') return;
    const key = accentSnapshotKey(pos.current);
    if (!key) return;
    for (let index = pos.index - 1; index > 0; index--) {
      const current = pos.items[index];
      if (accentSnapshotKey(current) !== key) return;
      const position = { ...pos, index, current, previous: pos.items[index - 1], next: pos.items[index + 1] };
      const edit = accentHistory.get(current);
      if (matchesAccentSettingHistory(editor, data, position, edit, false)) {
        return { edit, position, undoIndex: index - 1 };
      }
    }
  }

  function handleAccentHistory(event) {
    if (event.defaultPrevented || event.isComposing || event.altKey || !(event.metaKey || event.ctrlKey)) return;
    const key = event.key?.toLowerCase();
    if (key !== 'z' && !(key === 'y' && event.ctrlKey && !event.shiftKey)) return;
    const redo = event.shiftKey || key === 'y';
    const editor = inlineHistoryEditor(event.target);
    const body = editor?.getBody?.();
    if (!body?.isConnected || editor.removed || !editor.inline || !body.contains(event.target)
        || !body.closest('.et_pb_text') || !editor.undoManager) return;
    // TinyMCE hasRedo() is false while typing, but redo() can still traverse
    // the old branch. Commit first, regardless of hasRedo(). A new level
    // discards that branch; consume this shortcut before TinyMCE or Divi.
    if (redo && editor.undoManager.add()) {
      clearAccentTypingRedo(editor);
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const data = window.vendor?.wp?.data;
    if (!data) return;
    const scope = accentHistoryScope(editor, data);
    if (!scope) return;
    const pos = historyPosition(data);
    const settingHistory = findAccentSettingHistory(editor, data, pos, redo);
    const editPos = settingHistory?.position || pos;
    const edit = settingHistory?.edit || (pos && accentHistory.get(redo ? pos.next : pos.current));
    // Module settings do not change TinyMCE's HTML. Traverse their exact
    // layout checkpoint first, before native Undo rewrites an older buffer.
    const settingEdit = Boolean(settingHistory);
    if (!settingEdit && (redo ? editor.undoManager.hasRedo() : editor.undoManager.hasUndo())) {
      rememberNativeHistory(editor, data, scope, redo);
      return;
    }
    if (!pos) return;
    const pending = accentTypingRedo.get(data)?.get(scope.key);
    const typing = pending?.steps.at(-1);
    if (!settingEdit && redo && pending?.anchor === pos.current && typing?.before === editor.getContent()
        && scope.content[scope.source].value === typing.before) {
      const module = inlineAccentModule(editor);
      if (!module) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      editor.undoManager.ignore(() => editor.setContent(typing.after));
      editor.focus();
      editor.selection.moveToBookmark(typing.bookmark);
      editor.setDirty(true);
      module.saveText(typing.after);
      pending.steps.pop();
      pending.anchor = historyPosition(data)?.current;
      if (!pending.steps.length) accentTypingRedo.get(data).delete(scope.key);
      editor.nodeChanged();
      return;
    }
    if (!edit || edit.canvasId !== pos.args.canvasId || edit.previous !== (redo ? editPos.current : editPos.previous)
        || !body.closest('.et_pb_text_' + CSS.escape(edit.id))) return;
    if (edit.setting && !settingEdit) return;
    const content = data.select('divi/edit-post').getModuleAttrs(edit.id)?.content?.innerContent;
    const expected = redo ? edit.before : edit.after;
    if (content?.[edit.source]?.value !== expected || editor.getContent() !== expected) return;
    if (!(redo ? pos.history.hasRedo(pos.args) : pos.history.hasUndo(pos.args))) return;
    const action = redo ? 'redo' : 'undo';
    const actions = data.dispatch('divi/history');
    if (typeof actions?.[action] !== 'function') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (settingHistory?.undoIndex != null) {
      actions.jumpToLayoutItem({ ...pos.args, layoutIndex: settingHistory.undoIndex, previousLayoutIndex: pos.index });
    } else actions[action](pos.args);
    if (pending) {
      if (!redo && typing?.before === edit.after) pending.crossed = edit;
      else if (redo && pending.crossed === edit) pending.anchor = pos.next;
      else accentTypingRedo.get(data).delete(scope.key);
    }
  }

  // Divi may have already claimed the key. Close the picker in either case
  // and leave the single save operation to Divi's native shortcut.
  function saveFromAccentPicker(event, close) {
    if (event.isComposing || event.altKey || event.shiftKey || event.repeat
        || !(event.ctrlKey || event.metaKey) || event.key?.toLowerCase() !== 's') return;
    close();
  }

  // Match only the existing Save action for this document, never Publish.
  function pickerSaveButton(doc, translate) {
    const buttons = doc.querySelectorAll('.et-vb-page-bar-right-side-save-button .et-vb-page-bar-dropdown-button--fill > button.et-vb-page-bar-action-button');
    if (buttons.length !== 1) return;
    const button = buttons[0];
    if (button.disabled || button.getAttribute('aria-disabled') === 'true' || !button.getClientRects().length) return;
    if (['Save', translate('Save', 'et_builder')].includes(button.textContent.trim())) return button;
  }

  function requestPickerSave(request, close, translate) {
    const key = request.detail?.keyEvent;
    if (request.defaultPrevented || !key?.isTrusted || key.repeat || key.defaultPrevented) return;
    let doc;
    try { doc = window.parent.document; } catch (_) { return; }
    const button = pickerSaveButton(doc, translate);
    if (!button) return;
    request.preventDefault();
    if (close() === false) return;
    // The inline editor may remount. Wait for the store and toolbar to settle.
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      if (doc.defaultView === window.parent) pickerSaveButton(doc, translate)?.click();
    }));
  }

  function inlineAccentModule(editor) {
    const data = window.vendor?.wp?.data;
    const toolbar = data?.select?.('divi/module')?.getInlineEditorToolbar?.(true);
    const body = editor.getBody();
    if (!body?.isConnected || !editor.inline || editor.removed) return;
    // Undo can leave the toolbar bound to the previous TinyMCE instance.
    // The connected editor's Text module remains the authoritative target.
    const id = body.closest('.et_pb_text')?.getAttribute('data-id')
      || (toolbar?.tinymceEditorId === editor.id && toolbar.moduleId);
    if (!id || !body.closest('.et_pb_text_' + CSS.escape(id))) return;
    if (!data) return;
    const store = data.select('divi/edit-post');
    if (!store?.getModuleAttrs?.(id)) return;
    return {
      saveText(value) {
        const content = store.getModuleAttrs(id)?.content?.innerContent;
        if (!content || !value || !editor.getBody()?.closest('.et_pb_text')) return;
        const device = builderPhraseDevice();
        const sources = device === 'phone' ? ['phone', 'tablet', 'desktop']
          : device === 'tablet' ? ['tablet', 'desktop'] : ['desktop'];
        const source = sources.find(key => typeof content[key]?.value === 'string' && content[key].value);
        if (!source || content[source].value === value || content[source].value.includes('@ET-DC@')) return;
        recordAccentChange(data, id, source, content[source].value, value, () => {
          data.dispatch('divi/edit-post').editModuleAttribute({
            id, attrName: `content.innerContent.${source}.value`,
            value, caller: 'user',
          });
        });
      },
      read() {
        const attrs = store.getModuleAttrs(id)?.diviPowersDismissible?.innerContent;
        const device = builderPhraseDevice();
        return { ...attrs?.desktop?.value,
          ...(device !== 'desktop' && attrs?.tablet?.value),
          ...(device === 'phone' && attrs?.phone?.value) };
      },
      hasThickness(device) {
        const settings = store.getModuleAttrs(id)?.diviPowersDismissible?.innerContent?.[device]?.value;
        return settings?.accentUnderlineSize != null && settings.accentUnderlineSize !== '';
      },
      clearThickness(device) {
        if (!['tablet', 'phone'].includes(device) || device !== builderPhraseDevice()
            || !this.hasThickness(device)) return false;
        const actions = data.dispatch('divi/edit-post');
        if (typeof actions?.removeModuleAttribute !== 'function') return false;
        actions.removeModuleAttribute(id, `diviPowersDismissible.innerContent.${device}.value.accentUnderlineSize`);
        schedule();
        return !this.hasThickness(device);
      },
      write(key, value) {
        if (!store.getModuleAttrs(id)) return;
        // A native Undo may leave the inline buffer ahead of Divi. A settings
        // change redraws the module even when no new formatting was applied.
        // Reconcile only the unchanged buffer and its original store snapshot.
        const start = pickerStart.get(editor);
        if (start?.id === id && start.html !== start.storedHtml && !editor.removed
            && editor.getBody()?.isConnected && editor.getContent() === start.html) {
          const scope = accentHistoryScope(editor, data);
          if (scope?.id === id && scope.source === start.sources[0]
              && scope.position.args.canvasId === start.position.args.canvasId
              && scope.content[scope.source].value === start.storedHtml) {
            this.saveText(start.html);
          }
        }
        clearAccentTypingRedo(editor);
        const device = builderPhraseDevice();
        recordAccentSettingChange(data, editor, id, device, key, () => {
          data.dispatch('divi/edit-post').editModuleAttribute({
            id, attrName: `diviPowersDismissible.innerContent.${device}.value.${key}`,
            subName: key, value, caller: 'user',
          });
        });
        schedule();
      },
    };
  }

  function accentSample(name, caption) {
    const sample = document.createElement('span');
    sample.className = 'dp-accent-sample dp-accent-sample-' + name;
    sample.setAttribute('aria-hidden', 'true');
    sample.textContent = caption;
    const shape = { underline: 'brush', marker: 'marker', circle: 'circle' }[name];
    if (shape) {
      const color = { underline: '#c29aff', marker: '#ffd54a', circle: '#ff7792' }[name];
      sample.style.setProperty('--dp-accent-sample-art', draw(shape, color, 2));
    }
    return sample;
  }

  // Form inputs can clear the document Selection on Windows. Divi positions
  // its inline toolbar from that Selection during module updates, so restore
  // the live phrase range without taking focus away from the current input.
  function restoreAccentSelection(editor, range, focus = false) {
    const body = editor?.getBody?.();
    if (editor?.removed || !body?.isConnected || !range
        || !body.contains(range.commonAncestorContainer)
        || !body.contains(range.startContainer) || !body.contains(range.endContainer)) return false;
    if (focus) editor.focus();
    editor.selection.setRng(range);
    return true;
  }

  function buildInlineAccentSettings(translate, panel, accent, module, refresh, beforeUpdate = () => {}) {
    const domain = '5d-powers-for-divi';
    const tr = (caption) => translate(caption, domain);
    const values = module.read();
    const commits = [];
    const flush = () => commits.forEach((commit) => commit());
    const write = (key, value) => {
      beforeUpdate();
      module.write(key, value);
    };

    function field(label, value, update, options, range) {
      const row = document.createElement('label');
      row.textContent = label;
      const input = document.createElement(options ? 'select' : 'input');
      input.className = 'dp-phrase-control';
      if (options) Object.entries(options).forEach(([key, option]) => input.add(new Option(option.label, key)));
      row.append(input);
      if (range) slider(input, range.min, range.max, range.step, value, range.defaultUnit);
      else input.value = value ?? '';
      let committed = input.value;
      const commit = () => {
        if (input.value === committed || !input.checkValidity()) return;
        committed = input.value;
        update(committed.trim());
      };
      commits.push(commit);
      input.addEventListener('change', commit);
      panel.append(row);
      return input;
    }

    function colorField(label, value, update) {
      const input = field(label, value, (color) => {
        if (!css.supports('color', color)) return;
        update(color);
        if (/^#[0-9a-f]{6}$/i.test(color)) picker.value = color;
      });
      input.required = true;
      const picker = document.createElement('input');
      picker.type = 'color';
      picker.className = 'dp-inline-color';
      picker.setAttribute('aria-label', label + ' · ' + tr('Color picker'));
      if (/^#[0-9a-f]{6}$/i.test(value)) picker.value = value;
      picker.addEventListener('change', () => {
        input.value = picker.value;
        input.dispatchEvent(new Event('change'));
      });
      input.before(picker);
    }

    if (accent === 'gradient') {
      const gradient = () => {
        const value = module.read().gradient;
        return typeof value === 'string' || Array.isArray(value) ? { stops: value } : value || {};
      };
      const initial = gradient();
      const stops = Array.isArray(initial.stops) && initial.stops.length >= 2
        ? initial.stops : [{ color: '#a500ff', position: '0' }, { color: '#ff4c70', position: '100' }];
      const changeGradient = (update) => write('gradient', {
        type: 'linear', direction: '90deg', directionRadial: 'center', length: '100%',
        ...gradient(), stops, ...update, enabled: 'on',
      });
      const preview = document.createElement('div');
      preview.className = 'dp-inline-gradient-preview';
      const paint = () => {
        const current = gradient();
        preview.style.backgroundImage = window.divi?.styleLibrary?.gradientBackgroundStyleDeclaration?.({
          type: 'linear', direction: '90deg', directionRadial: 'center', length: '100%',
          ...current, stops: stops.map((stop) => ({ ...stop, position: String(parseFloat(stop.position)) })),
        }) || '';
      };
      panel.append(preview);
      paint();
      stops.forEach((stop, index) => {
        colorField(tr('Stop color') + ' ' + (index + 1), stop.color, (color) => {
          stops[index] = { ...stops[index], color };
          changeGradient({});
          paint();
        });
      });
      if (!initial.type || initial.type === 'linear') {
        field(tr('Angle (°)'), parseFloat(initial.direction || '90deg'), (value) => {
          changeGradient({ direction: value + 'deg' });
          paint();
        }, undefined, { min: 0, max: 360, step: 1, defaultUnit: '°' });
      }
      const apply = document.createElement('button');
      apply.type = 'button';
      apply.textContent = tr('Apply gradient');
      apply.addEventListener('click', () => { changeGradient({}); paint(); });
      if (!initial.stops || initial.enabled === 'off') panel.append(apply);
      return flush;
    }

    const fields = window.vendor.wp.hooks.applyFilters('diviPowers.textAccentFields', {});
    const group = accent === 'hollow' ? 'outline' : accent;
    const prefix = 'accent' + group[0].toUpperCase() + group.slice(1);
    Object.entries(fields).filter(([key]) => key.startsWith(prefix) && key !== 'accentOutlineTransparent')
      .sort(([, left], [, right]) => left.priority - right.priority)
      .forEach(([key, { label, component }]) => {
        const props = component.props || {};
        const number = component.name === 'divi/range';
        const fallback = props.defaultValue ?? defaults[key];
        const stored = (values[key] === '' ? undefined : values[key]) ?? fallback ?? Object.keys(props.options || {})[0];
        if (component.name === 'divi/color-picker') {
          colorField(label, stored, (value) => write(key, value));
          return;
        }
        const control = field(label, number ? parseFloat(stored) : stored,
          (value) => write(key, number ? value + props.defaultUnit : value),
          props.options, number ? props : undefined);
        const device = builderPhraseDevice();
        if (key !== 'accentUnderlineSize' || !number || device === 'desktop') return;
        const reset = document.createElement('button');
        reset.type = 'button';
        reset.className = 'dp-inherit-thickness';
        reset.textContent = device === 'phone' ? tr('Reset phone thickness') : tr('Reset tablet thickness');
        reset.disabled = !module.hasThickness(device);
        control.addEventListener('change', () => { reset.disabled = !module.hasThickness(device); });
        reset.addEventListener('click', () => {
          if (builderPhraseDevice() !== device) return;
          flush();
          beforeUpdate();
          if (!module.clearThickness(device)) {
            reset.textContent = tr('Unable to reset thickness');
            return;
          }
          // Rebuild the slider so Done cannot write the inherited value back as an override.
          refresh();
        });
        panel.append(reset);
      });
    if (accent === 'outline') {
      field(tr('Text fill'), values.accentOutlineTransparent || 'off',
        (value) => write('accentOutlineTransparent', value), {
          off: { label: tr('Filled') }, on: { label: tr('Transparent') },
        });
    }
    return flush;
  }

  function slider(input, min, max, step, value, unit = '', emptyLabel = '') {
    input.type = 'range';
    input.min = min;
    input.max = max;
    input.step = step;
    input.classList.add('dp-inline-slider');
    input.value = value;
    const output = document.createElement('output');
    const sync = () => {
      output.textContent = emptyLabel && Number(input.value) === Number(min) ? emptyLabel : input.value + unit;
      input.setAttribute('aria-valuetext', output.textContent);
    };
    input.addEventListener('input', sync);
    input.parentElement.classList.add('dp-inline-slider-label');
    input.parentElement.append(output);
    sync();
    return sync;
  }

  const popupIcons = {
    back: 'M19 12H5m7-7-7 7 7 7',
    reset: 'M4 11a8 8 0 1 1 2 7m-2-7V4m0 7h7',
    done: 'm5 12 4 4L19 6',
    remove: 'M6 6l12 12M18 6 6 18',
    replay: 'm8 5 12 7-12 7Z',
  };

  function popupAction(icon, label, action) {
    const control = document.createElement('button');
    control.type = 'button';
    control.setAttribute('aria-label', label);
    control.title = label;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', popupIcons[icon]);
    svg.append(path);
    control.append(svg);
    control.addEventListener('click', action);
    return control;
  }

  function buildWriterForm(translate, domain) {
    const writerPanel = document.createElement('div');
    writerPanel.className = 'dp-phrase-settings dp-typewriter-panel';
    writerPanel.hidden = true;
    const preview = document.createElement('strong');
    preview.className = 'dp-typewriter-preview';
    const writerField = (caption, input) => {
      const label = document.createElement('label');
      label.append(translate(caption, domain), input);
      writerPanel.append(label);
      return input;
    };
    writerPanel.append(preview);
    const additional = writerField('Additional phrases (one per line)', document.createElement('textarea'));
    additional.rows = 3;
    additional.className = 'dp-phrase-control';
    const writerNumber = (caption, min, max, step) => {
      const input = document.createElement('input');
      Object.assign(input, { type: 'number', min, max, step, required: true, className: 'dp-phrase-control' });
      return writerField(caption, input);
    };
    const speed = writerNumber('Typing speed (ms per character)', 20, 200, 1);
    const pause = writerNumber('Pause between phrases (ms)', 200, 5000, 1);
    const repeat = document.createElement('input');
    repeat.type = 'checkbox';
    writerField('Loop', repeat);
    const shuffle = document.createElement('input');
    shuffle.type = 'checkbox';
    writerField('Shuffle phrase order', shuffle);
    const writerStatus = document.createElement('small');
    writerStatus.setAttribute('role', 'status');
    writerPanel.append(writerStatus);
    function readWriter() {
      if (!speed.reportValidity() || !pause.reportValidity()) return null;
      return { phrases: additional.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
        speed: speed.valueAsNumber, pause: pause.valueAsNumber, loop: repeat.checked, shuffle: shuffle.checked };
    }
    function load(firstPhrase, settings) {
      preview.textContent = firstPhrase;
      additional.value = (settings?.phrases || []).join('\n');
      speed.value = settings?.speed ?? 70;
      pause.value = settings?.pause ?? 1400;
      repeat.checked = settings?.loop ?? false;
      shuffle.checked = settings?.shuffle ?? false;
      writerStatus.textContent = '';
    }
    return { panel: writerPanel, preview, read: readWriter, load, status: writerStatus, additional };
  }

  function registerInlineToolbar() {
    const translate = window.wp?.i18n?.__ || ((label) => label);
    const domain = '5d-powers-for-divi';
    const effects = [
      ['gradient', translate('Gradient', domain)],
      ['underline', translate('Hand-drawn Underline', domain)],
      ['marker', translate('Marker Highlight', domain)],
      ['outline', translate('Text Outline', domain)],
      ['hollow', translate('Hollow Outline', domain)],
      ['circle', translate('Hand-drawn Circle', domain)],
      ['keep-together', translate('Keep Phrase Together', domain)],
    ];
    registerPhraseEditButton(translate, domain, effects, (editor) => {
      if (binding?.editor !== editor || !binding.button.isConnected ||
          !binding.row.closest(toolbarSelector)) return false;
      // The pencil leaves focus in TinyMCE. Move it inside the dialog so Escape reaches the picker.
      binding.openPicker(true);
      return true;
    });
    const formatters = new WeakSet();
    const toolbarSelector = '.et_vb_toolbar--editing';
    const wrapperSelector = '.et_pb_text';
    const dockPreference = 'divi-powers-inline-toolbar-docked';
    const dockAttribute = 'data-dp-inline-toolbar-docked';
    const syncDockLayer = () => {
      const toolbar = document.querySelector(toolbarSelector);
      if (!toolbar || typeof toolbar.showPopover !== 'function') return;
      if (document.documentElement.hasAttribute(dockAttribute)) {
        if (!toolbar.hasAttribute('popover')) {
          toolbar.setAttribute('data-dp-dock-layer', '');
          toolbar.setAttribute('popover', 'manual');
        }
        if (toolbar.hasAttribute('data-dp-dock-layer') && !toolbar.matches(':popover-open')) {
          toolbar.showPopover();
          const menu = openPopup?.menu;
          if (menu?.matches(':popover-open')) {
            menu.hidePopover();
            menu.showPopover();
          }
        }
      } else if (toolbar.hasAttribute('data-dp-dock-layer')) {
        if (toolbar.matches(':popover-open')) toolbar.hidePopover();
        toolbar.removeAttribute('popover');
        toolbar.removeAttribute('data-dp-dock-layer');
      }
    };
    const setDocked = (docked) => {
      document.documentElement.toggleAttribute(dockAttribute, docked);
      try {
        window.localStorage.setItem(dockPreference, docked ? '1' : '0');
      } catch (_) {
        // The preference still applies in this Builder session.
      }
    };
    try {
      if (window.localStorage.getItem(dockPreference) === '1') setDocked(true);
    } catch (_) {
      // Storage can be unavailable when the Builder is embedded.
    }

    let frame = 0;
    let binding;
    let openPopup;
    // Undo dismisses the picker. During a Divi redraw the key can land
    // on the canvas body instead of the inline editor. Route Save only at
    // the verified endpoints of the pending replacement, never over typing.
    // Divi consumes the first inline Save to leave TinyMCE. Finish the
    // focused Text editor before invoking the existing draft Save action.
    window.addEventListener('divi-powers:before-accent-save', request => {
      if (openPopup || request.defaultPrevented) return;
      const target = request.detail?.keyEvent?.target;
      const body = target?.closest?.('.mce-content-body');
      if (!body || !body.isConnected || !body.contains(document.activeElement)) return;
      const editor = inlineHistoryEditor(target);
      if (!editor?.inline || editor.removed || editor.getBody() !== body || !inlineAccentModule(editor)) return;
      requestPickerSave(request, () => {
        editor.fire('change');
        if (body.isConnected && body.contains(document.activeElement)) document.activeElement.blur();
        return true;
      }, translate);
    }, true);
    let replacementHistory;
    window.addEventListener('divi-powers:before-accent-save', request => {
      const edit = replacementHistory;
      if (!edit || openPopup || request.defaultPrevented) return;
      const target = request.detail?.keyEvent?.target;
      const root = target?.closest?.('.et_pb_text_' + CSS.escape(edit.id));
      if (!root && target !== document.body && target !== document.documentElement) return;
      const data = window.vendor?.wp?.data;
      const pos = data && historyPosition(data);
      if (!pos || pos.args.canvasId !== edit.canvasId) return;
      const after = accentHistory.get(pos.current) === edit;
      if (!after && accentHistory.get(pos.next) !== edit) return;
      const html = data.select('divi/edit-post')?.getModuleAttrs(edit.id)?.content?.innerContent?.[edit.source]?.value;
      if (html !== (after ? edit.after : edit.before)) return;
      const editor = window.tinymce?.activeEditor;
      if (editor?.inline && !editor.removed && root?.contains(editor.getBody()) && editor.getContent() !== html) return;
      requestPickerSave(request, () => true, translate);
    }, true);
    const forgetReplacement = () => { replacementHistory = undefined; };
    document.addEventListener('pointerdown', forgetReplacement, true);
    document.addEventListener('beforeinput', event => {
      if (!['historyUndo', 'historyRedo'].includes(event.inputType)) forgetReplacement();
    }, true);
    document.addEventListener('keydown', event => {
      if (!openPopup) handleAccentHistory(event);
    }, true);
    document.addEventListener('beforeinput', event => {
      if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') return;
      const editor = inlineHistoryEditor(event.target);
      if (editor?.inline && editor.getBody()?.contains(event.target)) clearAccentTypingRedo(editor);
    }, true);
    let popupFrame = 0;
    const followToolbar = () => {
      popupFrame = 0;
      if (!openPopup) return;
      openPopup.syncBreakpoint();
      if (openPopup) openPopup.position();
      if (openPopup) popupFrame = window.requestAnimationFrame(followToolbar);
    };

    document.addEventListener('pointerdown', (event) => {
      if (!openPopup) return;
      const path = event.composedPath();
      if (!path.includes(openPopup.menu) && !path.includes(openPopup.button) && !path.includes(openPopup.toolbarHandle)) openPopup.close();
    }, true);

    function dismissAccentPicker(event) {
      if (!openPopup || event?.key !== 'Escape' || event.defaultPrevented || event.isComposing
          || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const { menu, button, closeAndReturn } = openPopup;
      // Leave unrelated dialogs and other builder controls alone.
      if (!menu.contains(document.activeElement) && !menu.contains(event.target)
          && event.target !== button && event.target !== document.body) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      closeAndReturn();
    }

    function syncToolbar() {
      frame = 0;
      syncDockLayer();
      const toolbar = document.querySelector(toolbarSelector);
      const buttonRow = toolbar?.querySelector('[data-tooltip-id$="main-menu-text-bold"]')?.parentElement;
      const editor = window.tinymce?.activeEditor;
      const wrapper = editor?.inline && editor.getBody()?.closest(wrapperSelector);
      if (binding && (binding.editor !== editor || !buttonRow || !wrapper)) {
        binding.close();
        binding.removeTooltip();
        binding.dragRow.style.removeProperty('translate');
        binding.toolbarHandle.remove();
        binding.button.remove();
        binding.menu.remove();
        binding = undefined;
      }
      if (!buttonRow || !wrapper || !editor.formatter || !editor.selection) return;
      if (binding) {
        if (binding.button.parentElement !== buttonRow || binding.menu.parentElement !== buttonRow) {
          const reopen = !binding.menu.hidden;
          binding.dragRow.style.removeProperty('translate');
          buttonRow.prepend(binding.toolbarHandle);
          buttonRow.append(binding.button, binding.menu);
          binding.dragRow = buttonRow;
          binding.row = buttonRow;
          if (reopen && typeof binding.menu.showPopover === 'function' && !binding.menu.matches(':popover-open')) {
            binding.menu.showPopover();
          }
        }
        return;
      }

      if (!formatters.has(editor)) {
        effects.forEach(([name]) => {
          // Preserve nested phrase metadata when removing only an accent class.
          editor.formatter.register(`dp-accent-${name}`, { inline: 'span', classes: `dp-${name}`, remove: 'none' });
        });
        registerPhraseStyling(editor);
        formatters.add(editor);
      }

      let bookmark;
      let phraseSelection;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'dp-accent-toolbar-button et-vb-richtext-editor-toolbar-button et-vb-button';
      const icon = document.createElement('span');
      icon.className = 'dp-inline-star';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = '✦';
      button.append(icon);
      const label = translate('Text Accents', domain);
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-expanded', 'false');

      const tooltipId = 'et-vb-richtext-editor-toolbar-button-dp-text-accents';
      const Tooltip = window.divi?.tooltip?.TooltipContainer;
      const react = window.vendor?.wp?.element;
      let removeTooltip = () => {};
      if (Tooltip && (react?.createRoot || react?.render)) {
        const host = document.createElement('span');
        button.append(host);
        button.dataset.tooltipId = tooltipId;
        const view = react.createElement(Tooltip, { id: tooltipId, windowLocation: 'app' }, label);
        if (react.createRoot) {
          const root = react.createRoot(host);
          root.render(view);
          removeTooltip = () => root.unmount();
        } else {
          react.render(view, host);
          removeTooltip = () => react.unmountComponentAtNode?.(host);
        }
      } else {
        button.title = label;
      }
      const menu = document.createElement('div');
      menu.className = 'dp-accent-toolbar-menu';
      const topLayer = typeof menu.showPopover === 'function';
      if (topLayer) menu.setAttribute('popover', 'manual');
      menu.hidden = true;
      menu.setAttribute('role', 'dialog');
      menu.setAttribute('aria-label', label);
      button.setAttribute('aria-haspopup', 'dialog');

      const bound = (value, limit) => Math.max(8, Math.min(value, limit - 8));
      let manualPosition;
      let movedRow = buttonRow;
      let toolbarX = 0;
      let toolbarY = 0;
      const toolbarHandle = createDragHandle(translate('Move inline toolbar', domain),
        () => button.parentElement.getBoundingClientRect(),
        (left, top) => {
          const row = button.parentElement;
          if (row !== movedRow) {
            movedRow = row;
            toolbarX = toolbarY = 0;
          }
          const rect = row.getBoundingClientRect();
          toolbarX += bound(left, document.documentElement.clientWidth - rect.width) - rect.left;
          toolbarY += bound(top, document.documentElement.clientHeight - rect.height) - rect.top;
          row.style.translate = `${toolbarX}px ${toolbarY}px`;
          position(true);
        });
      const menuHandle = createDragHandle(translate('Move Text Accents panel', domain),
        () => menu.getBoundingClientRect(),
        (left, top) => {
          manualPosition = { left, top };
          position(true);
        });
      const popupToolbar = document.createElement('div');
      popupToolbar.className = 'dp-accent-popup-toolbar';
      const toolbarActions = document.createElement('div');
      toolbarActions.className = 'dp-accent-popup-actions';
      popupToolbar.append(menuHandle, toolbarActions);
      menu.append(popupToolbar);
      const setActions = (actions = []) => toolbarActions.replaceChildren(
        ...actions.map(([icon, caption, action]) => popupAction(icon, translate(caption, domain), action))
      );
      const sizeObserver = new ResizeObserver(() => {
        if (!menu.hidden) position(true);
      });
      sizeObserver.observe(menu);

      let lastGeometry;
      const position = (force = false) => {
        if (editor.removed) {
          close();
          return;
        }
        if (!menu.isConnected || !button.parentElement) return;
        const edge = 8;
        const anchor = button.parentElement.getBoundingClientRect();
        const width = document.documentElement.clientWidth;
        const height = document.documentElement.clientHeight;
        const geometry = [anchor.top, anchor.bottom, anchor.right, width, height].join(':');
        if (!force && geometry === lastGeometry) return;
        lastGeometry = geometry;
        if (manualPosition) {
          const top = bound(manualPosition.top, height - Math.min(menu.offsetHeight, 80));
          menu.style.maxHeight = Math.max(0, height - top - edge) + 'px';
          menu.style.left = bound(manualPosition.left, width - menu.offsetWidth) + 'px';
          menu.style.top = top + 'px';
          return;
        }
        const below = Math.max(0, height - anchor.bottom - edge * 2);
        const above = Math.max(0, anchor.top - edge * 2);
        const openAbove = menu.scrollHeight > below && above > below;
        menu.style.maxHeight = Math.max(0, openAbove ? above : below) + 'px';
        menu.style.left = Math.max(edge, Math.min(anchor.right - menu.offsetWidth, width - menu.offsetWidth - edge)) + 'px';
        menu.style.top = Math.max(edge, openAbove ? anchor.top - menu.offsetHeight - edge : anchor.bottom + edge) + 'px';
      };

      let outsideListeners;
      const close = () => {
        outsideListeners?.abort();
        outsideListeners = undefined;
        stopPreview();
        restoreAccentSelection(editor, phraseSelection);
        phraseSettings.flush();
        flushAccentSettings();
        if (topLayer && menu.matches(':popover-open')) menu.hidePopover();
        menu.hidden = true;
        manualPosition = undefined;
        if (openPopup?.menu === menu) {
          openPopup = undefined;
          if (popupFrame) window.cancelAnimationFrame(popupFrame);
          popupFrame = 0;
        }
        bookmark = undefined;
        phraseSelection = undefined;
        button.setAttribute('aria-expanded', 'false');
        commitAccentEdit(editor);
      };
      const closeAndReturn = () => {
        // Committing can remove both TinyMCE and the original toolbar button.
        const rootId = editor.getBody()?.closest('[data-et-vb-popover-tinymce]')?.id;
        close();
        if (button.isConnected) button.focus({ preventScroll: true });
        if (!rootId) return;
        const guard = new AbortController();
        const cancel = () => guard.abort();
        const options = { capture: true, signal: guard.signal };
        window.addEventListener('pointerdown', cancel, options);
        window.addEventListener('keydown', cancel, options);
        window.addEventListener('blur', event => { if (event.target === window) cancel(); }, options);
        // A settings redraw may first focus TinyMCE, then disable its
        // contenteditable and discard the toolbar. Keep watching this root
        // briefly, but never move focus away from an unrelated control.
        let frames = 0;
        const checkFocus = () => {
          if (guard.signal.aborted) return;
          const current = document.activeElement;
          const root = document.getElementById(rootId);
          const editable = root?.querySelector('.mce-content-body[contenteditable="true"]');
          if (openPopup || !document.hasFocus() ||
              (current && current !== document.body && current !== button &&
               current !== root && current !== editable)) return cancel();
          if (current === document.body && root?.matches('[data-et-vb-popover-tinymce]')) {
            const target = editable || root;
            const temporary = !target.isContentEditable && !target.hasAttribute('tabindex');
            if (temporary) target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
            if (temporary) {
              const cleanup = () => {
                if (target.getAttribute('tabindex') === '-1') target.removeAttribute('tabindex');
              };
              if (document.activeElement === target) target.addEventListener('blur', cleanup, { once: true });
              else cleanup();
            }
          }
          if (++frames < 36) window.requestAnimationFrame(checkFocus);
          else cancel();
        };
        window.requestAnimationFrame(checkFocus);
      };
      const remember = () => {
        if (!editor.selection.isCollapsed()) bookmark = editor.selection.getBookmark(2, true);
      };

      // Keep TinyMCE's selection when the pointer moves from the text to the popup.
      [button, menu].forEach((control) => {
        control.addEventListener('mousedown', (event) => {
          if (!event.target.closest('input, select, label, textarea, summary')) event.preventDefault();
          event.stopPropagation();
        });

      });

      const list = document.createElement('div');
      list.className = 'dp-accent-picker';
      const grid = document.createElement('div');
      grid.className = 'dp-accent-grid';
      list.append(grid);
      menu.append(list);

      const accentPanel = document.createElement('div');
      accentPanel.className = 'dp-phrase-settings dp-inline-accent-settings';
      accentPanel.hidden = true;
      menu.append(accentPanel);
      let activeAccent;
      let accentDevice;
      let flushAccentSettings = () => {};

      function formatSelection(name, remove = false) {
        if (!bookmark) return false;
        editor.focus();
        editor.selection.moveToBookmark(bookmark);
        if (editor.selection.isCollapsed()) return false;
        const format = `dp-accent-${name}`;
        if (remove === Boolean(editor.formatter.match(format))) {
          editor.execCommand('mceToggleFormat', false, format);
          notifyAccentEdit(editor);
          editor.nodeChanged();
          bookmark = editor.selection.getBookmark(2, true);
          phraseSelection = editor.selection.getRng().cloneRange();
          schedule();
        }
        return true;
      }

      function showAccentSettings(name, caption, module) {
        activeAccent = { name, caption, module };
        accentDevice = builderPhraseDevice();
        accentPanel.replaceChildren();
        const title = document.createElement('div');
        title.className = 'dp-inline-accent-heading';
        title.tabIndex = -1;
        title.textContent = caption;
        const scope = document.createElement('small');
        scope.textContent = translate('Module settings', domain) + ' · ' + translate(
          phraseDevices.find(([device]) => device === accentDevice)[1], domain);
        accentPanel.append(title, scope);
        flushAccentSettings = buildInlineAccentSettings(translate, accentPanel, name, module, () => {
          showAccentSettings(name, caption, module);
          accentPanel.querySelector('input[type="range"]')?.focus({ preventScroll: true });
        }, () => {
          const control = document.activeElement;
          const inPanel = control && accentPanel.contains(control);
          restoreAccentSelection(editor, phraseSelection);
          if (!inPanel) return;
          // setRng can move DOM focus into the editable on Chromium. Return
          // it only when focus moved to this editor, never another dialog.
          const restoreControl = () => {
            if (!menu.hidden && !accentPanel.hidden && control.isConnected &&
                editor.getBody()?.contains(document.activeElement)) {
              control.focus({ preventScroll: true });
            }
          };
          restoreControl();
          queueMicrotask(restoreControl);
        });
        setActions([
          ['back', 'Back', () => { showList(); grid.querySelector(`[data-accent="${name}"]`)?.focus(); }],
          ['remove', 'Remove accent', () => {
            flushAccentSettings();
            formatSelection(name, true);
            showList();
            grid.querySelector(`[data-accent="${name}"]`)?.focus();
          }],
          ['done', 'Done', () => {
            restoreAccentSelection(editor, phraseSelection, true);
            closeAndReturn();
          }],
        ]);
        list.hidden = true;
        accentPanel.hidden = false;
        position(true);
        title.focus({ preventScroll: true });
      }

      function makeTile(name, caption, sample) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'dp-accent-tile';
        item.dataset.accent = name;
        const label = document.createElement('span');
        label.textContent = caption;
        item.append(accentSample(name, sample), label);
        grid.append(item);
        return item;
      }

      effects.filter(([name]) => name !== 'keep-together').forEach(([name, caption]) => {
        const item = makeTile(name, caption, 'Aa');
        item.addEventListener('click', (event) => {
          event.stopPropagation();
          const module = inlineAccentModule(editor);
          if (!module) {
            if (!bookmark) return;
            editor.focus();
            editor.selection.moveToBookmark(bookmark);
            if (editor.selection.isCollapsed()) return;
            editor.execCommand('mceToggleFormat', false, `dp-accent-${name}`);
            notifyAccentEdit(editor);
            editor.nodeChanged();
            schedule();
            close();
            return;
          }
          if (formatSelection(name)) showAccentSettings(name, caption, module);
        });
      });

      const stylePhrase = makeTile('custom', translate('Custom Style', domain), 'Aa');
      const animatePhrase = makeTile('animate', translate('Animate Phrase', domain), 'Aa');
      const animationPanel = document.createElement('div');
      animationPanel.className = 'dp-phrase-settings';
      animationPanel.hidden = true;

      const animationField = (label, options) => {
        const row = document.createElement('label');
        row.textContent = translate(label, domain);
        const input = document.createElement(options ? 'select' : 'input');
        input.className = 'dp-phrase-control';
        if (options) options.forEach(([value, caption]) => input.add(new Option(translate(caption, domain), value)));
        else {
          input.type = 'number';
          input.min = '0';
          input.max = '5000';
          input.step = '50';
        }
        row.append(input);
        animationPanel.append(row);
        return input;
      };
      const preset = animationField('Animation', [
        ['', 'None'], ['fade', 'Fade Up'], ['wipe', 'Wipe Reveal'], ['draw', 'Accent Draw'],
        ['bounce', 'Bounce'], ['tada', 'Ta-da'],
      ]);
      const trigger = animationField('Play on', [['view', 'Enter View'], ['interaction', 'Hover or Keyboard Focus']]);
      const duration = animationField('Duration (ms)');
      duration.min = '100';
      const delay = animationField('Delay (ms)');
      const selectedPhrase = () => {
        const node = phraseSelection?.startContainer;
        return (node?.nodeType === 1 ? node : node?.parentElement)?.closest(phraseSelector);
      };
      const applyAnimation = () => {
        if (!phraseSelection || editor.removed) return;
        const animation = { preset: preset.value, trigger: trigger.value,
          duration: Math.max(100, Math.min(5000, Number(duration.value) || 650)),
          delay: Math.max(0, Math.min(5000, Number(delay.value) || 0)) };
        const request = { settings: {}, animation, selection: phraseSelection, applied: false };
        editor.execCommand(phraseCommand, false, request, { skip_focus: true });
        if (request.applied) phraseSelection = request.selection;
        schedule();
        return request.applied;
      };
      // Save must apply the visible draft before Divi snapshots the module.
      // Ignore untouched forms. Escape, Back and outside clicks still dismiss.
      let animationStart, writerStart;
      const animationValues = () => JSON.stringify([preset.value, trigger.value, duration.value, delay.value]);
      const saveAndClose = () => {
        // Mirror the accent Done action. Divi can otherwise flush the
        // pre-Undo text on blur when Save takes focus from a slider.
        if (!accentPanel.hidden && activeAccent) {
          restoreAccentSelection(editor, phraseSelection, true);
          closeAndReturn();
          return true;
        }
        if (!animationPanel.hidden && animationValues() !== animationStart) {
          if (!applyAnimation()) return false;
        } else if (!writerForm.panel.hidden) {
          const value = writerForm.read();
          if (!value || (JSON.stringify(value) !== writerStart && !saveWriter(value))) return false;
        }
        restoreAccentSelection(editor, phraseSelection, true);
        closeAndReturn();
        return true;
      };
      const animationActions = [
        ['back', 'Back', () => showList()],
        ['reset', 'Reset animation', () => { loadAnimation({}); applyAnimation(); }],
        ['replay', 'Replay', () => { applyAnimation(); playPhrase(selectedPhrase()); }],
        ['done', 'Done', () => { applyAnimation(); close(); }],
      ];
      const loadAnimation = (saved) => {
        preset.value = saved.preset || '';
        trigger.value = saved.trigger || 'view';
        duration.value = saved.duration || 650;
        delay.value = saved.delay || 0;
        syncDuration();
        syncDelay();
      };
      const syncDuration = slider(duration, 100, 5000, 50, 650, 'ms');
      const syncDelay = slider(delay, 0, 5000, 50, 0, 'ms');
      menu.append(animationPanel);
      animatePhrase.addEventListener('click', () => {
        loadAnimation(animationSettings(selectedPhrase()));
        animationStart = animationValues();
        setActions(animationActions);
        list.hidden = true;
        animationPanel.hidden = false;
        position(true);
      });
      const writerTile = makeTile('typewriter', translate('Typewriter', domain), 'Aa▏');
      const writerForm = buildWriterForm(translate, domain);
      menu.append(writerForm.panel);
      let stopPreview = () => {};
      function saveWriter(typewriter) {
        if (!phraseSelection || editor.removed) return false;
        const request = { selection: phraseSelection, settings: {}, typewriter };
        editor.execCommand(phraseCommand, false, request, { skip_focus: true });
        if (!request.applied) {
          writerForm.status.textContent = translate('Select text in one paragraph or heading. Keep links outside the selection.', domain);
          return false;
        }
        phraseSelection = request.selection;
        return true;
      }
      writerTile.addEventListener('click', () => {
        const current = selectedPhrase();
        const settings = writerSettings(current);
        writerForm.load(current?.textContent || phraseSelection?.toString() || '', settings);
        writerStart = JSON.stringify(writerForm.read());
        setActions([
          ['back', 'Back', () => { showList(); writerTile.focus(); }],
          ['remove', 'Remove typewriter', () => { if (!settings || saveWriter(null)) showList(); }],
          ['replay', 'Replay', () => {
            const value = writerForm.read();
            if (value) { stopPreview(); stopPreview = playTypewriter(writerForm.preview, value); }
          }],
          ['done', 'Done', () => {
            const value = writerForm.read();
            if (value && saveWriter(value)) close();
          }],
        ]);
        list.hidden = true;
        writerForm.panel.hidden = false;
        position(true);
        writerForm.additional.focus({ preventScroll: true });
      });
      const dockToggle = document.createElement('button');
      dockToggle.type = 'button';
      dockToggle.className = 'dp-inline-dock-toggle';
      const updateDockLabel = () => {
        const docked = document.documentElement.hasAttribute(dockAttribute);
        dockToggle.textContent = translate(docked ? 'Float near selection' : 'Dock toolbar at top', domain);
        dockToggle.setAttribute('aria-pressed', String(docked));
      };
      dockToggle.addEventListener('click', (event) => {
        event.stopPropagation();
        setDocked(!document.documentElement.hasAttribute(dockAttribute));
        syncDockLayer();
        updateDockLabel();
        button.parentElement.style.removeProperty('translate');
        toolbarX = toolbarY = 0;
        position(true);
      });
      const footer = document.createElement('div');
      footer.className = 'dp-accent-picker-footer';
      const wrapLabel = document.createElement('label');
      const wrap = document.createElement('input');
      wrap.type = 'checkbox';
      wrapLabel.append(wrap, translate('Keep phrase together', domain));
      wrap.addEventListener('change', () => {
        formatSelection('keep-together', !wrap.checked);
        updatePicker();
        wrap.focus({ preventScroll: true });
      });
      footer.append(dockToggle, wrapLabel);
      list.append(footer);

      function updatePicker() {
        const range = phraseSelection;
        const current = editor.selection.getRng();
        const validRange = range && editor.getBody().contains(range.commonAncestorContainer);
        const restore = validRange && (range.startContainer !== current.startContainer ||
          range.endContainer !== current.endContainer || range.startOffset !== current.startOffset ||
          range.endOffset !== current.endOffset);
        if (restore) editor.selection.setRng(range);
        const matched = (name) => Boolean(validRange && editor.formatter.match(`dp-accent-${name}`));
        wrap.disabled = !bookmark;
        wrap.checked = matched('keep-together');
        grid.querySelectorAll('button').forEach((item) => {
          const name = item.dataset.accent;
          const phrase = selectedPhrase();
          const enabled = name === 'typewriter' ? Boolean(writerSettings(phrase))
            : name === 'animate' ? Boolean(animationSettings(phrase).preset)
            : name === 'custom' ? Boolean(phrase && (phrase.style.length ||
              phraseDevices.some(([device]) => phrase.hasAttribute(customCssAttribute(device)))))
              : matched(name);
          item.disabled = !bookmark;
          item.dataset.enabled = String(enabled);
          if (enabled) item.setAttribute('aria-description', translate('Enabled on this selection', domain));
          else item.removeAttribute('aria-description');
        });
        if (restore && editor.getBody().contains(current.commonAncestorContainer)) editor.selection.setRng(current);
      }

      const showList = () => {
        stopPreview();
        writerForm.panel.hidden = true;
        phraseSettings.panel.hidden = true;
        animationPanel.hidden = true;
        flushAccentSettings();
        flushAccentSettings = () => {};
        accentPanel.hidden = true;
        activeAccent = undefined;
        list.hidden = false;
        setActions();
        updatePicker();
        if (!menu.hidden) position(true);
        // Returning to the grid is still part of the same editing session.
        // A store write here can tear down the toolbar and lose tile focus.
        // close() commits the final selection, including on keyboard Save.
      };
      const phraseStatus = document.createElement('div');
      phraseStatus.setAttribute('role', 'status');
      const phraseSettings = buildPhrasePanel(translate, (settings, device, customCss) => {
        if (!phraseSelection || editor.removed) return false;
        const focused = document.activeElement;
        const request = { settings, device, customCss, selection: phraseSelection, applied: false };
        // Restyle uses the live DOM range saved before opening the form. The
        // editor can lose its visual selection when an input receives focus.
        editor.execCommand(phraseCommand, false, request, { skip_focus: true });
        if (focused?.isConnected && phraseSettings.panel.contains(focused) && document.activeElement !== focused) {
          focused.focus({ preventScroll: true });
        }
        if (!request.applied) {
          if (Object.keys(settings).length || customCss) {
            phraseStatus.textContent = translate('Select a phrase within one paragraph or heading and try again.', domain);
          }
          return false;
        }
        phraseSelection = request.selection;
        phraseStatus.textContent = '';
        schedule();
        return true;
      }, showList, () => {
        // Divi positions the toolbar from the current selection. Restore it
        // before hiding the top-layer form and returning focus to the editor.
        const selection = phraseSelection;
        if (!editor.removed && selection && editor.getBody().contains(selection.commonAncestorContainer)) {
          editor.focus();
          editor.selection.setRng(selection);
        }
        close();
      }, () => {
        const node = phraseSelection?.startContainer;
        return (node?.nodeType === 1 ? node : node?.parentElement)?.closest(phraseSelector);
      });
      phraseSettings.panel.prepend(phraseStatus);
      menu.append(phraseSettings.panel);
      stylePhrase.addEventListener('click', () => {
        phraseStatus.textContent = '';
        phraseSettings.load(selectedPhrase());
        setActions(phraseSettings.actions);
        list.hidden = true;
        phraseSettings.panel.hidden = false;
        position(true);
      });

      const openPicker = (focusFirst) => {
        startAccentHistory(editor);
        bookmark = undefined;
        phraseSelection = undefined;
        remember();
        if (bookmark) phraseSelection = editor.selection.getRng().cloneRange();
        showList();
        updateDockLabel();
        menu.hidden = false;
        if (topLayer && !menu.matches(':popover-open')) menu.showPopover();
        openPopup = { menu, button, toolbarHandle, position, close, closeAndReturn, syncBreakpoint() {
          phraseSettings.syncBreakpoint();
          if (!accentPanel.hidden && activeAccent && accentDevice !== builderPhraseDevice()) {
            const { name, caption, module } = activeAccent;
            showAccentSettings(name, caption, module);
          }
        } };
        position(true);
        // Divi's Save controls live outside the canvas iframe.
        outsideListeners?.abort();
        outsideListeners = new AbortController();
        const options = { capture: true, signal: outsideListeners.signal };
        const requestSave = request => requestPickerSave(request, saveAndClose, translate);
        window.addEventListener('divi-powers:before-accent-save', requestSave, options);
        // A pending tile replacement is one edit, just as it is after Done.
        // Leave text fields, native typing, and unrelated layout entries alone.
        const undoTile = event => {
          if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.shiftKey
              || !(event.metaKey || event.ctrlKey) || event.key?.toLowerCase() !== 'z'
              || !menu.contains(event.target) || event.target.closest('input,textarea,select,[contenteditable]')
              || !pendingAccentEdits.has(editor) || editor.removed) return;
          const start = pickerStart.get(editor);
          const data = window.vendor?.wp?.data;
          if (!start || !data || editor.getContent() === start.html) return;
          // Done writes to Divi. Wait for the corresponding TinyMCE refresh
          // to clear its transient format steps before using layout history.
          if (!restoreAccentSelection(editor, phraseSelection, true)) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          const after = editor.getContent();
          const body = editor.getBody();
          close();
          if (editor.removed || !body.isConnected) return;
          editor.focus();
          const guard = new AbortController();
          const cancel = () => guard.abort();
          const opts = { capture: true, once: true, signal: guard.signal };
          for (const type of ['keydown', 'pointerdown', 'beforeinput', 'blur']) {
            window.addEventListener(type, cancel, opts);
          }
          const deadline = performance.now() + 1000;
          const undo = () => {
            if (guard.signal.aborted || performance.now() > deadline || !body.isConnected
                || editor.removed || !body.contains(document.activeElement)
                || editor.getContent() !== after || window.tinymce?.activeEditor !== editor) return cancel();
            if (editor.undoManager.hasUndo()) return window.requestAnimationFrame(undo);
            cancel();
            const pos = historyPosition(data);
            if (!pos || pos.previous !== start.position.current || pos.args.canvasId !== start.position.args.canvasId) return;
            const edit = accentHistory.get(pos.current);
            if (edit?.id !== start.id || edit.before !== start.html || edit.after !== after) return;
            const content = data.select('divi/edit-post').getModuleAttrs(edit.id)?.content?.innerContent;
            if (content?.[edit.source]?.value === after && pos.history.hasUndo(pos.args)) {
              replacementHistory = edit;
              data.dispatch('divi/history').undo(pos.args);
            }
          };
          window.requestAnimationFrame(undo);
        };
        window.addEventListener('divi-powers:accent-undo', request => undoTile(request.detail.keyEvent), options);
        window.addEventListener('keydown', undoTile, options);
        const beforeSave = event => saveFromAccentPicker(event, saveAndClose);
        const escapeRequest = request => dismissAccentPicker(request.detail?.keyEvent);
        window.addEventListener('divi-powers:accent-escape', escapeRequest, options);
        window.addEventListener('keydown', dismissAccentPicker, options);
        window.addEventListener('keydown', beforeSave, options);
        window.addEventListener('pagehide', () => outsideListeners?.abort(), options);
        if (window.parent !== window) {
          try {
            const parentDoc = window.parent.document;
            const parentAction = event => {
              const save = pickerSaveButton(parentDoc, translate);
              if (!save || !save.contains(event.target)) return close();
              if (!saveAndClose()) {
                event.preventDefault();
                event.stopImmediatePropagation();
              }
            };
            parentDoc.addEventListener('pointerdown', parentAction, options);
            window.parent.addEventListener('divi-powers:before-accent-save', requestSave, options);
            const escapeInParent = event => {
              if (parentDoc.activeElement === window.frameElement && menu.contains(document.activeElement)) {
                dismissAccentPicker(event);
              }
            };
            window.parent.addEventListener('divi-powers:accent-escape', request => escapeInParent(request.detail?.keyEvent), options);
            window.parent.addEventListener('keydown', escapeInParent, options);
            window.parent.addEventListener('keydown', beforeSave, options);
            parentDoc.addEventListener('click', parentAction, options);
          } catch (_) {
            // A cross-origin embed can only observe the local document.
          }
        }
        if (!popupFrame) popupFrame = window.requestAnimationFrame(followToolbar);
        button.setAttribute('aria-expanded', 'true');
        if (focusFirst) grid.querySelector('button:enabled')?.focus({ preventScroll: true });
      };
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        if (!menu.hidden) close();
        else openPicker(!event.detail);
      });
      buttonRow.prepend(toolbarHandle);
      buttonRow.append(button, menu);
      binding = { editor, row: buttonRow, dragRow: buttonRow, toolbarHandle, button, menu, close, openPicker,
        removeTooltip: () => { sizeObserver.disconnect(); removeTooltip(); } };
    }

    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(syncToolbar);
    };
    window.vendor?.wp?.hooks?.addAction('divi.module.store.effect.setInlineEditorToolbarHook', 'divi-powers/text-accents', queue);
    document.addEventListener('selectionchange', queue);
    new MutationObserver((changes) => {
      if (binding && (!binding.button.isConnected || !binding.row.closest(toolbarSelector))) {
        queue();
        return;
      }
      if (changes.some(({ target, addedNodes }) =>
        target.nodeType === 1 && target.closest(toolbarSelector) ||
        Array.from(addedNodes).some((node) =>
          node.nodeType === 1 && (node.matches(toolbarSelector) || node.querySelector(toolbarSelector))))) queue();
    }).observe(document.body, { childList: true, subtree: true });
    queue();
  }

  function start() {
    if (window.diviPowersTextAccents === true && window.vendor?.wp?.hooks) registerInlineToolbar();
    startPhraseAnimations();
    startTypewriters();
    if (window.ResizeObserver) wrapObserver = new ResizeObserver(schedule);
    document.fonts?.addEventListener('loadingdone', schedule);
    schedule();
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', schedule);
      window.matchMedia('(forced-colors: active)').addEventListener?.('change', schedule);
    }
    if (window.MutationObserver) {
      const relevant = `${scope}, ${writerSelector}, style, link[rel="stylesheet"]`;
      new MutationObserver((changes) => {
        if (changes.some(({ target, addedNodes, removedNodes, type, attributeName }) => {
          const node = target.nodeType === 1 ? target : target.parentElement;
          if (node === wrappedStyle || node?.closest('.dp-typewriter-output')) return false;
          if (node?.closest(relevant)) return true;
          if (type === 'attributes' && node?.querySelector('[data-dp-text-accents*="var(--"]')) return true;
          if (attributeName === writerAttr) return true;
          return type === 'childList' && [...addedNodes, ...removedNodes].some((child) =>
            child.nodeType === 1 && (child.matches(relevant) || child.querySelector(relevant)));
        })) schedule();
      }).observe(document.documentElement, {
        subtree: true, childList: true, characterData: true, attributes: true,
        attributeFilter: ['class', 'data-theme', 'data-mode', 'data-style-mode', 'data-et-style-mode', 'data-divi-mode-colors', 'data-dp-text-accents', animationAttr, writerAttr, ...phraseDevices.map(([device]) => customCssAttribute(device))],
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
