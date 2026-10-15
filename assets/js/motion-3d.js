(() => {
  'use strict';

  const sceneSelector = '[data-divi-powers-motion-3d="scene"]';
  const layerSelector = '[data-divi-powers-motion-3d="layer"]';
  const instances = new WeakMap();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const builderMarker = /(?:^|[?&])(?:et_fb|et_bfb|et_pb_preview)=(?:1|true)(?:&|$)/;
  let parentSearch = '';
  try {
    parentSearch = window.top?.location?.search || '';
  } catch (error) {
    parentSearch = '';
  }
  const builderPreview = Boolean(
    window.__diviPowersMotionBuilderPreview
    || builderMarker.test(window.location.search)
    || builderMarker.test(parentSearch)
  );
  if (builderPreview) {
    document.documentElement.classList.add('divi-powers-motion-3d-builder-preview');
  }

  const number = (value, fallback, min, max) => {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
  };

  const captureBaseTransform = (element, property) => {
    if (element.style.getPropertyValue(property)) return;
    const computed = window.getComputedStyle(element).transform;
    element.style.setProperty(property, computed && computed !== 'none' ? computed : 'translateZ(0)');
  };

  const directMotionChild = (scene) => {
    const children = Array.from(scene.children).filter((child) =>
      !child.classList.contains('divi-powers-motion-3d-glare')
      && !['SCRIPT', 'STYLE', 'TEMPLATE'].includes(child.tagName)
    );
    return children.find((child) => child.matches('.et_pb_row, [class*="et_pb_row"]'))
      || children[0]
      || scene;
  };

  const prepareLayers = (scene, enabled) => {
    scene.querySelectorAll(layerSelector).forEach((layer) => {
      if (!enabled) {
        layer.classList.remove('divi-powers-motion-3d-layer');
        return;
      }

      // The server adds the layer class before initialization. Remove its
      // default depth while reading the element's original Divi transform.
      layer.classList.remove('divi-powers-motion-3d-layer');
      captureBaseTransform(layer, '--dp-motion-layer-base');
      const depth = number(layer.dataset.diviPowersMotionDepth, 60, -300, 300);
      layer.style.setProperty('--dp-motion-depth', `${depth}px`);
      layer.classList.add('divi-powers-motion-3d-layer');
    });
  };

  const createGlare = (target) => {
    let glare = Array.from(target.children).find((child) =>
      child.classList?.contains('divi-powers-motion-3d-glare')
    );

    if (!glare) {
      glare = document.createElement('span');
      glare.className = 'divi-powers-motion-3d-glare';
      glare.setAttribute('aria-hidden', 'true');
      glare.dataset.diviPowersMotionGenerated = '1';
      target.appendChild(glare);
    }

    return glare;
  };

  const setup = (scene) => {
    if (instances.has(scene)) return;

    const controller = new AbortController();
    const signal = controller.signal;
    const mode = ['surface', 'viewport', 'layered'].includes(scene.dataset.diviPowersMotionMode)
      ? scene.dataset.diviPowersMotionMode
      : 'layered';
    const targetMode = scene.dataset.diviPowersMotionTarget === 'self' ? 'self' : 'first-child';
    const motionTarget = targetMode === 'self' ? scene : directMotionChild(scene);
    const separateTarget = motionTarget !== scene;
    const config = {
      maxX: number(scene.dataset.diviPowersMotionMaxX, 3, 0, 30),
      maxY: number(scene.dataset.diviPowersMotionMaxY, 5, 0, 30),
      perspective: number(scene.dataset.diviPowersMotionPerspective, 1400, 300, 2400),
      smoothing: number(scene.dataset.diviPowersMotionSmoothing, 220, 0, 1000),
      scale: number(scene.dataset.diviPowersMotionScale, 1, 1, 1.2),
      reverse: scene.dataset.diviPowersMotionReverse !== 'off' ? -1 : 1,
      reset: scene.dataset.diviPowersMotionReset !== 'off',
      glare: scene.dataset.diviPowersMotionGlare === 'on',
      glareMax: number(scene.dataset.diviPowersMotionGlareMax, 0.1, 0, 0.6),
    };
    const state = {
      x: 0,
      y: 0,
      scale: 1,
      targetX: 0,
      targetY: 0,
      targetScale: 1,
      raf: 0,
      last: performance.now(),
      suspended: false,
      pointerInside: false,
      lastPointer: null,
      resumeRaf: 0,
    };

    captureBaseTransform(motionTarget, '--dp-motion-base-transform');
    scene.style.setProperty('--dp-motion-perspective', `${config.perspective}px`);
    scene.classList.add('divi-powers-motion-3d-scene');
    motionTarget.classList.add(
      separateTarget ? 'divi-powers-motion-3d-target' : 'divi-powers-motion-3d-self'
    );
    prepareLayers(scene, mode === 'layered');

    const glare = config.glare ? createGlare(motionTarget) : null;
    if (glare) glare.style.setProperty('--dp-motion-glare-max', String(config.glareMax));

    const setMotionProperties = () => {
      motionTarget.style.setProperty('--dp-motion-rotate-x', `${state.y * -config.maxX * config.reverse}deg`);
      motionTarget.style.setProperty('--dp-motion-rotate-y', `${state.x * config.maxY * config.reverse}deg`);
      motionTarget.style.setProperty('--dp-motion-scale', String(state.scale));
      motionTarget.style.setProperty('--dp-motion-glare-x', `${(state.x + 1) * 50}%`);
      motionTarget.style.setProperty('--dp-motion-glare-y', `${(state.y + 1) * 50}%`);
      motionTarget.style.setProperty(
        '--dp-motion-glare-opacity',
        String(Math.min(config.glareMax, Math.hypot(state.x, state.y) * config.glareMax))
      );
    };

    const paint = () => {
      const now = performance.now();
      const elapsed = Math.min(64, now - state.last);
      state.last = now;
      const blend = config.smoothing <= 0 ? 1 : 1 - Math.exp(-elapsed / config.smoothing);
      state.x += (state.targetX - state.x) * blend;
      state.y += (state.targetY - state.y) * blend;
      state.scale += (state.targetScale - state.scale) * blend;
      setMotionProperties();

      if (
        Math.abs(state.targetX - state.x) > 0.001
        || Math.abs(state.targetY - state.y) > 0.001
        || Math.abs(state.targetScale - state.scale) > 0.0001
      ) {
        state.raf = requestAnimationFrame(paint);
      } else {
        state.raf = 0;
      }
    };

    const point = (x, y, active = true) => {
      state.targetX = Math.max(-1, Math.min(1, x));
      state.targetY = Math.max(-1, Math.min(1, y));
      state.targetScale = active ? config.scale : 1;

      if (!state.raf) {
        state.last = performance.now();
        state.raf = requestAnimationFrame(paint);
      }
    };

    const reset = () => {
      if (!state.suspended && config.reset) point(0, 0, false);
    };

    const applyPointer = (event) => {
      if (mode === 'viewport') {
        point(
          (event.clientX / window.innerWidth) * 2 - 1,
          (event.clientY / window.innerHeight) * 2 - 1
        );
        return;
      }

      const rect = scene.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      point(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        ((event.clientY - rect.top) / rect.height) * 2 - 1
      );
    };

    const onPointer = (event) => {
      if (reducedMotion.matches || (!builderPreview && !finePointer.matches)) return;
      state.lastPointer = { clientX: event.clientX, clientY: event.clientY };
      if (state.suspended) return;

      if ('viewport' !== mode) {
        const rect = scene.getBoundingClientRect();
        const inside = event.clientX >= rect.left && event.clientX <= rect.right
          && event.clientY >= rect.top && event.clientY <= rect.bottom;
        if (!inside) {
          if (state.pointerInside) {
            state.pointerInside = false;
            reset();
          }
          return;
        }
        state.pointerInside = true;
      }
      applyPointer(state.lastPointer);
    };

    const suspend = () => {
      state.suspended = true;
      if (state.resumeRaf) {
        cancelAnimationFrame(state.resumeRaf);
        state.resumeRaf = 0;
      }
    };

    const resume = (force = false) => {
      const activeElement = document.activeElement;
      const editingText = Boolean(
        activeElement
        && scene.contains(activeElement)
        && activeElement.matches?.('input, textarea, select, [contenteditable="true"]')
      );
      if (editingText || (!force && document.getSelection()?.toString())) return;
      if (state.resumeRaf) cancelAnimationFrame(state.resumeRaf);
      state.resumeRaf = requestAnimationFrame(() => {
        state.resumeRaf = 0;
        state.suspended = false;
        if (state.lastPointer) applyPointer(state.lastPointer);
      });
    };

    // Divi's Visual Builder places editing overlays above the rendered module.
    // Listen at window level so the preview still responds when that overlay is
    // the pointer target. Bounds checks above keep normal frontend scenes local.
    window.addEventListener('pointermove', onPointer, { passive: true, signal });
    document.addEventListener('pointerleave', reset, { passive: true, signal });
    window.addEventListener('blur', reset, { passive: true, signal });

    window.addEventListener('pointerdown', (event) => {
      if ('viewport' === mode) {
        suspend();
        return;
      }
      const rect = scene.getBoundingClientRect();
      if (
        event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom
      ) {
        suspend();
      }
    }, { passive: true, signal });
    scene.addEventListener('selectstart', suspend, { passive: true, signal });
    scene.addEventListener('focusin', suspend, { passive: true, signal });
    scene.addEventListener('focusout', (event) => {
      if (!event.relatedTarget || !scene.contains(event.relatedTarget)) resume();
    }, { passive: true, signal });
    document.addEventListener('pointerup', () => {
      if (!document.getSelection()?.toString()) resume(true);
    }, { passive: true, signal });
    document.addEventListener('pointercancel', () => resume(true), { passive: true, signal });
    document.addEventListener('selectionchange', () => {
      if (!document.getSelection()?.toString()) resume(true);
    }, { passive: true, signal });

    const handlePreference = () => {
      if (reducedMotion.matches || !finePointer.matches) point(0, 0, false);
    };
    reducedMotion.addEventListener('change', handlePreference, { signal });
    finePointer.addEventListener('change', handlePreference, { signal });

    instances.set(scene, {
      controller,
      currentRaf: () => state.raf,
      resumeRaf: () => state.resumeRaf,
      motionTarget,
    });
  };

  const destroyScene = (scene) => {
    const instance = instances.get(scene);
    if (!instance) return;
    instance.controller.abort();
    const raf = instance.currentRaf();
    const resumeRaf = instance.resumeRaf();
    if (raf) cancelAnimationFrame(raf);
    if (resumeRaf) cancelAnimationFrame(resumeRaf);

    instance.motionTarget.classList.remove(
      'divi-powers-motion-3d-target',
      'divi-powers-motion-3d-self'
    );
    [
      '--dp-motion-rotate-x', '--dp-motion-rotate-y', '--dp-motion-scale',
      '--dp-motion-glare-x', '--dp-motion-glare-y', '--dp-motion-glare-opacity',
    ].forEach((property) => instance.motionTarget.style.removeProperty(property));
    instance.motionTarget.querySelectorAll(
      '.divi-powers-motion-3d-glare[data-divi-powers-motion-generated="1"]'
    ).forEach((glare) => glare.remove());
    scene.querySelectorAll('.divi-powers-motion-3d-layer').forEach((layer) => {
      layer.classList.remove('divi-powers-motion-3d-layer');
      layer.style.removeProperty('--dp-motion-depth');
    });
    scene.classList.remove('divi-powers-motion-3d-scene');
    scene.style.removeProperty('--dp-motion-perspective');
    instances.delete(scene);
  };

  const destroy = (root) => {
    const scenes = root.matches?.(sceneSelector)
      ? [root, ...root.querySelectorAll(sceneSelector)]
      : [...(root.querySelectorAll?.(sceneSelector) || [])];

    scenes.forEach(destroyScene);
  };

  const scan = (root = document) => {
    if (root.matches?.(sceneSelector)) setup(root);
    root.querySelectorAll?.(sceneSelector).forEach(setup);
  };

  const start = () => {
    scan();

    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if ('attributes' === mutation.type) {
          const changed = mutation.target;
          const scene = changed.matches?.(sceneSelector)
            ? changed
            : changed.closest?.(sceneSelector);
          if (scene) {
            destroyScene(scene);
            setup(scene);
          } else {
            destroyScene(changed);
          }
          return;
        }
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) scan(node);
        });
        mutation.removedNodes.forEach((node) => {
          if (node.nodeType === 1) destroy(node);
        });
      });
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'data-divi-powers-motion-3d',
        'data-divi-powers-motion-preset',
        'data-divi-powers-motion-mode',
        'data-divi-powers-motion-target',
        'data-divi-powers-motion-max-x',
        'data-divi-powers-motion-max-y',
        'data-divi-powers-motion-perspective',
        'data-divi-powers-motion-smoothing',
        'data-divi-powers-motion-reverse',
        'data-divi-powers-motion-scale',
        'data-divi-powers-motion-glare',
        'data-divi-powers-motion-glare-max',
        'data-divi-powers-motion-depth',
        'data-divi-powers-motion-reset',
      ],
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
