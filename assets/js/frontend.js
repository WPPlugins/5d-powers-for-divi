(function () {
  'use strict';

  const __ = window.wp?.i18n?.__ || ((text) => text);

  const STORAGE_PREFIX = 'divi-powers:dismiss:';
  const CONTENT_STORAGE_PREFIX = 'divi-powers:content-toggle:';
  const CONTENT_GROUP_STORAGE_PREFIX = 'divi-powers:content-group:';
  const AUTO_STORAGE_PREFIX = 'divi-powers:auto-trigger:';
  const modalStates = new WeakMap();
  const floatingStates = new WeakMap();
  const revealAnimationTimers = new WeakMap();
  const activeFloatingTargets = new Set();
  const triggerRecords = [];
  const contentToggleRecords = [];
  const contentToggleGroups = new Map();
  const contentGroupRecords = [];
  const contentGroups = new Map();
  const scrollNavRecords = [];
  const scrollNavGroups = new Map();
  const autoTriggerRecords = [];
  const powerTargetMap = new Map();
  let triggerDelegationInstalled = false;
  let contentToggleDelegationInstalled = false;
  let contentGroupDelegationInstalled = false;
  let scrollNavDelegationInstalled = false;
  let scrollNavFrame = 0;
  let portalRoot = null;
  let portalContentRoot = null;
  let floatingPortalRoot = null;
  let floatingPortalContentRoot = null;
  let activeModal = null;
  let inertRecords = [];
  let bodyLockRecord = null;

  const safeStorage = (type) => {
    try {
      const storage = 'session' === type ? window.sessionStorage : window.localStorage;
      const testKey = `${STORAGE_PREFIX}test`;
      storage.setItem(testKey, '1');
      storage.removeItem(testKey);
      return storage;
    } catch (error) {
      return null;
    }
  };

  const simpleHash = (value) => {
    let hash = 0;
    for (let index = 0; index < value.length; index += 1) {
      hash = ((hash << 5) - hash) + value.charCodeAt(index);
      hash |= 0;
    }
    return Math.abs(hash).toString(36);
  };

  const identityFor = (element, index) => {
    const pageIdentity = Array.from(document.body.classList)
      .find((className) => /^page-id-|^postid-/.test(className)) || location.pathname;

    if (element.id) {
      return `page:${pageIdentity}:id:${element.id}`;
    }

    const uniqueClass = Array.from(element.classList).find((className) => /_\d+$/.test(className));
    if (uniqueClass) {
      return `page:${pageIdentity}:class:${uniqueClass}`;
    }

    return `page:${pageIdentity}:index:${index}:${simpleHash(element.outerHTML.slice(0, 500))}`;
  };

  const storageKeyFor = (element, index) => {
    const shared = (element.dataset.diviPowersSharedDismissal || '').trim().toLowerCase();
    if (element.dataset.diviPowersPersistence !== 'page' && /^[a-z0-9_-]{1,80}$/.test(shared)) {
      return STORAGE_PREFIX + 'banner:' + shared;
    }
    return `${STORAGE_PREFIX}${simpleHash(identityFor(element, index))}`;
  };

  const readRecord = (storage, key) => {
    if (!storage) {
      return null;
    }

    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  };

  const isDismissed = (element, key) => {
    const persistence = element.dataset.diviPowersPersistence || 'session';

    if ('page' === persistence) {
      return false;
    }

    const storage = safeStorage('session' === persistence ? 'session' : 'local');
    const record = readRecord(storage, key);

    if (!record) {
      return false;
    }

    if (!record.expiresAt) {
      return true;
    }

    if (Date.now() < record.expiresAt) {
      return true;
    }

    try {
      storage.removeItem(key);
    } catch (error) {
      // Storage can become unavailable between reads; fail open.
    }

    return false;
  };

  const rememberDismissal = (element, key) => {
    const persistence = element.dataset.diviPowersPersistence || 'session';

    if ('page' === persistence) {
      return;
    }

    const storage = safeStorage('session' === persistence ? 'session' : 'local');
    if (!storage) {
      return;
    }

    const record = { dismissedAt: Date.now() };

    if ('days' === persistence) {
      const days = Math.max(1, Math.min(3650, parseInt(element.dataset.diviPowersDays || '7', 10) || 7));
      record.expiresAt = Date.now() + (days * 24 * 60 * 60 * 1000);
    }

    try {
      storage.setItem(key, JSON.stringify(record));
    } catch (error) {
      // A failed persistence write should never block dismissal.
    }
  };

  const closingNotices = new WeakMap();
  const dismissedNotices = new WeakSet();
  const setNoticeHidden = (element, hidden) => {
    if (hidden) dismissedNotices.add(element);
    else if (!dismissedNotices.delete(element)) return;
    if (!hidden && (element.dataset.diviPowersModal === '1' ||
        element.dataset.diviPowersFloating === '1' || element.dataset.diviPowersStartHidden === '1')) return;
    element.hidden = hidden;
    if (element.dataset.diviPowersTarget === '1') {
      element.setAttribute('aria-hidden', String(hidden));
      updateAllTriggerAria();
    }
  };
  const cancelNoticeClose = (element) => {
    if (closingNotices.has(element)) {
      window.clearTimeout(closingNotices.get(element));
      closingNotices.delete(element);
    }
    element.classList.remove('divi-powers-is-dismissing');
  };

  const hideDismissible = (element, immediate) => {
    cancelNoticeClose(element);
    if (immediate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setNoticeHidden(element, true);
      return;
    }

    element.classList.add('divi-powers-is-dismissing');
    closingNotices.set(element, window.setTimeout(() => {
      closingNotices.delete(element);
      setNoticeHidden(element, true);
      element.classList.remove('divi-powers-is-dismissing');
    }, 220));
  };

  const initializeDismissible = () => {
    const elements = document.querySelectorAll('[data-divi-powers-dismissible="1"]');
    const sharedNotices = new Map();
    elements.forEach((element, index) => {
      const key = storageKeyFor(element, index);
      const shared = key.startsWith(STORAGE_PREFIX + 'banner:');
      if (shared) {
        if (!sharedNotices.has(key)) sharedNotices.set(key, []);
        sharedNotices.get(key).push(element);
      }
      const button = element.querySelector(':scope > .divi-powers-dismiss-button')
        || element.querySelector('.divi-powers-dismiss-button');

      // Keep the listener even when a reset control can later reveal this notice.
      if (isDismissed(element, key)) hideDismissible(element, true);
      if (!button || button.closest('[data-divi-powers-dismissible="1"]') !== element) return;

      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        rememberDismissal(element, key);
        const copies = shared ? sharedNotices.get(key) : [element];
        copies.forEach((copy) => hideDismissible(copy, false));
      });
    });
    if (sharedNotices.size) {
      window.addEventListener('pageshow', (event) => {
        if (!event.persisted) return;
        sharedNotices.forEach((copies, key) => copies.forEach((element) => {
          cancelNoticeClose(element);
          setNoticeHidden(element, isDismissed(element, key));
        }));
      });
    }
  };

  const normalizeId = (value) => String(value || '').trim().toLowerCase();

  const INTERACTIVE_SELECTOR = [
    'a[href]',
    'button',
    'input:not([type="hidden"])',
    'select',
    'textarea',
    'label',
    'summary',
    '[role="button"]',
    '[role="link"]',
    '[contenteditable="true"]',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');

  const directInteractiveControl = (trigger) => {
    if (trigger.matches(INTERACTIVE_SELECTOR)) {
      return trigger;
    }

    // Divi Button and linked Image modules place their actual clickable control
    // directly inside the module wrapper. Never search all descendants here:
    // doing so would mistake a Button nested inside a powered Section for the
    // Section's own trigger control.
    return Array.from(trigger.children).find((child) => child.matches(INTERACTIVE_SELECTOR)) || null;
  };

  const clearStoragePrefix = (storage, prefix) => {
    if (!storage) {
      return 0;
    }

    const keys = [];

    try {
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (key && key.startsWith(prefix)) {
          keys.push(key);
        }
      }

      keys.forEach((key) => storage.removeItem(key));
    } catch (error) {
      return 0;
    }

    return keys.length;
  };

  const resetDismissedElements = () => {
    document.querySelectorAll('[data-divi-powers-rule-remember="on"]').forEach((target) => {
      const state = ruleState.get(target);
      if (state) state.dismissed = null;
    });
    const cleared = clearStoragePrefix(safeStorage('session'), STORAGE_PREFIX)
      + clearStoragePrefix(safeStorage('local'), STORAGE_PREFIX);
    document.querySelectorAll('[data-divi-powers-rule-remember="on"]').forEach((target) => ruleState.get(target)?.sync?.());
    let restored = 0;

    document.querySelectorAll('[data-divi-powers-dismissible="1"]').forEach((element) => {
      if (dismissedNotices.has(element) || closingNotices.has(element)) restored += 1;
      cancelNoticeClose(element);
      setNoticeHidden(element, false);
    });

    document.dispatchEvent(new CustomEvent('divi-powers:dismissals-reset', {
      detail: { cleared, restored },
    }));

    return { cleared, restored };
  };

  const initializeDismissReset = () => {
    document.querySelectorAll('[data-divi-powers-dismiss-reset="1"]').forEach((trigger) => {
      if ('1' === trigger.dataset.diviPowersDismissResetReady) {
        return;
      }

      trigger.dataset.diviPowersDismissResetReady = '1';
      const control = directInteractiveControl(trigger) || trigger;

      if (control === trigger && !trigger.matches(INTERACTIVE_SELECTOR)) {
        trigger.setAttribute('role', 'button');
        trigger.setAttribute('tabindex', '0');
      }

      const activate = (event) => {
        if (event) {
          event.preventDefault();
          event.stopPropagation();
        }

        const result = resetDismissedElements();
        trigger.dataset.diviPowersDismissResetComplete = '1';
        trigger.dataset.diviPowersDismissResetCount = String(result.restored);
      };

      control.addEventListener('click', activate);

      if (control === trigger && 'button' === trigger.getAttribute('role')) {
        trigger.addEventListener('keydown', (event) => {
          if ('Enter' === event.key || ' ' === event.key) {
            activate(event);
          }
        });
      }
    });
  };

  const ACTIVE_STYLE_TRANSFORMS = {
    none: 'none',
    lift: 'translateY(-2px)',
    scale: 'scale(1.03)',
    'lift-scale': 'translateY(-2px) scale(1.03)',
  };

  const applyConfiguredActiveStyle = (trigger, control) => {
    if ('1' !== trigger.dataset.diviPowersActiveStyle) {
      return;
    }

    const surface = control || trigger;
    const transformKey = trigger.dataset.diviPowersActiveTransform || 'none';
    surface.classList.add('divi-powers-active-style-control');
    surface.style.setProperty('--divi-powers-active-color', trigger.dataset.diviPowersActiveColor || '#ffffff');
    surface.style.setProperty('--divi-powers-active-background', trigger.dataset.diviPowersActiveBackground || '#8d5cff');
    surface.style.setProperty('--divi-powers-active-border-color', trigger.dataset.diviPowersActiveBorderColor || '#8d5cff');
    surface.style.setProperty('--divi-powers-active-border-width', `${Math.max(0, Math.min(20, parseInt(trigger.dataset.diviPowersActiveBorderWidth || '1', 10) || 0))}px`);
    surface.style.setProperty('--divi-powers-active-radius', `${Math.max(0, Math.min(200, parseInt(trigger.dataset.diviPowersActiveRadius || '12', 10) || 0))}px`);
    surface.style.setProperty('--divi-powers-active-shadow', trigger.dataset.diviPowersActiveShadow || '0 8px 22px rgba(141, 92, 255, 0.32)');
    surface.style.setProperty('--divi-powers-active-font-weight', trigger.dataset.diviPowersActiveFontWeight || '700');
    surface.style.setProperty('--divi-powers-active-transform', ACTIVE_STYLE_TRANSFORMS[transformKey] || 'none');
    surface.style.setProperty('--divi-powers-active-transition', `${Math.max(0, Math.min(2000, parseInt(trigger.dataset.diviPowersActiveTransition || '180', 10) || 0))}ms`);
  };

  const clickBelongsToTrigger = (origin, record) => {
    const { trigger, control } = record;
    const nestedInteractive = origin.closest(INTERACTIVE_SELECTOR);

    if (control !== trigger) {
      // A Divi Button/Image wrapper should activate only through its directly
      // owned link/button, not through unrelated descendants or wrapper space.
      return control.contains(origin);
    }

    // When an entire Section, Row, Column, or module is the trigger, nested
    // interactive controls retain their own behavior and must not bubble into
    // the ancestor Power. Clicking non-interactive space still activates it.
    if (nestedInteractive && nestedInteractive !== trigger) {
      return false;
    }

    return trigger === origin || trigger.contains(origin);
  };

  const ensureDomId = (target, index) => {
    if (target.id) {
      return target.id;
    }

    const powerId = normalizeId(target.dataset.diviPowersId) || 'target';
    let candidate = `divi-powers-${powerId}-${index + 1}`;
    let suffix = 2;

    while (document.getElementById(candidate)) {
      candidate = `divi-powers-${powerId}-${index + 1}-${suffix}`;
      suffix += 1;
    }

    target.id = candidate;
    return candidate;
  };

  const isReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isModalTarget = (target) => '1' === target.dataset.diviPowersModal;
  const isFloatingTarget = (target) => '1' === target.dataset.diviPowersFloating;
  const isTargetVisible = (target) => !target.hidden && 'true' !== target.getAttribute('aria-hidden');

  const dispatchTargetEvent = (target, name, detail = {}) => {
    target.dispatchEvent(new CustomEvent(name, {
      bubbles: true,
      detail: { target, ...detail },
    }));
  };

  const updateAllTriggerAria = () => {
    triggerRecords.forEach((record) => {
      const { control, targets } = record;
      const expanded = targets.some((target) => isTargetVisible(target));
      const tooltipTargets = targets.filter((target) => 'tooltip' === target.dataset.diviPowersFloatingKind);
      const controlledTargets = targets.filter((target) => 'tooltip' !== target.dataset.diviPowersFloatingKind);

      if (tooltipTargets.length) {
        const tooltipIds = tooltipTargets.map((target) => target.id);
        const describedBy = [record.originalDescribedBy, ...tooltipIds].filter(Boolean).join(' ');
        control.setAttribute('aria-describedby', describedBy);
      } else if (record.originalDescribedBy) {
        control.setAttribute('aria-describedby', record.originalDescribedBy);
      } else {
        control.removeAttribute('aria-describedby');
      }

      if (controlledTargets.length) {
        control.setAttribute('aria-controls', controlledTargets.map((target) => target.id).join(' '));
        control.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      } else {
        control.removeAttribute('aria-controls');
        control.removeAttribute('aria-expanded');
      }
    });
  };

  const scrollToShownTarget = (target) => {
    if (isModalTarget(target) || '1' !== target.dataset.diviPowersScrollOnShow) {
      return;
    }

    const configuredBehavior = target.dataset.diviPowersScrollBehavior || 'smooth';
    const behavior = isReducedMotion() || 'instant' === configuredBehavior ? 'auto' : 'smooth';
    const parsedOffset = parseInt(target.dataset.diviPowersScrollOffset || '0', 10);
    const offset = Math.max(0, Math.min(2000, Number.isFinite(parsedOffset) ? parsedOffset : 0));

    // Wait until the hidden attribute is removed and Divi/browser layout has
    // settled, then place the target below any configured sticky-header offset.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset);
        window.scrollTo({ top, behavior });
      });
    });
  };

  const clearTargetRevealAnimation = (target) => {
    target.classList.remove(
      'divi-powers-target-reveal-fade',
      'divi-powers-target-reveal-fade-slide'
    );

    const existingTimer = revealAnimationTimers.get(target);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      revealAnimationTimers.delete(target);
    }
  };

  const animateTarget = (target, transitionOverride = '') => {
    const transition = transitionOverride || target.dataset.diviPowersTransition || 'fade-slide';

    clearTargetRevealAnimation(target);

    if ('none' === transition || isReducedMotion() || isModalTarget(target)) {
      return;
    }

    const animationClass = 'fade' === transition
      ? 'divi-powers-target-reveal-fade'
      : 'divi-powers-target-reveal-fade-slide';

    const cleanup = (event = null) => {
      if (event && event.target !== target) {
        return;
      }

      target.removeEventListener('animationend', cleanup);
      target.removeEventListener('animationcancel', cleanup);
      clearTargetRevealAnimation(target);
    };

    target.addEventListener('animationend', cleanup);
    target.addEventListener('animationcancel', cleanup);

    void target.offsetWidth;
    target.classList.add(animationClass);

    // Safety fallback for browsers or interrupted transitions that do not
    // dispatch animationend. Removing the reveal class is important because
    // a retained transform creates a containing block for position:fixed
    // descendants, causing native Divi fixed elements to act like they are
    // positioned relative to the revealed panel.
    revealAnimationTimers.set(
      target,
      window.setTimeout(cleanup, 500)
    );
  };

  /**
   * Run Divi's own animation lifecycle after hidden content becomes visible.
   *
   * Divi initializes animated modules while the page loads. Modules inside a
   * closed presentation are not visible at that point, so Divi correctly
   * leaves them at their starting opacity. Once Divi Powers reveals the
   * target, give layout two frames to settle and then hand those modules back
   * to Divi's public frontend animation functions.
   */
  const activateDeferredDiviAnimations = (target) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const animated = [];
        if (target.matches?.('.et_animated:not(.et_had_animation)')) {
          animated.push(target);
        }
        target.querySelectorAll('.et_animated:not(.et_had_animation)').forEach((element) => {
          animated.push(element);
        });

        if (!animated.length) {
          return;
        }

        // Refresh Divi's responsive animation data and waypoint contexts now
        // that the target has dimensions and participates in layout.
        if ('function' === typeof window.et_process_animation_data) {
          try {
            window.et_process_animation_data(true);
          } catch (error) {
            // Continue with direct activation below. A third-party waypoint
            // failure must never leave the newly shown content invisible.
          }
        }

        if ('function' === typeof window.et_animate_element && 'function' === typeof window.jQuery) {
          animated.forEach((element) => {
            if (element.classList.contains('et_had_animation')) {
              return;
            }
            try {
              window.et_animate_element(window.jQuery(element));
            } catch (error) {
              element.classList.remove('et_animated');
              element.classList.add('et_had_animation');
              element.style.opacity = '';
            }
          });
          return;
        }

        // Defensive fallback for a changed or unavailable Divi animation API:
        // content visibility is more important than preserving entrance motion.
        animated.forEach((element) => {
          element.classList.remove('et_animated');
          element.classList.add('et_had_animation');
          element.style.opacity = '';
        });
      });
    });
  };

  const getPortalRoot = () => {
    if (portalRoot && portalRoot.isConnected) {
      return portalRoot;
    }

    portalRoot = document.createElement('div');
    portalRoot.className = 'divi-powers-modal-portal et-l--post';
    portalRoot.setAttribute('data-divi-powers-modal-portal', '1');
    portalContentRoot = document.createElement('div');
    portalContentRoot.className = 'et_builder_inner_content et_pb_pagebuilder_layout';
    portalContentRoot.setAttribute('data-divi-powers-modal-content-root', '1');
    portalRoot.appendChild(portalContentRoot);
    (document.getElementById('page-container') || document.body).appendChild(portalRoot);
    return portalRoot;
  };

  const getPortalContentRoot = () => {
    getPortalRoot();
    return portalContentRoot;
  };

  const getFloatingPortalRoot = () => {
    if (floatingPortalRoot && floatingPortalRoot.isConnected) {
      return floatingPortalRoot;
    }

    floatingPortalRoot = document.createElement('div');
    floatingPortalRoot.className = 'divi-powers-floating-portal et-l--post';
    floatingPortalRoot.setAttribute('data-divi-powers-floating-portal', '1');
    floatingPortalContentRoot = document.createElement('div');
    floatingPortalContentRoot.className = 'et_builder_inner_content et_pb_pagebuilder_layout';
    floatingPortalContentRoot.setAttribute('data-divi-powers-floating-content-root', '1');
    floatingPortalRoot.appendChild(floatingPortalContentRoot);
    (document.getElementById('page-container') || document.body).appendChild(floatingPortalRoot);
    return floatingPortalRoot;
  };

  const getFloatingPortalContentRoot = () => {
    getFloatingPortalRoot();
    return floatingPortalContentRoot;
  };

  const getFocusable = (target) => Array.from(target.querySelectorAll(
    'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, object, embed, [contenteditable="true"], [tabindex]:not([tabindex="-1"])'
  )).filter((element) => {
    const style = window.getComputedStyle(element);
    return 'none' !== style.display && 'hidden' !== style.visibility && !element.hidden;
  });

  const setBackgroundInert = (enabled) => {
    if (enabled) {
      if (inertRecords.length) {
        return;
      }

      const root = getPortalRoot();
      const host = root.parentElement || document.body;
      const backgroundElements = host === document.body
        ? Array.from(host.children).filter((element) => element !== root)
        : Array.from(document.body.children)
          .filter((element) => element !== host)
          .concat(Array.from(host.children).filter((element) => element !== root));

      inertRecords = backgroundElements
        .map((element) => ({
          element,
          hadInert: element.hasAttribute('inert'),
          inertValue: Boolean(element.inert),
          ariaHidden: element.getAttribute('aria-hidden'),
        }));

      inertRecords.forEach(({ element }) => {
        element.inert = true;
        element.setAttribute('inert', '');
        element.setAttribute('aria-hidden', 'true');
      });
      return;
    }

    inertRecords.forEach(({ element, hadInert, inertValue, ariaHidden }) => {
      if (!element.isConnected) {
        return;
      }

      element.inert = inertValue;
      if (!hadInert) {
        element.removeAttribute('inert');
      }

      if (null === ariaHidden) {
        element.removeAttribute('aria-hidden');
      } else {
        element.setAttribute('aria-hidden', ariaHidden);
      }
    });
    inertRecords = [];
  };

  const lockBodyScroll = () => {
    if (bodyLockRecord) {
      return;
    }

    const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    bodyLockRecord = {
      overflow: document.body.style.overflow,
      paddingRight: document.body.style.paddingRight,
    };

    document.body.classList.add('divi-powers-modal-open');
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      const currentPadding = parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }
  };

  const unlockBodyScroll = () => {
    if (!bodyLockRecord) {
      return;
    }

    document.body.classList.remove('divi-powers-modal-open');
    document.body.style.overflow = bodyLockRecord.overflow;
    document.body.style.paddingRight = bodyLockRecord.paddingRight;
    bodyLockRecord = null;
  };

  const ensureModalState = (target) => {
    if (modalStates.has(target)) {
      return modalStates.get(target);
    }

    if (!target.hasAttribute('role')) {
      target.setAttribute('role', 'dialog');
    }
    target.setAttribute('aria-modal', 'true');

    const root = getPortalContentRoot();
    const placeholder = document.createComment(`Divi Powers modal: ${target.dataset.diviPowersId || target.id || 'target'}`);
    if (target.parentNode) {
      target.parentNode.insertBefore(placeholder, target);
    }

    const backdrop = document.createElement('div');
    backdrop.className = 'divi-powers-modal-backdrop';
    backdrop.dataset.diviPowersModalAnimation = target.dataset.diviPowersModalAnimation || 'fade-scale';
    backdrop.dataset.diviPowersPresentation = target.dataset.diviPowersPresentation || 'modal';
    backdrop.hidden = true;
    backdrop.setAttribute('aria-hidden', 'true');

    const shell = document.createElement('div');
    shell.className = 'divi-powers-modal-shell';
    shell.dataset.diviPowersModalAnimation = target.dataset.diviPowersModalAnimation || 'fade-scale';
    shell.dataset.diviPowersPresentation = target.dataset.diviPowersPresentation || 'modal';
    shell.hidden = true;
    shell.appendChild(target);

    root.appendChild(backdrop);
    root.appendChild(shell);

    const state = {
      placeholder,
      backdrop,
      shell,
      lastFocused: null,
      closeTimer: null,
      open: false,
    };

    backdrop.addEventListener('click', () => {
      if ('1' === target.dataset.diviPowersModalCloseBackdrop) {
        closeModal(target, { restoreFocus: true });
      }
    });

    target.querySelectorAll('[data-divi-powers-modal-close="1"]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        closeModal(target, { restoreFocus: true });
      });
    });

    modalStates.set(target, state);
    return state;
  };

  const focusModal = (target) => {
    window.requestAnimationFrame(() => {
      const preferred = target.querySelector('[data-divi-powers-modal-close="1"]')
        || getFocusable(target)[0]
        || target;
      if (preferred && 'function' === typeof preferred.focus) {
        preferred.focus({ preventScroll: true });
      }
    });
  };

  const openModal = (target, sourceControl = null, immediate = false) => {
    if (activeModal && activeModal !== target) {
      closeModal(activeModal, { immediate: true, restoreFocus: false });
    }

    const state = ensureModalState(target);
    if (state.closeTimer) {
      window.clearTimeout(state.closeTimer);
      state.closeTimer = null;
    }

    state.lastFocused = sourceControl || document.activeElement;
    state.open = true;
    activeModal = target;

    target.hidden = false;
    target.setAttribute('aria-hidden', 'false');
    state.shell.hidden = false;
    state.backdrop.hidden = '1' !== target.dataset.diviPowersModalBackdrop;
    state.shell.classList.remove('is-closing');
    state.backdrop.classList.remove('is-closing');

    if ('1' === target.dataset.diviPowersModalLockScroll) {
      lockBodyScroll();
    }
    setBackgroundInert(true);

    const reveal = () => {
      state.shell.classList.add('is-open');
      if (!state.backdrop.hidden) {
        state.backdrop.classList.add('is-open');
      }
      activateDeferredDiviAnimations(target);
    };

    if (immediate || isReducedMotion() || 'none' === target.dataset.diviPowersModalAnimation) {
      reveal();
    } else {
      window.requestAnimationFrame(reveal);
    }

    focusModal(target);
    dispatchTargetEvent(target, 'divipowers:presentationopen', {
      sourceControl,
      presentation: target.dataset.diviPowersPresentation || 'modal',
    });
    dispatchTargetEvent(target, 'divipowers:modalopen', { sourceControl });
    dispatchTargetEvent(target, 'divipowers:targetshown', { sourceControl });
    updateAllTriggerAria();
  };

  const closeModal = (target, options = {}) => {
    const state = modalStates.get(target);
    const immediate = Boolean(options.immediate) || isReducedMotion()
      || 'none' === target.dataset.diviPowersModalAnimation;
    const restoreFocus = false !== options.restoreFocus;

    if (!state) {
      target.hidden = true;
      target.setAttribute('aria-hidden', 'true');
      updateAllTriggerAria();
      return;
    }

    if (state.closeTimer) {
      window.clearTimeout(state.closeTimer);
      state.closeTimer = null;
    }

    target.setAttribute('aria-hidden', 'true');
    state.shell.classList.remove('is-open');
    state.backdrop.classList.remove('is-open');
    state.shell.classList.add('is-closing');
    state.backdrop.classList.add('is-closing');

    const finish = () => {
      target.hidden = true;
      state.shell.hidden = true;
      state.backdrop.hidden = true;
      state.shell.classList.remove('is-closing');
      state.backdrop.classList.remove('is-closing');
      state.open = false;
      state.closeTimer = null;

      if (activeModal === target) {
        activeModal = null;
        setBackgroundInert(false);
        unlockBodyScroll();
      }

      if (restoreFocus && state.lastFocused && state.lastFocused.isConnected
        && 'function' === typeof state.lastFocused.focus) {
        state.lastFocused.focus({ preventScroll: true });
      }

      dispatchTargetEvent(target, 'divipowers:presentationclose', {
        presentation: target.dataset.diviPowersPresentation || 'modal',
      });
      dispatchTargetEvent(target, 'divipowers:modalclose');
      dispatchTargetEvent(target, 'divipowers:targethidden');
      updateAllTriggerAria();
    };

    if (immediate) {
      finish();
    } else {
      state.closeTimer = window.setTimeout(finish, 320);
    }
  };

  const oppositePlacement = (placement) => ({
    top: 'bottom', bottom: 'top', left: 'right', right: 'left',
  }[placement] || 'bottom');

  const clampNumber = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

  const floatingPlacementOrder = (preferred, triggerRect) => {
    const spaces = {
      top: triggerRect.top,
      bottom: window.innerHeight - triggerRect.bottom,
      left: triggerRect.left,
      right: window.innerWidth - triggerRect.right,
    };

    if ('auto' === preferred) {
      return Object.keys(spaces).sort((a, b) => spaces[b] - spaces[a]);
    }

    return [preferred, oppositePlacement(preferred), 'bottom', 'top', 'right', 'left']
      .filter((placement, index, all) => all.indexOf(placement) === index);
  };

  const floatingCoordinates = (placement, alignment, triggerRect, targetRect, offset) => {
    let left = triggerRect.left + ((triggerRect.width - targetRect.width) / 2);
    let top = triggerRect.bottom + offset;

    if ('top' === placement) {
      top = triggerRect.top - targetRect.height - offset;
    } else if ('left' === placement) {
      left = triggerRect.left - targetRect.width - offset;
      top = triggerRect.top + ((triggerRect.height - targetRect.height) / 2);
    } else if ('right' === placement) {
      left = triggerRect.right + offset;
      top = triggerRect.top + ((triggerRect.height - targetRect.height) / 2);
    }

    if (['top', 'bottom'].includes(placement)) {
      if ('start' === alignment) left = triggerRect.left;
      if ('end' === alignment) left = triggerRect.right - targetRect.width;
    } else {
      if ('start' === alignment) top = triggerRect.top;
      if ('end' === alignment) top = triggerRect.bottom - targetRect.height;
    }

    return { left, top };
  };

  const positionFloating = (target, sourceControl = null) => {
    const state = floatingStates.get(target);
    if (!state || target.hidden) return;

    const margin = 12;
    const fallbackRect = {
      left: window.innerWidth / 2,
      right: window.innerWidth / 2,
      top: window.innerHeight / 2,
      bottom: window.innerHeight / 2,
      width: 0,
      height: 0,
    };
    const anchor = sourceControl && sourceControl.isConnected ? sourceControl : state.sourceControl;
    const triggerRect = anchor && anchor.isConnected ? anchor.getBoundingClientRect() : fallbackRect;
    const preferred = target.dataset.diviPowersFloatingPlacement || 'auto';
    const alignment = target.dataset.diviPowersFloatingAlignment || 'center';
    const offset = clampNumber(parseInt(target.dataset.diviPowersFloatingOffset || '12', 10) || 0, 0, 100);

    target.style.visibility = 'hidden';
    target.style.left = '0px';
    target.style.top = '0px';
    const targetRect = target.getBoundingClientRect();
    const placements = floatingPlacementOrder(preferred, triggerRect);
    let chosen = placements[0] || 'bottom';
    let coords = floatingCoordinates(chosen, alignment, triggerRect, targetRect, offset);

    for (const placement of placements) {
      const candidate = floatingCoordinates(placement, alignment, triggerRect, targetRect, offset);
      const fits = candidate.left >= margin
        && candidate.top >= margin
        && candidate.left + targetRect.width <= window.innerWidth - margin
        && candidate.top + targetRect.height <= window.innerHeight - margin;
      if (fits) {
        chosen = placement;
        coords = candidate;
        break;
      }
    }

    const left = clampNumber(coords.left, margin, Math.max(margin, window.innerWidth - targetRect.width - margin));
    const top = clampNumber(coords.top, margin, Math.max(margin, window.innerHeight - targetRect.height - margin));
    const triggerCenterX = triggerRect.left + (triggerRect.width / 2);
    const triggerCenterY = triggerRect.top + (triggerRect.height / 2);
    const arrowLeft = clampNumber(triggerCenterX - left, 14, Math.max(14, targetRect.width - 14));
    const arrowTop = clampNumber(triggerCenterY - top, 14, Math.max(14, targetRect.height - 14));

    target.dataset.diviPowersFloatingResolvedPlacement = chosen;
    target.style.left = `${Math.round(left)}px`;
    target.style.top = `${Math.round(top)}px`;
    target.style.setProperty('--divi-powers-floating-arrow-left', `${Math.round(arrowLeft)}px`);
    target.style.setProperty('--divi-powers-floating-arrow-top', `${Math.round(arrowTop)}px`);
    target.style.visibility = 'visible';
  };

  const clearFloatingTimers = (state) => {
    if (state.openTimer) window.clearTimeout(state.openTimer);
    if (state.closeTimer) window.clearTimeout(state.closeTimer);
    state.openTimer = null;
    state.closeTimer = null;
  };

  const ensureFloatingState = (target) => {
    if (floatingStates.has(target)) return floatingStates.get(target);

    const placeholder = document.createComment(`Divi Powers floating: ${target.dataset.diviPowersId || target.id || 'target'}`);
    if (target.parentNode) target.parentNode.insertBefore(placeholder, target);
    getFloatingPortalContentRoot().appendChild(target);

    const state = {
      placeholder,
      sourceControl: null,
      sourceTrigger: null,
      openTimer: null,
      closeTimer: null,
      open: false,
      pointerInside: false,
      focusInside: false,
      reposition: null,
    };

    state.reposition = () => {
      if (state.open) positionFloating(target, state.sourceControl);
    };

    target.addEventListener('pointerenter', () => {
      state.pointerInside = true;
      if ('1' === target.dataset.diviPowersFloatingHoverContent && state.closeTimer) {
        window.clearTimeout(state.closeTimer);
        state.closeTimer = null;
      }
    });
    target.addEventListener('pointerleave', () => {
      state.pointerInside = false;
      if ('1' === target.dataset.diviPowersFloatingHoverContent) {
        scheduleCloseFloating(target, { restoreFocus: false });
      }
    });
    target.addEventListener('focusin', () => {
      state.focusInside = true;
      if (state.closeTimer) {
        window.clearTimeout(state.closeTimer);
        state.closeTimer = null;
      }
    });
    target.addEventListener('focusout', (event) => {
      state.focusInside = target.contains(event.relatedTarget);
      if (!state.focusInside && '1' === target.dataset.diviPowersFloatingHoverContent) {
        scheduleCloseFloating(target, { restoreFocus: false });
      }
    });
    target.querySelectorAll('[data-divi-powers-floating-close="1"]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        closeFloating(target, { restoreFocus: true });
      });
    });

    floatingStates.set(target, state);
    return state;
  };

  const openFloating = (target, sourceControl = null, sourceTrigger = null, immediate = false) => {
    const state = ensureFloatingState(target);
    clearFloatingTimers(state);

    activeFloatingTargets.forEach((other) => {
      if (other !== target) closeFloating(other, { immediate: true, restoreFocus: false });
    });

    state.sourceControl = sourceControl || state.sourceControl;
    state.sourceTrigger = sourceTrigger || state.sourceTrigger;
    state.open = true;
    activeFloatingTargets.add(target);

    target.style.setProperty('--divi-powers-floating-max-width', `${target.dataset.diviPowersFloatingMaxWidth || 320}px`);
    target.hidden = false;
    target.setAttribute('aria-hidden', 'false');
    target.classList.remove('is-closing');
    positionFloating(target, state.sourceControl);

    const reveal = () => {
      positionFloating(target, state.sourceControl);
      target.classList.add('is-open');
      activateDeferredDiviAnimations(target);
    };
    if (immediate || isReducedMotion()) reveal();
    else window.requestAnimationFrame(reveal);

    window.addEventListener('resize', state.reposition, { passive: true });
    window.addEventListener('scroll', state.reposition, { passive: true, capture: true });

    dispatchTargetEvent(target, 'divipowers:presentationopen', {
      sourceControl: state.sourceControl,
      presentation: target.dataset.diviPowersFloatingKind || 'popover',
    });
    dispatchTargetEvent(target, 'divipowers:floatingopen', { sourceControl: state.sourceControl });
    dispatchTargetEvent(target, 'divipowers:targetshown', { sourceControl: state.sourceControl });
    updateAllTriggerAria();
  };

  const closeFloating = (target, options = {}) => {
    const state = floatingStates.get(target);
    if (!state) {
      target.hidden = true;
      target.setAttribute('aria-hidden', 'true');
      return;
    }

    clearFloatingTimers(state);
    const immediate = Boolean(options.immediate) || isReducedMotion();
    const restoreFocus = Boolean(options.restoreFocus);
    target.classList.remove('is-open');
    target.classList.add('is-closing');

    const finish = () => {
      target.hidden = true;
      target.setAttribute('aria-hidden', 'true');
      target.classList.remove('is-closing');
      target.style.visibility = '';
      state.open = false;
      activeFloatingTargets.delete(target);
      window.removeEventListener('resize', state.reposition);
      window.removeEventListener('scroll', state.reposition, true);

      if (restoreFocus && state.sourceControl && state.sourceControl.isConnected
        && 'function' === typeof state.sourceControl.focus) {
        state.sourceControl.focus({ preventScroll: true });
      }

      dispatchTargetEvent(target, 'divipowers:presentationclose', {
        presentation: target.dataset.diviPowersFloatingKind || 'popover',
      });
      dispatchTargetEvent(target, 'divipowers:floatingclose');
      dispatchTargetEvent(target, 'divipowers:targethidden');
      updateAllTriggerAria();
    };

    if (immediate) finish();
    else state.closeTimer = window.setTimeout(finish, 180);
  };

  const scheduleOpenFloating = (target, sourceControl, sourceTrigger) => {
    const state = ensureFloatingState(target);
    if (state.closeTimer) window.clearTimeout(state.closeTimer);
    if (state.open) {
      state.sourceControl = sourceControl || state.sourceControl;
      state.sourceTrigger = sourceTrigger || state.sourceTrigger;
      positionFloating(target, state.sourceControl);
      return;
    }

    if (state.openTimer) window.clearTimeout(state.openTimer);
    const delay = clampNumber(parseInt(target.dataset.diviPowersFloatingOpenDelay || '120', 10) || 0, 0, 5000);
    state.openTimer = window.setTimeout(() => {
      state.openTimer = null;
      openFloating(target, sourceControl, sourceTrigger);
    }, delay);
  };

  const scheduleCloseFloating = (target, options = {}) => {
    const state = floatingStates.get(target);
    if (!state) return;
    if (state.openTimer) {
      window.clearTimeout(state.openTimer);
      state.openTimer = null;
    }
    if (state.pointerInside || state.focusInside) return;
    if (state.closeTimer) window.clearTimeout(state.closeTimer);
    const delay = clampNumber(parseInt(target.dataset.diviPowersFloatingCloseDelay || '160', 10) || 0, 0, 5000);
    state.closeTimer = window.setTimeout(() => {
      state.closeTimer = null;
      if (state.pointerInside || state.focusInside) return;
      closeFloating(target, options);
    }, delay);
  };

  const showTarget = (target, sourceControl = null, transitionOverride = '', shouldScroll = true, sourceTrigger = null) => {
    if (ruleBlocked(target, true)) return;
    if (isFloatingTarget(target)) {
      openFloating(target, sourceControl, sourceTrigger);
      return;
    }

    if (isModalTarget(target)) {
      openModal(target, sourceControl);
      return;
    }

    target.hidden = false;
    target.setAttribute('aria-hidden', 'false');
    animateTarget(target, transitionOverride);
    activateDeferredDiviAnimations(target);
    if (shouldScroll) {
      scrollToShownTarget(target);
    }
    dispatchTargetEvent(target, 'divipowers:targetshown', { sourceControl });
    updateAllTriggerAria();
  };

  const hideTarget = (target, sourceControl = null) => {
    if (isFloatingTarget(target)) {
      closeFloating(target, { restoreFocus: false });
      return;
    }

    if (isModalTarget(target)) {
      closeModal(target, { restoreFocus: true, sourceControl });
      return;
    }

    clearTargetRevealAnimation(target);
    target.hidden = true;
    target.setAttribute('aria-hidden', 'true');
    dispatchTargetEvent(target, 'divipowers:targethidden', { sourceControl });
    updateAllTriggerAria();
  };

  const contentToggleStorageKey = (group) => {
    const pageIdentity = Array.from(document.body.classList)
      .find((className) => /^page-id-|^postid-/.test(className)) || location.pathname;
    return `${CONTENT_STORAGE_PREFIX}${simpleHash(`${pageIdentity}:${group.targetAId}:${group.targetBId}`)}`;
  };

  const readContentToggleState = (group) => {
    if ('page' === group.remember) {
      return null;
    }

    const storage = safeStorage('session' === group.remember ? 'session' : 'local');
    if (!storage) {
      return null;
    }

    try {
      const state = storage.getItem(contentToggleStorageKey(group));
      return ['a', 'b'].includes(state) ? state : null;
    } catch (error) {
      return null;
    }
  };

  const rememberContentToggleState = (group, state) => {
    if ('page' === group.remember) {
      return;
    }

    const storage = safeStorage('session' === group.remember ? 'session' : 'local');
    if (!storage) {
      return;
    }

    try {
      storage.setItem(contentToggleStorageKey(group), state);
    } catch (error) {
      // Selection persistence should never block the content switch.
    }
  };

  const textNodesFor = (control) => {
    const nodes = [];
    const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();

    while (node) {
      if (String(node.nodeValue || '').trim()) {
        nodes.push(node);
      }
      node = walker.nextNode();
    }

    return nodes;
  };

  const updateContentToggleLabel = (record, state) => {
    const configured = 'a' === state ? record.labelA : record.labelB;
    const label = configured || record.originalLabel;
    if (!label) {
      return;
    }

    const nodes = textNodesFor(record.control);
    if (!nodes.length) {
      record.control.appendChild(document.createTextNode(label));
      return;
    }

    nodes[0].nodeValue = label;
    nodes.slice(1).forEach((node) => {
      node.nodeValue = '';
    });
  };

  const updateContentToggleControl = (record, state) => {
    const active = record.activeState === state;
    record.toggle.dataset.diviPowersContentState = state;
    record.toggle.classList.toggle('divi-powers-content-toggle--a', 'a' === state);
    record.toggle.classList.toggle('divi-powers-content-toggle--b', 'b' === state);
    record.toggle.classList.toggle('is-active', active);
    record.control.classList.toggle('is-active', active);
    record.control.setAttribute('aria-pressed', active ? 'true' : 'false');
    record.control.setAttribute(
      'aria-controls',
      [...record.group.targetsA, ...record.group.targetsB].map((target) => target.id).join(' ')
    );
    updateContentToggleLabel(record, state);
  };

  const applyContentToggleState = (group, requestedState, options = {}) => {
    const state = 'b' === requestedState ? 'b' : 'a';
    const sourceControl = options.sourceControl || null;
    const transition = options.transition || group.transition;
    const initial = Boolean(options.initial);
    const activeTargets = 'a' === state ? group.targetsA : group.targetsB;
    const inactiveTargets = 'a' === state ? group.targetsB : group.targetsA;

    group.state = state;

    inactiveTargets.forEach((target) => {
      if (initial) {
        target.hidden = true;
        target.setAttribute('aria-hidden', 'true');
      } else {
        hideTarget(target, sourceControl);
      }
    });

    activeTargets.forEach((target) => {
      if (initial) {
        target.hidden = false;
        target.setAttribute('aria-hidden', 'false');
      } else {
        showTarget(target, sourceControl, transition, false);
      }
    });

    group.records.forEach((record) => updateContentToggleControl(record, state));

    if (options.persist) {
      rememberContentToggleState(group, state);
    }

    group.records.forEach((record) => {
      record.toggle.dispatchEvent(new CustomEvent('divipowers:contenttogglechange', {
        bubbles: true,
        detail: {
          state,
          contentA: group.targetAId,
          contentB: group.targetBId,
          sourceControl,
        },
      }));
    });

    updateAllTriggerAria();
  };

  const initializeContentToggle = () => {
    contentToggleRecords.length = 0;
    contentToggleGroups.clear();

    const toggles = document.querySelectorAll(
      '[data-divi-powers-content-toggle="1"][data-divi-powers-content-a][data-divi-powers-content-b]'
    );

    toggles.forEach((toggle) => {
      const targetAId = normalizeId(toggle.dataset.diviPowersContentA);
      const targetBId = normalizeId(toggle.dataset.diviPowersContentB);
      if (!targetAId || !targetBId || targetAId === targetBId) {
        return;
      }

      const groupKey = `${targetAId}|${targetBId}`;
      let group = contentToggleGroups.get(groupKey);

      if (!group) {
        group = {
          key: groupKey,
          targetAId,
          targetBId,
          targetsA: (powerTargetMap.get(targetAId) || []).filter((target) => !isModalTarget(target)),
          targetsB: (powerTargetMap.get(targetBId) || []).filter((target) => !isModalTarget(target)),
          defaultState: 'b' === toggle.dataset.diviPowersContentDefault ? 'b' : 'a',
          transition: ['none', 'fade', 'fade-slide'].includes(toggle.dataset.diviPowersContentTransition)
            ? toggle.dataset.diviPowersContentTransition
            : 'fade',
          remember: ['page', 'session', 'forever'].includes(toggle.dataset.diviPowersContentRemember)
            ? toggle.dataset.diviPowersContentRemember
            : 'page',
          records: [],
          state: 'a',
        };
        contentToggleGroups.set(groupKey, group);
      }

      const control = directInteractiveControl(toggle) || toggle;
      applyConfiguredActiveStyle(toggle, control);
      if (control === toggle && !toggle.matches(INTERACTIVE_SELECTOR)) {
        toggle.setAttribute('role', 'button');
        toggle.setAttribute('tabindex', '0');
      }

      const record = {
        toggle,
        control,
        group,
        transition: ['none', 'fade', 'fade-slide'].includes(toggle.dataset.diviPowersContentTransition)
          ? toggle.dataset.diviPowersContentTransition
          : group.transition,
        activeState: 'a' === toggle.dataset.diviPowersContentActiveState ? 'a' : 'b',
        labelA: toggle.dataset.diviPowersContentLabelA || '',
        labelB: toggle.dataset.diviPowersContentLabelB || '',
        originalLabel: String(control.textContent || '').trim(),
      };

      group.records.push(record);
      contentToggleRecords.push(record);

      if (control === toggle && 'button' === toggle.getAttribute('role')) {
        toggle.addEventListener('keydown', (event) => {
          if ('Enter' !== event.key && ' ' !== event.key) {
            return;
          }

          event.preventDefault();
          const nextState = 'a' === group.state ? 'b' : 'a';
          applyContentToggleState(group, nextState, {
            sourceControl: control,
            transition: record.transition,
            persist: true,
          });
        });
      }
    });

    contentToggleGroups.forEach((group) => {
      const initialState = readContentToggleState(group) || group.defaultState;
      applyContentToggleState(group, initialState, { initial: true });
    });

    if (!contentToggleDelegationInstalled) {
      document.addEventListener('click', (event) => {
        const origin = event.target instanceof Element ? event.target : null;
        const toggle = origin?.closest('[data-divi-powers-content-toggle="1"]');
        if (!toggle) {
          return;
        }

        const record = contentToggleRecords.find((item) => item.toggle === toggle);
        if (!record || !clickBelongsToTrigger(origin, {
          trigger: record.toggle,
          control: record.control,
        })) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        if ('function' === typeof event.stopImmediatePropagation) {
          event.stopImmediatePropagation();
        }

        const nextState = 'a' === record.group.state ? 'b' : 'a';
        applyContentToggleState(record.group, nextState, {
          sourceControl: record.control,
          transition: record.transition,
          persist: true,
        });
      }, true);
      contentToggleDelegationInstalled = true;
    }
  };


  const contentGroupStorageKey = (group) => {
    const identity = Array.from(document.body.classList)
      .find((className) => /^page-id-|^postid-/.test(className)) || location.pathname;
    return `${CONTENT_GROUP_STORAGE_PREFIX}${simpleHash(`${identity}:${group.id}`)}`;
  };

  const readContentGroupState = (group) => {
    if ('page' === group.remember) return null;
    const storage = safeStorage('session' === group.remember ? 'session' : 'local');
    if (!storage) return null;
    try {
      const state = normalizeId(storage.getItem(contentGroupStorageKey(group)) || '');
      return group.targetIds.includes(state) ? state : null;
    } catch (error) {
      return null;
    }
  };

  const rememberContentGroupState = (group, targetId) => {
    if ('page' === group.remember) return;
    const storage = safeStorage('session' === group.remember ? 'session' : 'local');
    if (!storage) return;
    try {
      storage.setItem(contentGroupStorageKey(group), targetId);
    } catch (error) {
      // Persistence must never block panel navigation.
    }
  };

  const contentGroupLabelFor = (group, targetId) => {
    const record = group.records.find((item) => item.action === 'activate' && item.targetId === targetId);
    return record ? String(record.control.textContent || '').trim() : targetId;
  };

  const updateContentGroupProgress = (group) => {
    if (!group.progressElement) return;
    const index = Math.max(0, group.targetIds.indexOf(group.state));
    const label = contentGroupLabelFor(group, group.state);
    group.progressElement.textContent = group.progressLabel
      .split('{current}').join(String(index + 1))
      .split('{total}').join(String(group.targetIds.length))
      .split('{label}').join(label);
  };

  const updateContentGroupRecord = (record, state) => {
    const active = record.action === 'activate' && record.targetId === state;
    record.trigger.classList.toggle('is-active', active);
    record.control.classList.toggle('is-active', active);
    record.trigger.dataset.diviPowersContentGroupState = state;
    record.control.setAttribute('aria-pressed', active ? 'true' : 'false');

    const controlled = record.action === 'activate'
      ? (record.group.targets.get(record.targetId) || []).map((target) => target.id)
      : Array.from(record.group.targets.values()).flat().map((target) => target.id);
    record.control.setAttribute('aria-controls', controlled.join(' '));

    if (record.action === 'previous' || record.action === 'next') {
      const index = record.group.targetIds.indexOf(state);
      const atStart = index <= 0;
      const atEnd = index >= record.group.targetIds.length - 1;
      const disabled = 'on' !== record.group.loop
        && (('previous' === record.action && atStart) || ('next' === record.action && atEnd));
      record.control.setAttribute('aria-disabled', disabled ? 'true' : 'false');
      record.trigger.classList.toggle('is-disabled', disabled);
    }
  };

  const contentGroupAdjacentTarget = (group, direction) => {
    const currentIndex = Math.max(0, group.targetIds.indexOf(group.state));
    let nextIndex = currentIndex + direction;
    if ('on' === group.loop) {
      nextIndex = (nextIndex + group.targetIds.length) % group.targetIds.length;
    } else {
      nextIndex = Math.max(0, Math.min(group.targetIds.length - 1, nextIndex));
    }
    return group.targetIds[nextIndex] || group.state;
  };

  const syncContentGroupHash = (group, targetId) => {
    if ('on' !== group.hash || !window.history?.replaceState) return;
    const nextHash = `#${encodeURIComponent(targetId)}`;
    if (location.hash === nextHash) return;
    history.replaceState(null, '', `${location.pathname}${location.search}${nextHash}`);
  };

  const applyContentGroupState = (group, requestedTargetId, options = {}) => {
    const targetId = normalizeId(requestedTargetId);
    if (!targetId || !group.targetIds.includes(targetId)) return;

    const sourceControl = options.sourceControl || null;
    const initial = Boolean(options.initial);
    group.state = targetId;

    group.targets.forEach((targets, id) => {
      const active = id === targetId;
      targets.forEach((target) => {
        target.classList.add('divi-powers-content-group-panel');
        target.dataset.diviPowersContentGroupPanel = group.id;
        target.dataset.diviPowersContentGroupActive = active ? '1' : '0';
        target.setAttribute('role', 'region');
        if (active) {
          if (initial) {
            target.hidden = false;
            target.setAttribute('aria-hidden', 'false');
          } else {
            showTarget(target, sourceControl, group.transition, false);
          }
        } else if (initial) {
          target.hidden = true;
          target.setAttribute('aria-hidden', 'true');
        } else {
          hideTarget(target, sourceControl);
        }
      });
    });

    group.records.forEach((record) => updateContentGroupRecord(record, targetId));
    updateContentGroupProgress(group);

    if (options.persist) rememberContentGroupState(group, targetId);
    if (options.updateHash) syncContentGroupHash(group, targetId);

    if (!initial && 'on' === group.focus && options.focusPanel) {
      const panel = (group.targets.get(targetId) || [])[0];
      if (panel) {
        if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1');
        window.requestAnimationFrame(() => panel.focus({ preventScroll: false }));
      }
    }

    const detail = {
      groupId: group.id,
      targetId,
      index: group.targetIds.indexOf(targetId),
      total: group.targetIds.length,
      sourceControl,
    };
    group.records.forEach((record) => record.trigger.dispatchEvent(new CustomEvent(
      'divipowers:contentgroupchange', { bubbles: true, detail }
    )));
    updateAllTriggerAria();
  };

  const activateContentGroupRecord = (record, event = null, options = {}) => {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
      if ('function' === typeof event.stopImmediatePropagation) event.stopImmediatePropagation();
    }

    let targetId = record.targetId;
    if ('previous' === record.action) targetId = contentGroupAdjacentTarget(record.group, -1);
    if ('next' === record.action) targetId = contentGroupAdjacentTarget(record.group, 1);

    applyContentGroupState(record.group, targetId, {
      sourceControl: record.control,
      persist: true,
      updateHash: true,
      focusPanel: Boolean(options.focusPanel),
    });
  };

  const initializeContentGroups = () => {
    contentGroupRecords.length = 0;
    contentGroups.clear();

    document.querySelectorAll(
      '[data-divi-powers-content-group="1"][data-divi-powers-content-group-id]'
    ).forEach((trigger) => {
      const groupId = normalizeId(trigger.dataset.diviPowersContentGroupId);
      const action = ['activate', 'previous', 'next'].includes(trigger.dataset.diviPowersContentGroupAction)
        ? trigger.dataset.diviPowersContentGroupAction : 'activate';
      const targetId = normalizeId(trigger.dataset.diviPowersContentGroupTarget || '');
      if (!groupId || ('activate' === action && !targetId)) return;

      let group = contentGroups.get(groupId);
      if (!group) {
        group = {
          id: groupId,
          records: [],
          targetIds: [],
          targets: new Map(),
          defaultTarget: '',
          state: '',
          transition: ['none', 'fade', 'fade-slide'].includes(trigger.dataset.diviPowersContentGroupTransition)
            ? trigger.dataset.diviPowersContentGroupTransition : 'fade',
          remember: ['page', 'session', 'forever'].includes(trigger.dataset.diviPowersContentGroupRemember)
            ? trigger.dataset.diviPowersContentGroupRemember : 'page',
          hash: 'on' === trigger.dataset.diviPowersContentGroupHash ? 'on' : 'off',
          focus: 'on' === trigger.dataset.diviPowersContentGroupFocus ? 'on' : 'off',
          loop: 'on' === trigger.dataset.diviPowersContentGroupLoop ? 'on' : 'off',
          progress: 'on' === trigger.dataset.diviPowersContentGroupProgress ? 'on' : 'off',
          progressLabel: trigger.dataset.diviPowersContentGroupProgressLabel
            || __('Step {current} of {total}', '5d-powers-for-divi'),
          progressElement: null,
          hasExplicitDefault: false,
        };
        contentGroups.set(groupId, group);
      }

      const control = directInteractiveControl(trigger) || trigger;
      applyConfiguredActiveStyle(trigger, control);
      if (control === trigger && !trigger.matches(INTERACTIVE_SELECTOR)) {
        trigger.setAttribute('role', 'button');
        trigger.setAttribute('tabindex', '0');
      }
      ensureDomId(control, contentGroupRecords.length + 3000);

      const record = { trigger, control, group, action, targetId };
      group.records.push(record);
      contentGroupRecords.push(record);

      if ('activate' === action && !group.targetIds.includes(targetId)) {
        const targets = (powerTargetMap.get(targetId) || [])
          .filter((target) => !isModalTarget(target) && !isFloatingTarget(target));
        if (targets.length) {
          group.targetIds.push(targetId);
          group.targets.set(targetId, targets);
          if (!group.defaultTarget) {
            group.defaultTarget = targetId;
          }
          if ('on' === trigger.dataset.diviPowersContentGroupDefault && !group.hasExplicitDefault) {
            group.defaultTarget = targetId;
            group.hasExplicitDefault = true;
          }
        }
      }

      trigger.addEventListener('keydown', (event) => {
        if ('Enter' === event.key || ' ' === event.key) {
          activateContentGroupRecord(record, event, { focusPanel: true });
          return;
        }

        if ('activate' !== record.action || !['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          return;
        }

        event.preventDefault();
        const activateRecords = group.records.filter((item) => item.action === 'activate');
        const currentIndex = Math.max(0, activateRecords.indexOf(record));
        let nextIndex = currentIndex;
        if ('Home' === event.key) nextIndex = 0;
        else if ('End' === event.key) nextIndex = activateRecords.length - 1;
        else if (['ArrowRight', 'ArrowDown'].includes(event.key)) nextIndex = currentIndex + 1;
        else nextIndex = currentIndex - 1;

        if ('on' === group.loop) nextIndex = (nextIndex + activateRecords.length) % activateRecords.length;
        else nextIndex = Math.max(0, Math.min(activateRecords.length - 1, nextIndex));

        const nextRecord = activateRecords[nextIndex];
        if (nextRecord) {
          nextRecord.control.focus();
          activateContentGroupRecord(nextRecord, null, { focusPanel: false });
        }
      });
    });

    contentGroups.forEach((group) => {
      if (!group.targetIds.length) return;

      if ('on' === group.progress) {
        const firstPanel = (group.targets.get(group.targetIds[0]) || [])[0];
        if (firstPanel?.parentNode) {
          const progress = document.createElement('div');
          progress.className = 'divi-powers-content-group-progress';
          progress.setAttribute('role', 'status');
          progress.setAttribute('aria-live', 'polite');
          progress.dataset.diviPowersContentGroupProgressFor = group.id;
          firstPanel.parentNode.insertBefore(progress, firstPanel);
          group.progressElement = progress;
        }
      }

      let initialTarget = null;
      if ('on' === group.hash && location.hash) {
        try {
          const hashTarget = normalizeId(decodeURIComponent(location.hash.slice(1)));
          if (group.targetIds.includes(hashTarget)) initialTarget = hashTarget;
        } catch (error) {
          // Ignore malformed hashes.
        }
      }
      initialTarget = initialTarget || readContentGroupState(group) || group.defaultTarget || group.targetIds[0];
      applyContentGroupState(group, initialTarget, { initial: true });
    });

    if (!contentGroupDelegationInstalled) {
      document.addEventListener('click', (event) => {
        const origin = event.target instanceof Element ? event.target : null;
        const trigger = origin?.closest('[data-divi-powers-content-group="1"]');
        if (!trigger) return;
        const record = contentGroupRecords.find((item) => item.trigger === trigger);
        if (!record || !clickBelongsToTrigger(origin, { trigger: record.trigger, control: record.control })) return;
        activateContentGroupRecord(record, event, { focusPanel: 'on' === record.group.focus });
      }, true);
      contentGroupDelegationInstalled = true;
    }

    if (!document.documentElement.dataset.diviPowersContentGroupHashListener) {
      document.documentElement.dataset.diviPowersContentGroupHashListener = '1';
      window.addEventListener('hashchange', () => {
        let hashTarget = '';
        try { hashTarget = normalizeId(decodeURIComponent(location.hash.slice(1))); } catch (error) { return; }
        contentGroups.forEach((group) => {
          if ('on' === group.hash && group.targetIds.includes(hashTarget)) {
            applyContentGroupState(group, hashTarget, { persist: true, focusPanel: false });
          }
        });
      });
    }
  };

 

  const scrollNavLabelFor = (group, targetId) => {
    const record = group.records.find((item) => item.action === 'activate' && item.targetId === targetId);
    return record ? String(record.control.textContent || '').trim() : targetId;
  };

  const updateScrollNavRecord = (record, state) => {
    const active = record.action === 'activate' && record.targetId === state;
    record.trigger.classList.toggle('is-active', active);
    record.control.classList.toggle('is-active', active);
    record.trigger.dataset.diviPowersScrollNavState = state;

    if (active) record.control.setAttribute('aria-current', 'location');
    else record.control.removeAttribute('aria-current');

    const controlled = record.action === 'activate'
      ? [record.group.targets.get(record.targetId)].filter(Boolean)
      : Array.from(record.group.targets.values());
    record.control.setAttribute('aria-controls', controlled.map((target) => target.id).join(' '));

    if (record.action === 'previous' || record.action === 'next') {
      const index = Math.max(0, record.group.targetIds.indexOf(state));
      const disabled = ('previous' === record.action && index <= 0)
        || ('next' === record.action && index >= record.group.targetIds.length - 1);
      record.control.setAttribute('aria-disabled', disabled ? 'true' : 'false');
      record.trigger.classList.toggle('is-disabled', disabled);
    }
  };

  const scrollNavDocumentTop = (element) => element.getBoundingClientRect().top + window.scrollY;

  const scrollNavProgressRatio = (group) => {
    const first = group.targets.get(group.targetIds[0]);
    const last = group.targets.get(group.targetIds[group.targetIds.length - 1]);
    if (!first || !last) return 0;

    const start = scrollNavDocumentTop(first);
    const end = scrollNavDocumentTop(last) + Math.max(last.getBoundingClientRect().height, last.offsetHeight || 0);
    const marker = window.scrollY + Math.max(0, group.offset);
    const span = Math.max(1, end - start);
    return Math.max(0, Math.min(1, (marker - start) / span));
  };

  const updateScrollNavProgress = (group) => {
    if (!group.progressElement) return;

    const index = Math.max(0, group.targetIds.indexOf(group.state));
    const label = scrollNavLabelFor(group, group.state);
    if (group.progressText) {
      group.progressText.textContent = group.progressLabel
        .split('{current}').join(String(index + 1))
        .split('{total}').join(String(group.targetIds.length))
        .split('{label}').join(label);
    }

    const ratio = scrollNavProgressRatio(group);
    group.progressElement.style.setProperty('--divi-powers-scroll-progress', String(ratio));
    if (group.progressFill) {
      group.progressFill.style.width = `${Math.round(ratio * 10000) / 100}%`;
    }
  };

  const syncScrollNavHash = (group, targetId) => {
    if ('on' !== group.hash || !window.history?.replaceState) return;
    const nextHash = `#${encodeURIComponent(targetId)}`;
    if (location.hash === nextHash) return;
    history.replaceState(null, '', `${location.pathname}${location.search}${nextHash}`);
  };

  const applyScrollNavState = (group, requestedTargetId, options = {}) => {
    const targetId = normalizeId(requestedTargetId);
    if (!targetId || !group.targetIds.includes(targetId)) return;

    const changed = group.state !== targetId;
    group.state = targetId;
    group.records.forEach((record) => updateScrollNavRecord(record, targetId));
    updateScrollNavProgress(group);

    if (options.updateHash) syncScrollNavHash(group, targetId);
    if (!changed && !options.forceEvent) return;

    const detail = {
      groupId: group.id,
      targetId,
      index: group.targetIds.indexOf(targetId),
      total: group.targetIds.length,
      sourceControl: options.sourceControl || null,
      source: options.source || 'scroll',
    };
    group.records.forEach((record) => record.trigger.dispatchEvent(new CustomEvent(
      'divipowers:scrollnavigationchange', { bubbles: true, detail }
    )));
  };

  const scrollNavAdjacentTarget = (group, direction) => {
    const index = Math.max(0, group.targetIds.indexOf(group.state));
    const nextIndex = Math.max(0, Math.min(group.targetIds.length - 1, index + direction));
    return group.targetIds[nextIndex] || group.state;
  };

  const scrollToScrollNavTarget = (group, targetId, sourceControl = null) => {
    const target = group.targets.get(targetId);
    if (!target) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior = reducedMotion || 'instant' === group.behavior ? 'auto' : 'smooth';
    const top = Math.max(0, scrollNavDocumentTop(target) - group.offset);

    applyScrollNavState(group, targetId, {
      updateHash: true,
      sourceControl,
      source: 'navigation',
    });
    window.scrollTo({ top, behavior });
  };

  const activateScrollNavRecord = (record, event = null) => {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
      if ('function' === typeof event.stopImmediatePropagation) event.stopImmediatePropagation();
    }

    let targetId = record.targetId;
    if ('previous' === record.action) targetId = scrollNavAdjacentTarget(record.group, -1);
    if ('next' === record.action) targetId = scrollNavAdjacentTarget(record.group, 1);
    scrollToScrollNavTarget(record.group, targetId, record.control);
  };

  const scrollNavVisibleRatio = (rect) => {
    const visible = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
    const denominator = Math.max(1, Math.min(Math.max(rect.height, 1), window.innerHeight));
    return visible / denominator;
  };

  const detectScrollNavTarget = (group) => {
    const entries = group.targetIds.map((targetId) => ({
      targetId,
      target: group.targets.get(targetId),
    })).filter((entry) => entry.target).map((entry) => ({
      ...entry,
      rect: entry.target.getBoundingClientRect(),
    }));
    if (!entries.length) return '';

    const doc = document.documentElement;
    if (window.scrollY + window.innerHeight >= doc.scrollHeight - 2) {
      return entries[entries.length - 1].targetId;
    }

    if ('visible' === group.activeMode) {
      const scored = entries.map((entry) => ({ ...entry, ratio: scrollNavVisibleRatio(entry.rect) }))
        .sort((a, b) => b.ratio - a.ratio);
      const current = scored.find((entry) => entry.targetId === group.state);
      const threshold = group.visibility / 100;
      if (current && current.ratio >= threshold && scored[0].ratio < current.ratio + 0.05) {
        return current.targetId;
      }
      return scored[0].targetId;
    }

    if ('center' === group.activeMode) {
      const line = window.innerHeight / 2;
      const containing = entries.find((entry) => entry.rect.top <= line && entry.rect.bottom >= line);
      if (containing) return containing.targetId;
      return entries.slice().sort((a, b) => {
        const aCenter = a.rect.top + (a.rect.height / 2);
        const bCenter = b.rect.top + (b.rect.height / 2);
        return Math.abs(aCenter - line) - Math.abs(bCenter - line);
      })[0].targetId;
    }

    const line = 'custom' === group.activeMode ? group.activeOffset : Math.max(1, group.offset);
    let active = entries[0].targetId;
    entries.forEach((entry) => {
      if (entry.rect.top <= line) active = entry.targetId;
    });
    return active;
  };

  const updateScrollNavigation = () => {
    scrollNavFrame = 0;
    scrollNavGroups.forEach((group) => {
      const targetId = detectScrollNavTarget(group);
      if (targetId) applyScrollNavState(group, targetId, { updateHash: true, source: 'scroll' });
      else updateScrollNavProgress(group);
    });
  };

  const scheduleScrollNavigationUpdate = () => {
    if (scrollNavFrame) return;
    scrollNavFrame = window.requestAnimationFrame(updateScrollNavigation);
  };

  const createScrollNavProgress = (group) => {
    if ('none' === group.progress || !group.records.length) return;
    const firstTrigger = group.records[0].trigger;
    if (!firstTrigger.parentNode) return;

    const progress = document.createElement('div');
    progress.className = `divi-powers-scroll-nav-progress divi-powers-scroll-nav-progress--${group.progress}`;
    progress.dataset.diviPowersScrollNavProgressFor = group.id;
    progress.setAttribute('role', 'status');
    progress.setAttribute('aria-live', 'polite');

    if (['text', 'both'].includes(group.progress)) {
      const text = document.createElement('span');
      text.className = 'divi-powers-scroll-nav-progress-text';
      progress.appendChild(text);
      group.progressText = text;
    }

    if (['bar', 'both'].includes(group.progress)) {
      const track = document.createElement('span');
      track.className = 'divi-powers-scroll-nav-progress-track';
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('span');
      fill.className = 'divi-powers-scroll-nav-progress-fill';
      track.appendChild(fill);
      progress.appendChild(track);
      group.progressFill = fill;
    }

    firstTrigger.parentNode.insertBefore(progress, firstTrigger);
    group.progressElement = progress;
  };

  const initializeScrollNavigation = () => {
    scrollNavRecords.length = 0;
    scrollNavGroups.clear();

    document.querySelectorAll(
      '[data-divi-powers-scroll-nav="1"][data-divi-powers-scroll-nav-group-id]'
    ).forEach((trigger) => {
      const groupId = normalizeId(trigger.dataset.diviPowersScrollNavGroupId);
      const action = ['activate', 'previous', 'next'].includes(trigger.dataset.diviPowersScrollNavAction)
        ? trigger.dataset.diviPowersScrollNavAction : 'activate';
      const targetId = normalizeId(trigger.dataset.diviPowersScrollNavTarget || '');
      if (!groupId || ('activate' === action && !targetId)) return;

      let group = scrollNavGroups.get(groupId);
      if (!group) {
        group = {
          id: groupId,
          records: [],
          targetIds: [],
          targets: new Map(),
          state: '',
          behavior: ['smooth', 'instant'].includes(trigger.dataset.diviPowersScrollNavBehavior)
            ? trigger.dataset.diviPowersScrollNavBehavior : 'smooth',
          offset: Math.max(0, Math.min(2000, parseInt(trigger.dataset.diviPowersScrollNavOffset || '80', 10) || 0)),
          activeMode: ['top', 'center', 'visible', 'custom'].includes(trigger.dataset.diviPowersScrollNavActiveMode)
            ? trigger.dataset.diviPowersScrollNavActiveMode : 'top',
          activeOffset: Math.max(0, Math.min(2000, parseInt(trigger.dataset.diviPowersScrollNavActiveOffset || '120', 10) || 0)),
          visibility: Math.max(1, Math.min(100, parseInt(trigger.dataset.diviPowersScrollNavVisibility || '50', 10) || 50)),
          hash: 'on' === trigger.dataset.diviPowersScrollNavHash ? 'on' : 'off',
          openHash: 'on' === trigger.dataset.diviPowersScrollNavOpenHash ? 'on' : 'off',
          progress: ['none', 'text', 'bar', 'both'].includes(trigger.dataset.diviPowersScrollNavProgress)
            ? trigger.dataset.diviPowersScrollNavProgress : 'none',
          progressLabel: trigger.dataset.diviPowersScrollNavProgressLabel
            || __('Section {current} of {total}: {label}', '5d-powers-for-divi'),
          progressElement: null,
          progressText: null,
          progressFill: null,
        };
        scrollNavGroups.set(groupId, group);
      }

      const control = directInteractiveControl(trigger) || trigger;
      applyConfiguredActiveStyle(trigger, control);
      if (control === trigger && !trigger.matches(INTERACTIVE_SELECTOR)) {
        trigger.setAttribute('role', 'button');
        trigger.setAttribute('tabindex', '0');
      }
      ensureDomId(control, scrollNavRecords.length + 5000);

      const record = { trigger, control, group, action, targetId };
      group.records.push(record);
      scrollNavRecords.push(record);

      if ('activate' === action && !group.targetIds.includes(targetId)) {
        const target = (powerTargetMap.get(targetId) || [])
          .find((candidate) => !isModalTarget(candidate) && !isFloatingTarget(candidate));
        if (target) {
          ensureDomId(target, scrollNavRecords.length + 6000);
          group.targetIds.push(targetId);
          group.targets.set(targetId, target);
          target.classList.add('divi-powers-scroll-nav-section');
          target.dataset.diviPowersScrollNavSection = group.id;
        }
      }

      trigger.addEventListener('keydown', (event) => {
        if ('Enter' === event.key || ' ' === event.key) activateScrollNavRecord(record, event);
      });
    });

    scrollNavGroups.forEach((group) => {
      if (!group.targetIds.length) return;
      createScrollNavProgress(group);

      let hashTarget = '';
      if ('on' === group.openHash && location.hash) {
        try { hashTarget = normalizeId(decodeURIComponent(location.hash.slice(1))); } catch (error) { hashTarget = ''; }
      }

      const initialTarget = group.targetIds.includes(hashTarget)
        ? hashTarget : (detectScrollNavTarget(group) || group.targetIds[0]);
      applyScrollNavState(group, initialTarget, { source: 'initial', forceEvent: false });

      if (group.targetIds.includes(hashTarget)) {
        window.setTimeout(() => scrollToScrollNavTarget(group, hashTarget, null), 60);
      }
    });

    if (!scrollNavDelegationInstalled) {
      document.addEventListener('click', (event) => {
        const origin = event.target instanceof Element ? event.target : null;
        const trigger = origin?.closest('[data-divi-powers-scroll-nav="1"]');
        if (!trigger) return;
        const record = scrollNavRecords.find((item) => item.trigger === trigger);
        if (!record || !clickBelongsToTrigger(origin, { trigger: record.trigger, control: record.control })) return;
        activateScrollNavRecord(record, event);
      }, true);
      scrollNavDelegationInstalled = true;
    }

    if (!document.documentElement.dataset.diviPowersScrollNavListeners) {
      document.documentElement.dataset.diviPowersScrollNavListeners = '1';
      window.addEventListener('scroll', scheduleScrollNavigationUpdate, { passive: true });
      window.addEventListener('resize', scheduleScrollNavigationUpdate, { passive: true });
      window.addEventListener('hashchange', () => {
        let hashTarget = '';
        try { hashTarget = normalizeId(decodeURIComponent(location.hash.slice(1))); } catch (error) { return; }
        scrollNavGroups.forEach((group) => {
          if ('on' === group.openHash && group.targetIds.includes(hashTarget)) {
            scrollToScrollNavTarget(group, hashTarget, null);
          }
        });
      });
    }

    scheduleScrollNavigationUpdate();
  };


  const pageIdentity = () => Array.from(document.body.classList)
    .find((className) => /^page-id-|^postid-/.test(className)) || location.pathname;

  const autoTriggerStorageKey = (record) => `${AUTO_STORAGE_PREFIX}${simpleHash([
    pageIdentity(),
    record.target.dataset.diviPowersId || record.target.id || 'target',
    record.event,
    record.watchId,
    record.hash,
    record.customEvent,
  ].join(':'))}`;

  const readStorageJson = (storage, key) => {
    if (!storage) return null;
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  };

  const writeStorageJson = (storage, key, value) => {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch (error) {
      // Storage failure must not block the interaction.
    }
  };

  const deviceMatchesAutoTrigger = (record) => {
    const width = window.innerWidth || document.documentElement.clientWidth || 1200;
    const device = width <= 767 ? 'phone' : (width <= 980 ? 'tablet' : 'desktop');
    if ('all' === record.devices) return true;
    if ('desktop-tablet' === record.devices) return ['desktop', 'tablet'].includes(device);
    if ('tablet-phone' === record.devices) return ['tablet', 'phone'].includes(device);
    return record.devices === device;
  };

  // Keep dismissal independent of frequency. Manual opens count only when closed.
  const ruleState = new WeakMap();
  const ruleKeys = (target) => {
    const d = target.dataset;
    const id = encodeURIComponent(normalizeId(d.diviPowersId || target.id));
    const scope = d.diviPowersRuleScope === 'site' ? 'site' : 'page:' + encodeURIComponent(pageIdentity());
    return { dismiss: STORAGE_PREFIX + 'popup:' + scope + ':' + id, joined: AUTO_STORAGE_PREFIX + 'signup:' + id };
  };

  const ruleBlocked = (target, manual = false) => {
    const d = target.dataset;
    if (d.diviPowersAutoTrigger !== '1') return false;
    const state = ruleState.get(target) || {};
    if (d.diviPowersRuleCommerce === 'on' && document.body.matches('.woocommerce-cart,.woocommerce-checkout,.woocommerce-account,.woocommerce-order-received')) return true;
    if (d.diviPowersRuleSignup === 'on' && (state.joined || readStorageJson(safeStorage('local'), ruleKeys(target).joined))) return true;
    if (d.diviPowersRuleRemember !== 'on' || (manual && d.diviPowersRuleManual !== 'no')) return false;
    const duration = d.diviPowersRuleDuration || 'session';
    const saved = readStorageJson(safeStorage(duration === 'session' ? 'session' : 'local'), ruleKeys(target).dismiss) || state.dismissed;
    return !!saved && (saved.until === 0 || saved.until > Date.now());
  };

  const watchPopup = (target) => {
    const d = target.dataset;
    if (ruleState.has(target) || ![d.diviPowersRuleRemember, d.diviPowersRuleSignup, d.diviPowersRuleCommerce].includes('on')) return;
    const state = {};
    ruleState.set(target, state);
    const keys = ruleKeys(target);
    const sync = () => {
      const blocked = ruleBlocked(target, true);
      document.querySelectorAll('[data-divi-powers-trigger="1"]').forEach((trigger) => {
        if (normalizeId(trigger.dataset.diviPowersTargetId) !== normalizeId(d.diviPowersId)) return;
        if (blocked && !trigger.hidden) {
          trigger.dataset.diviPowersPaused = '1';
          trigger.hidden = true;
        } else if (!blocked && trigger.dataset.diviPowersPaused) {
          delete trigger.dataset.diviPowersPaused;
          trigger.hidden = false;
        }
      });
      if (blocked && !state.open) target.hidden = true;
    };
    state.sync = sync;
    sync();
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', (e) => { if (e.key === keys.joined || e.key === keys.dismiss) sync(); });
    target.addEventListener('divipowers:targetshown', (e) => {
      if (e.target === target) state.open = true;
    });
    target.addEventListener('divipowers:targethidden', (e) => {
      if (e.target !== target || !state.open) return;
      state.open = false;
      if (d.diviPowersRuleRemember !== 'on') return;
      const duration = d.diviPowersRuleDuration || 'session';
      const days = Math.min(3650, Math.max(1, Number(d.diviPowersRuleDays) || 7));
      state.dismissed = { until: duration === 'days' ? Date.now() + days * 86400000 : 0 };
      writeStorageJson(safeStorage(duration === 'session' ? 'session' : 'local'), keys.dismiss, state.dismissed);
      sync();
    });
    if (d.diviPowersRuleSignup !== 'on') return;
    const forms = target.matches('.et_pb_signup') ? [target] : target.querySelectorAll('.et_pb_signup');
    forms.forEach((form) => {
      const observer = new MutationObserver(() => {
        const success = form.querySelector('.et_pb_newsletter_success');
        const fields = form.querySelector('.et_pb_newsletter_fields');
        if (!state.open || !success?.getClientRects().length || fields?.getClientRects().length) return;
        observer.disconnect();
        state.joined = true;
        writeStorageJson(safeStorage('local'), keys.joined, true);
        sync();
      });
      observer.observe(form, { childList: true, subtree: true, attributes: true });
    });
  };

  const smartReady = (mode, time, scroll) => {
    switch (mode) {
      case 'both': return time && scroll;
      case 'either': return time || scroll;
      case 'scroll': return scroll;
      case 'delay': return time;
      default: return false;
    }
  };

  const startSmartRules = (record) => {
    const d = record.target.dataset;
    let elapsed = 0, last = performance.now(), reached = false;
    const clock = () => {
      const now = performance.now();
      if (!document.hidden) elapsed += Math.min(1000, now - last);
      last = now;
    };
    const check = (exit) => {
      clock();
      if (document.hidden || record.firedInPage) return;
      if (ruleBlocked(record.target)) { cleanupAutoTrigger(record); return; }
      if (ruleState.get(record.target)?.open) return;
      const span = document.documentElement.scrollHeight - window.innerHeight;
      reached = reached || (span > 0 && window.scrollY * 100 >= span * record.scrollPercent);
      const desktop = window.matchMedia('(min-width:981px) and (hover:hover) and (pointer:fine)').matches;
      const mode = desktop ? (d.diviPowersRuleDesktop || 'delay') : (d.diviPowersRuleMobile || 'both');
      if (exit ? (!desktop || d.diviPowersRuleExit !== 'on' || elapsed < Number(d.diviPowersRuleExitdelay || 0) * 1000)
        : !smartReady(mode, elapsed >= record.delay * 1000, reached)) return;
      if (activeModal || document.activeElement?.matches('input,textarea,select,[contenteditable=true]') ||
        document.querySelector('dialog[open],[aria-modal=true]:not([hidden]):not([aria-hidden=true])') ||
        Array.from(document.querySelectorAll('video')).some((v) => !v.paused && !v.muted)) return;
      fireAutomaticTrigger(record, { rule: exit ? 'exit' : mode });
    };
    const leave = (e) => { if (!e.relatedTarget && e.clientY <= 0) check(true); };
    const timer = window.setInterval(() => check(false), 500);
    document.addEventListener('mouseout', leave);
    document.addEventListener('visibilitychange', clock);
    record.cleanups.push(() => {
      window.clearInterval(timer);
      document.removeEventListener('mouseout', leave);
      document.removeEventListener('visibilitychange', clock);
    });
    check(false);
  };

  const autoTriggerCount = (record) => {
    const stored = readStorageJson(
      safeStorage('local'),
      `${autoTriggerStorageKey(record)}:count`
    );
    return Math.max(0, parseInt(stored?.count || '0', 10) || 0);
  };

  const autoTriggerFrequencyAllows = (record) => {
    if (record.firedInPage || !deviceMatchesAutoTrigger(record)) return false;
    if (record.maxDisplays > 0 && autoTriggerCount(record) >= record.maxDisplays) return false;
    if ('page' === record.frequency) return true;

    const storage = safeStorage('session' === record.frequency ? 'session' : 'local');
    const history = readStorageJson(storage, autoTriggerStorageKey(record));
    if (!history) return true;
    if ('days' === record.frequency) {
      return Date.now() >= (Number(history.nextEligibleAt) || 0);
    }
    return !history.fired;
  };

  const rememberAutoTrigger = (record) => {
    record.firedInPage = true;
    const key = autoTriggerStorageKey(record);

    if ('page' !== record.frequency) {
      const storage = safeStorage('session' === record.frequency ? 'session' : 'local');
      const history = { fired: true, firedAt: Date.now() };
      if ('days' === record.frequency) {
        history.nextEligibleAt = Date.now() + (record.days * 86400000);
      }
      writeStorageJson(storage, key, history);
    }

    if (record.maxDisplays > 0) {
      writeStorageJson(
        safeStorage('local'),
        `${key}:count`,
        { count: autoTriggerCount(record) + 1 }
      );
    }
  };

  const cleanupAutoTrigger = (record) => {
    record.cleanups.splice(0).forEach((cleanup) => {
      try { cleanup(); } catch (error) { /* Best effort. */ }
    });
  };

  const fireAutomaticTrigger = (record, eventDetail = {}) => {
    if (ruleBlocked(record.target) || !autoTriggerFrequencyAllows(record)) return false;

    if ('hide' === record.action) {
      hideTarget(record.target, null);
    } else if ('toggle' === record.action) {
      if (isTargetVisible(record.target)) hideTarget(record.target, null);
      else showTarget(record.target, null);
    } else {
      showTarget(record.target, null);
    }

    rememberAutoTrigger(record);
    cleanupAutoTrigger(record);
    dispatchTargetEvent(record.target, 'divipowers:automatictrigger', {
      event: record.event,
      action: record.action,
      ...eventDetail,
    });
    return true;
  };

  const initializeAutomaticTriggers = () => {
    autoTriggerRecords.splice(0).forEach(cleanupAutoTrigger);

    document.querySelectorAll(
      '[data-divi-powers-target="1"][data-divi-powers-auto-trigger="1"]'
    ).forEach((target) => {
      const event = ['load', 'delay', 'scroll', 'viewport', 'pass', 'inactivity', 'exit', 'hash', 'custom', 'smart']
        .includes(target.dataset.diviPowersAutoEvent)
        ? target.dataset.diviPowersAutoEvent : 'load';
      const action = ['show', 'toggle', 'hide'].includes(target.dataset.diviPowersAutoAction)
        ? target.dataset.diviPowersAutoAction : 'show';
      const frequency = ['page', 'session', 'days', 'forever'].includes(target.dataset.diviPowersAutoFrequency)
        ? target.dataset.diviPowersAutoFrequency : 'page';
      const devices = ['all', 'desktop', 'tablet', 'phone', 'desktop-tablet', 'tablet-phone']
        .includes(target.dataset.diviPowersAutoDevices)
        ? target.dataset.diviPowersAutoDevices : 'all';

      const record = {
        target, event, action, frequency, devices,
        delay: Math.max(0, Math.min(3600, parseInt(target.dataset.diviPowersAutoDelay || '3', 10) || 0)),
        scrollPercent: Math.max(1, Math.min(100, parseInt(target.dataset.diviPowersAutoScroll || '50', 10) || 50)),
        watchId: normalizeId(target.dataset.diviPowersAutoWatchId),
        inactivity: Math.max(1, Math.min(3600, parseInt(target.dataset.diviPowersAutoInactivity || '10', 10) || 10)),
        hash: normalizeId(target.dataset.diviPowersAutoHash) || normalizeId(target.dataset.diviPowersId),
        customEvent: String(target.dataset.diviPowersAutoCustom || '').trim(),
        days: Math.max(1, Math.min(3650, parseInt(target.dataset.diviPowersAutoDays || '7', 10) || 7)),
        maxDisplays: Math.max(0, Math.min(1000, parseInt(target.dataset.diviPowersAutoMax || '0', 10) || 0)),
        firedInPage: false,
        cleanups: [],
      };

      watchPopup(target);
      autoTriggerRecords.push(record);
      if (event === 'smart') {
        if (!ruleBlocked(target) && autoTriggerFrequencyAllows(record)) startSmartRules(record);
        return;
      }
      if (!autoTriggerFrequencyAllows(record)) return;

      if ('load' === event) {
        window.requestAnimationFrame(() => fireAutomaticTrigger(record));
        return;
      }
      if ('delay' === event) {
        const timer = window.setTimeout(() => fireAutomaticTrigger(record), record.delay * 1000);
        record.cleanups.push(() => window.clearTimeout(timer));
        return;
      }
      if ('scroll' === event) {
        const onScroll = () => {
          const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
          const progress = Math.max(0, Math.min(100, (window.scrollY / scrollable) * 100));
          if (progress >= record.scrollPercent) {
            fireAutomaticTrigger(record, { scrollPercent: progress });
          }
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        record.cleanups.push(() => window.removeEventListener('scroll', onScroll));
        onScroll();
        return;
      }
      if ('viewport' === event) {
        const watched = (powerTargetMap.get(record.watchId) || []).filter((item) => item !== target);
        if (!watched.length || !('IntersectionObserver' in window)) return;
        const observer = new IntersectionObserver((entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            fireAutomaticTrigger(record, { watchPowerId: record.watchId });
          }
        }, { threshold: 0.1 });
        watched.forEach((item) => observer.observe(item));
        record.cleanups.push(() => observer.disconnect());
        return;
      }
      if ('pass' === event) {
        const watched = (powerTargetMap.get(record.watchId) || []).filter((item) => item !== target);
        if (!watched.length) return;
        const onScroll = () => {
          if (watched.some((item) => item.getBoundingClientRect().bottom <= 0)) {
            fireAutomaticTrigger(record, { watchPowerId: record.watchId });
          }
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        record.cleanups.push(() => window.removeEventListener('scroll', onScroll));
        onScroll();
        return;
      }
      if ('inactivity' === event) {
        let timer = null;
        const reset = () => {
          if (record.firedInPage) return;
          window.clearTimeout(timer);
          timer = window.setTimeout(
            () => fireAutomaticTrigger(record, { inactivitySeconds: record.inactivity }),
            record.inactivity * 1000
          );
        };
        ['pointermove', 'keydown', 'scroll', 'touchstart'].forEach((eventName) => {
          window.addEventListener(eventName, reset, { passive: true });
          record.cleanups.push(() => window.removeEventListener(eventName, reset));
        });
        record.cleanups.push(() => window.clearTimeout(timer));
        reset();
        return;
      }
      if ('exit' === event) {
        const onExit = (browserEvent) => {
          if (window.innerWidth <= 980 || browserEvent.relatedTarget || browserEvent.clientY > 10) return;
          fireAutomaticTrigger(record, { exitIntent: true });
        };
        document.addEventListener('mouseout', onExit);
        record.cleanups.push(() => document.removeEventListener('mouseout', onExit));
        return;
      }
      if ('hash' === event) {
        const checkHash = () => {
          const current = normalizeId(decodeURIComponent(location.hash || '').replace(/^#/, ''));
          if (current && current === record.hash) fireAutomaticTrigger(record, { hash: current });
        };
        window.addEventListener('hashchange', checkHash);
        record.cleanups.push(() => window.removeEventListener('hashchange', checkHash));
        checkHash();
        return;
      }
      if ('custom' === event && record.customEvent) {
        const onCustom = (browserEvent) => fireAutomaticTrigger(record, {
          customEvent: record.customEvent,
          originalDetail: browserEvent.detail,
        });
        document.addEventListener(record.customEvent, onCustom);
        record.cleanups.push(() => document.removeEventListener(record.customEvent, onCustom));
      }
    });
  };

  const handleModalKeydown = (event) => {
    if (!activeModal) {
      if ('Escape' === event.key && activeFloatingTargets.size) {
        const active = Array.from(activeFloatingTargets).pop();
        if (active && '1' === active.dataset.diviPowersFloatingCloseEscape) {
          event.preventDefault();
          closeFloating(active, { restoreFocus: true });
        }
      }
      return;
    }

    if ('Escape' === event.key && '1' === activeModal.dataset.diviPowersModalCloseEscape) {
      event.preventDefault();
      closeModal(activeModal, { restoreFocus: true });
      return;
    }

    if ('Tab' !== event.key) {
      return;
    }

    const focusable = getFocusable(activeModal);
    if (!focusable.length) {
      event.preventDefault();
      activeModal.focus({ preventScroll: true });
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const initializeTriggerTarget = () => {
    powerTargetMap.clear();
    const targetMap = powerTargetMap;
    const targets = document.querySelectorAll('[data-divi-powers-target="1"][data-divi-powers-id]');

    targets.forEach((target, index) => {
      const powerId = normalizeId(target.dataset.diviPowersId);
      if (!powerId) {
        return;
      }

      if (!targetMap.has(powerId)) {
        targetMap.set(powerId, []);
      }

      ensureDomId(target, index);
      targetMap.get(powerId).push(target);

      // Presentation targets are dialogs, drawers, or sheets. They must never
      // auto-open merely because Start Hidden is off; opening is owned by a
      // Trigger & Target action (a future explicit Open on Load Power can opt in).
      if (isModalTarget(target) || isFloatingTarget(target)) {
        target.hidden = true;
        target.setAttribute('aria-hidden', 'true');
      } else if (dismissedNotices.has(target) || '1' === target.dataset.diviPowersStartHidden) {
        target.hidden = true;
        target.setAttribute('aria-hidden', 'true');
      } else {
        target.hidden = false;
        target.setAttribute('aria-hidden', 'false');
      }
    });

    const triggers = document.querySelectorAll('[data-divi-powers-trigger="1"][data-divi-powers-target-id]');

    triggers.forEach((trigger) => {
      // Content Toggle owns the interaction when both configurations are placed
      // on the same element, preventing two competing keyboard/click actions.
      if (trigger.matches('[data-divi-powers-content-toggle="1"], [data-divi-powers-content-group="1"], [data-divi-powers-scroll-nav="1"]')) {
        return;
      }

      const targetId = normalizeId(trigger.dataset.diviPowersTargetId);
      const controlledTargets = targetMap.get(targetId) || [];

      if (!controlledTargets.length) {
        return;
      }

      const control = directInteractiveControl(trigger) || trigger;
      const triggerEvent = trigger.dataset.diviPowersTriggerEvent || 'click';

      if (control === trigger && !trigger.matches(INTERACTIVE_SELECTOR)) {
        trigger.setAttribute('role', 'button');
        trigger.setAttribute('tabindex', '0');
      }

      const activate = (event, forceToggle = false) => {
        if (event) {
          event.preventDefault();
          event.stopPropagation();
          if ('function' === typeof event.stopImmediatePropagation) {
            event.stopImmediatePropagation();
          }
        }

        const action = forceToggle ? 'toggle' : (trigger.dataset.diviPowersAction || 'toggle');

        controlledTargets.forEach((target) => {
          if ('show' === action) {
            showTarget(target, control, '', true, trigger);
          } else if ('hide' === action) {
            hideTarget(target, control);
          } else if (isTargetVisible(target)) {
            hideTarget(target, control);
          } else {
            showTarget(target, control, '', true, trigger);
          }
        });
      };

      if (control === trigger && 'button' === trigger.getAttribute('role')) {
        trigger.addEventListener('keydown', (event) => {
          if ('Enter' === event.key || ' ' === event.key) {
            activate(event);
          }
        });
      }

      const record = {
        trigger,
        control,
        targets: controlledTargets,
        activate,
        triggerEvent,
        originalDescribedBy: control.getAttribute('aria-describedby') || '',
      };

      const floatingTargets = controlledTargets.filter(isFloatingTarget);
      const usesHover = ['hover', 'hover-focus'].includes(triggerEvent);
      const usesFocus = ['focus', 'hover-focus'].includes(triggerEvent);

      if (floatingTargets.length && usesHover) {
        trigger.addEventListener('pointerenter', (event) => {
          if ('touch' === event.pointerType) return;
          floatingTargets.forEach((target) => scheduleOpenFloating(target, control, trigger));
        });
        trigger.addEventListener('pointerleave', (event) => {
          if ('touch' === event.pointerType) return;
          floatingTargets.forEach((target) => scheduleCloseFloating(target, { restoreFocus: false }));
        });
      }

      if (floatingTargets.length && usesFocus) {
        control.addEventListener('focusin', () => {
          floatingTargets.forEach((target) => scheduleOpenFloating(target, control, trigger));
        });
        control.addEventListener('focusout', (event) => {
          floatingTargets.forEach((target) => {
            if (target.contains(event.relatedTarget)) return;
            scheduleCloseFloating(target, { restoreFocus: false });
          });
        });
      }

      triggerRecords.push(record);
    });

    // Capture clicks at the document level before Divi/Button link navigation can
    // reload the page. This also works when the actual clickable anchor is nested
    // several levels inside the powered module wrapper.
    if (!triggerDelegationInstalled) {
      document.addEventListener('click', (event) => {
        const origin = event.target instanceof Element ? event.target : null;
        if (origin?.closest('[data-divi-powers-content-toggle="1"], [data-divi-powers-content-group="1"], [data-divi-powers-scroll-nav="1"]')) {
          return;
        }

        const trigger = origin?.closest('[data-divi-powers-trigger="1"][data-divi-powers-target-id]');
        if (!trigger) {
          return;
        }

        const record = triggerRecords.find((item) => item.trigger === trigger);
        if (!record) {
          // A configured trigger should never follow its original URL, even if a
          // target was removed or its Power ID no longer matches.
          event.preventDefault();
          event.stopPropagation();
          return;
        }

        if (!clickBelongsToTrigger(origin, record)) {
          return;
        }

        if ('click' !== record.triggerEvent) {
          const coarsePointer = window.matchMedia('(hover: none), (pointer: coarse)').matches;
          const isTouchEvent = 'touch' === event.pointerType;
          if (!coarsePointer && !isTouchEvent) {
            return;
          }
          record.activate(event, true);
          return;
        }

        record.activate(event);
      }, true);
      triggerDelegationInstalled = true;
    }

    if (!document.documentElement.dataset.diviPowersFloatingOutsideListener) {
      document.documentElement.dataset.diviPowersFloatingOutsideListener = '1';
      document.addEventListener('click', (event) => {
        const origin = event.target instanceof Element ? event.target : null;
        activeFloatingTargets.forEach((target) => {
          const state = floatingStates.get(target);
          if (!state || '1' !== target.dataset.diviPowersFloatingCloseOutside) return;
          if (origin && (target.contains(origin)
            || state.sourceControl?.contains(origin)
            || state.sourceTrigger?.contains(origin))) return;
          closeFloating(target, { restoreFocus: false });
        });
      });
    }

    updateAllTriggerAria();
  };

  const initializeMediaScrollers = () => {
    document.querySelectorAll('[data-divi-powers-media-scroller="1"]').forEach((root) => {
      if (root.dataset.diviPowersScrollerReady === '1') return;

      const items = Array.from(root.children).filter((item) => (
        !item.matches('script, style, template, .divi-powers-media-scroller__track')
      ));
      if (!items.length) return;

      root.dataset.diviPowersScrollerReady = '1';
      root.setAttribute('role', 'region');
      root.setAttribute(
        'aria-label',
        root.dataset.diviPowersScrollerLabel || __('Scrolling content', '5d-powers-for-divi')
      );

      const initialRootWidth = Math.max(1, root.getBoundingClientRect().width);
      const initialWidths = items.map((item) => Math.max(1, item.getBoundingClientRect().width));
      const initialRatios = initialWidths.map((itemWidth) => itemWidth / initialRootWidth);
      const track = document.createElement('div');
      const original = document.createElement('div');
      track.className = 'divi-powers-media-scroller__track';
      original.className = 'divi-powers-media-scroller__group';
      items.forEach((item) => original.appendChild(item));

      const duplicate = original.cloneNode(true);
      duplicate.classList.add('is-duplicate');
      duplicate.setAttribute('aria-hidden', 'true');
      duplicate.setAttribute('inert', '');
      duplicate.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
      duplicate.querySelectorAll('a,button,input,select,textarea,[tabindex]').forEach((element) => element.setAttribute('tabindex', '-1'));
      track.append(original, duplicate);
      root.appendChild(track);

      root.style.setProperty('--divi-powers-scroller-duration', `${Math.max(5, Math.min(300, Number(root.dataset.diviPowersScrollerDuration || 30)))}s`);
      root.style.setProperty('--divi-powers-scroller-gap', `${Math.max(0, Math.min(240, Number(root.dataset.diviPowersScrollerGap || 24)))}px`);

      const groups = [original, duplicate];
      let trustedProbes = null;
      const measureResponsiveWidths = () => {
        // Probe only the authored top-level module boxes. Cloning entire modules
        // would duplicate media, embeds and interactive descendants on resize.
        const probes = items.map((item) => {
          const probe = item.cloneNode(false);
          probe.style.removeProperty('flex');
          probe.removeAttribute('id');
          probe.setAttribute('aria-hidden', 'true');
          probe.setAttribute('inert', '');
          return probe;
        });
        const previousDisplay = track.style.display;
        try {
          track.style.display = 'none';
          root.prepend(...probes);
          return probes.map((probe) => probe.getBoundingClientRect().width);
        } finally {
          probes.forEach((probe) => probe.remove());
          if (previousDisplay) track.style.display = previousDisplay;
          else track.style.removeProperty('display');
        }
      };
      const sizeItems = () => {
        const width = Math.max(1, root.getBoundingClientRect().width);
        const measuredWidths = measureResponsiveWidths();
        if (trustedProbes === null) {
          // Trust a CSS-only box only when it reproduces the original rendered
          // width. Intrinsic-content widths keep the previous ratio behavior.
          trustedProbes = measuredWidths.map((measured, index) => (
            Number.isFinite(measured) && Math.abs(measured - initialWidths[index]) <= 1
          ));
        }
        const bases = items.map((item, index) => {
          const measured = measuredWidths[index];
          return trustedProbes[index] && Number.isFinite(measured) && measured > 0
            ? measured : initialRatios[index] * width;
        });
        groups.forEach((group) => Array.from(group.children).forEach((item, index) => {
          item.style.setProperty('flex', `0 0 ${Math.max(1, bases[index])}px`);
        }));
        // A childless box cannot measure an item's intrinsic content. If using
        // its width makes real content overflow, allow enough room for that
        // content without shrinking below the responsive CSS measurement.
        items.forEach((item, index) => {
          if (!trustedProbes[index] || item.scrollWidth <= item.clientWidth + 1) return;
          const expanded = Math.max(1, bases[index], initialRatios[index] * width, item.scrollWidth);
          groups.forEach((group) => group.children[index].style.setProperty('flex', `0 0 ${expanded}px`));
        });
        window.requestAnimationFrame(() => {
          const gap = Math.max(0, Math.min(240, Number(root.dataset.diviPowersScrollerGap || 24)));
          root.style.setProperty('--divi-powers-scroller-distance', `${Math.max(1, original.scrollWidth + gap)}px`);
        });
      };

      sizeItems();
      let sizeScheduled = false;
      const scheduleSizeItems = () => {
        if (sizeScheduled) return;
        sizeScheduled = true;
        window.requestAnimationFrame(() => {
          sizeScheduled = false;
          sizeItems();
        });
      };
      if (window.ResizeObserver) new ResizeObserver(scheduleSizeItems).observe(root);
      // Media queries can change an item's percentage while a fixed-width
      // scroller keeps the same observed box size.
      window.addEventListener('resize', scheduleSizeItems, { passive: true });

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      const updateMotionPreference = () => root.classList.toggle('is-reduced-motion', reducedMotion.matches);
      updateMotionPreference();
      if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', updateMotionPreference);
      else if (reducedMotion.addListener) reducedMotion.addListener(updateMotionPreference);
    });
  };

  const initialize = () => {
    initializeDismissible();
    initializeDismissReset();
    initializeTriggerTarget();
    initializeAutomaticTriggers();
    initializeContentToggle();
    initializeContentGroups();
    initializeScrollNavigation();
    initializeMediaScrollers();
    document.addEventListener('keydown', handleModalKeydown);
  };

  if ('loading' === document.readyState) {
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  } else {
    initialize();
  }
})();


/* Divi Powers guided Classic Checkout experience. */
(() => {
  'use strict';

  const __ = window.wp?.i18n?.__ || ((text) => text);
  const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  const visible = (element) => Boolean(element && (element.offsetWidth || element.offsetHeight || element.getClientRects().length));

  const initializeCheckoutSteps = (root) => {
    if (!root || root.dataset.dpCheckoutStepsReady === '1') return;
    const form = root.querySelector('form.checkout');
    const details = form?.querySelector(':scope > #customer_details');
    const review = form?.querySelector(':scope > #order_review');
    if (!form || !details || !review) return;

    root.dataset.dpCheckoutStepsReady = '1';
    const labels = {
      details: root.dataset.dpCheckoutDetailsLabel || __('Details', '5d-powers-for-divi'),
      review: root.dataset.dpCheckoutReviewLabel || __('Review', '5d-powers-for-divi'),
      payment: root.dataset.dpCheckoutPaymentLabel || __('Payment', '5d-powers-for-divi'),
      back: root.dataset.dpCheckoutBackLabel || __('Back', '5d-powers-for-divi'),
      next: root.dataset.dpCheckoutNextLabel || __('Continue', '5d-powers-for-divi'),
    };
    const steps = ['details', 'review', 'payment'];
    let current = 'details';
    const checkoutProgressLabel = escapeHtml(__('Checkout progress', '5d-powers-for-divi'));
    const stepButtons = steps.map((step, index) => (
      `<button type="button" class="dp-checkout-pagination__step" data-dp-checkout-go="${step}" role="tab"><span>${index + 1}. ${escapeHtml(labels[step])}</span></button>`
    )).join('');

    const pagination = document.createElement('div');
    pagination.className = 'dp-checkout-pagination';
    pagination.innerHTML = `
      <div class="dp-checkout-pagination__track" role="tablist" aria-label="${checkoutProgressLabel}">
        ${stepButtons}
      </div>
      <div class="dp-checkout-pagination__actions">
        <button type="button" class="dp-checkout-pagination__back" data-dp-checkout-back>${escapeHtml(labels.back)}</button>
        <button type="button" class="dp-checkout-pagination__next" data-dp-checkout-next>${escapeHtml(labels.next)}</button>
      </div>`;
    form.insertBefore(pagination, form.firstChild);

    const buttons = [...pagination.querySelectorAll('[data-dp-checkout-go]')];
    const back = pagination.querySelector('[data-dp-checkout-back]');
    const next = pagination.querySelector('[data-dp-checkout-next]');

    const setStep = (step, scroll = true) => {
      if (!steps.includes(step)) return;
      current = step;
      form.dataset.dpCheckoutStep = step;
      buttons.forEach((button) => {
        const buttonStep = button.dataset.dpCheckoutGo;
        const buttonIndex = steps.indexOf(buttonStep);
        const currentIndex = steps.indexOf(step);
        button.classList.toggle('is-active', buttonStep === step);
        button.classList.toggle('is-complete', buttonIndex < currentIndex);
        button.setAttribute('aria-selected', buttonStep === step ? 'true' : 'false');
        button.setAttribute('aria-current', buttonStep === step ? 'step' : 'false');
      });
      if (scroll) root.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    };

    const validateDetails = () => {
      const required = [...details.querySelectorAll('.validate-required :is(input,select,textarea)')].filter((field) => !field.disabled && visible(field));
      const invalid = required.filter((field) => {
        if (field.type === 'checkbox' || field.type === 'radio') return !field.checked;
        return !String(field.value || '').trim() || (typeof field.checkValidity === 'function' && !field.checkValidity());
      });
      details.querySelectorAll('.woocommerce-invalid-required-field').forEach((row) => row.classList.remove('woocommerce-invalid-required-field'));
      required.forEach((field) => field.removeAttribute('aria-invalid'));
      invalid.forEach((field) => {
        field.setAttribute('aria-invalid', 'true');
        field.closest('.form-row')?.classList.add('woocommerce-invalid-required-field');
      });
      if (!invalid.length) return true;
      invalid[0].focus({ preventScroll: true });
      invalid[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    };

    next?.addEventListener('click', () => {
      if (current === 'details') {
        if (!validateDetails()) return;
        if (window.jQuery) window.jQuery(document.body).trigger('update_checkout');
        setStep('review');
      } else if (current === 'review') {
        setStep('payment');
      }
    });
    back?.addEventListener('click', () => {
      const index = Math.max(0, steps.indexOf(current) - 1);
      setStep(steps[index]);
    });
    buttons.forEach((button) => button.addEventListener('click', () => {
      const requested = button.dataset.dpCheckoutGo;
      const requestedIndex = steps.indexOf(requested);
      const currentIndex = steps.indexOf(current);
      if (requestedIndex > currentIndex && current === 'details' && !validateDetails()) return;
      if (requestedIndex > currentIndex + 1) return;
      setStep(requested);
    }));

    if (window.jQuery) {
      window.jQuery(document.body).on('checkout_error', () => {
        if (details.querySelector('.woocommerce-invalid, .woocommerce-invalid-required-field')) setStep('details');
        else setStep('payment');
      });
      window.jQuery(document.body).on('updated_checkout', () => setStep(current, false));
    }
    setStep('details', false);
  };

  const initialize = () => document.querySelectorAll('.divi-powers-checkout-layout--steps').forEach(initializeCheckoutSteps);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();

/* Divi Powers responsive Custom Checkout Grid. */
(() => {
  'use strict';

  const __ = window.wp?.i18n?.__ || ((text) => text);

  const parseConfig = (root) => {
    try { return JSON.parse(root.querySelector('.dp-checkout-grid-config')?.textContent || '{}'); }
    catch (error) { return {}; }
  };

  const initializeCustomGrid = (root) => {
    if (!root || root.dataset.dpCheckoutGridReady === '1') return;
    const form = root.querySelector('form.checkout');
    if (!form) return;
    const config = parseConfig(root);
    if (!Array.isArray(config.blocks)) return;
    root.dataset.dpCheckoutGridReady = '1';

    const grid = document.createElement('div');
    grid.className = 'dp-checkout-custom-grid';
    grid.style.setProperty('--dp-checkout-grid-left', `${Math.max(30, Math.min(70, Number(config.left_width || 60)))}fr`);
    grid.style.setProperty('--dp-checkout-grid-right', `${100 - Math.max(30, Math.min(70, Number(config.left_width || 60)))}fr`);
    grid.style.setProperty('--dp-checkout-grid-gap', `${Math.max(0, Math.min(80, Number(config.gap ?? 36)))}px`);
    grid.style.setProperty('--dp-checkout-grid-max', `${Math.max(720, Math.min(1800, Number(config.max_width || 1180)))}px`);
    grid.innerHTML = '<div class="dp-checkout-custom-grid__column is-left" data-dp-checkout-grid-zone="left"></div><div class="dp-checkout-custom-grid__column is-right" data-dp-checkout-grid-zone="right"></div><div class="dp-checkout-custom-grid__mobile" data-dp-checkout-grid-zone="mobile"></div>';
    form.insertBefore(grid, form.firstChild);

    const containers = new Map();
    config.blocks.forEach((block) => {
      const container = document.createElement('div');
      container.className = `dp-checkout-custom-grid__block dp-checkout-custom-grid__block--${String(block.type || '').replace(/[^a-z0-9_-]/gi, '')}`;
      container.dataset.dpCheckoutGridBlock = block.id;
      container.dataset.dpCheckoutGridType = block.type;
      containers.set(block.id, container);
    });

    const nativeNodes = (type) => {
      if (type === 'billing') return [...form.querySelectorAll('.woocommerce-billing-fields')];
      if (type === 'shipping') return [...form.querySelectorAll('.woocommerce-shipping-fields')];
      if (type === 'additional') return [...form.querySelectorAll('.woocommerce-additional-fields')];
      if (type === 'order_review') {
        return [form.querySelector('#order_review_heading'), form.querySelector('.woocommerce-checkout-review-order-table')].filter(Boolean);
      }
      if (type === 'payment') {
        return [...form.querySelectorAll('#order_review > :not(.woocommerce-checkout-review-order-table), #payment')].filter((node, index, nodes) => nodes.indexOf(node) === index);
      }
      return [];
    };

    const fillBlocks = () => {
      config.blocks.forEach((block) => {
        const container = containers.get(block.id);
        if (!container) return;
        if (['billing', 'shipping', 'additional', 'order_review', 'payment'].includes(block.type)) {
          nativeNodes(block.type).forEach((node) => { if (!container.contains(node)) container.appendChild(node); });
        } else if (!container.dataset.dpContentCloned) {
          const template = root.querySelector(`template[data-dp-checkout-grid-template="${String(block.id).replace(/"/g, '\"')}"]`);
          if (template) container.appendChild(template.content.cloneNode(true));
          container.dataset.dpContentCloned = '1';
        }
        const meaningfulSelector = block.type === 'shipping'
          ? 'input:not([type="hidden"]),select,textarea,button,.shipping_address .form-row'
          : (block.type === 'additional'
            ? '.form-row,.dp-woo-custom-group,input:not([type="hidden"]),select,textarea,button'
            : 'input:not([type="hidden"]),select,textarea,button,table,img,hr,blockquote,li,a');
        const hasVisibleContent = Boolean(container.querySelector(meaningfulSelector) || String(container.textContent || '').trim());
        container.hidden = !hasVisibleContent;
      });
      form.querySelectorAll('#customer_details > .col-1:empty,#customer_details > .col-2:empty,#customer_details:empty,#order_review:empty').forEach((node) => { node.hidden = true; });
    };

    const zone = (name) => grid.querySelector(`[data-dp-checkout-grid-zone="${name}"]`);
    const place = (mobile) => {
      const order = mobile ? (config.mobile || []) : [...(config.left || []), ...(config.right || [])];
      if (mobile) {
        order.forEach((id) => { const item = containers.get(id); if (item) zone('mobile').appendChild(item); });
      } else {
        (config.left || []).forEach((id) => { const item = containers.get(id); if (item) zone('left').appendChild(item); });
        (config.right || []).forEach((id) => { const item = containers.get(id); if (item) zone('right').appendChild(item); });
      }
      grid.classList.toggle('is-mobile', mobile);
      zone('left').classList.toggle('is-sticky', !mobile && config.sticky === 'left');
      zone('right').classList.toggle('is-sticky', !mobile && config.sticky === 'right');
    };

    let mobile = false;
    const updateResponsive = () => {
      const next = root.getBoundingClientRect().width <= Math.max(480, Math.min(1100, Number(config.mobile_breakpoint || 780)));
      if (next !== mobile || !grid.dataset.dpPlaced) {
        mobile = next;
        place(mobile);
        grid.dataset.dpPlaced = '1';
      }
    };

    fillBlocks();
    updateResponsive();
    if (window.ResizeObserver) new ResizeObserver(updateResponsive).observe(root);
    else window.addEventListener('resize', updateResponsive, { passive: true });

    // Hide WooCommerce's separate coupon form; Custom Grid uses a non-nested AJAX coupon block.
    root.querySelectorAll('.woocommerce-form-coupon-toggle, form.checkout_coupon').forEach((element) => { element.hidden = true; });

    root.addEventListener('click', (event) => {
      const button = event.target.closest('[data-dp-grid-coupon-apply]');
      if (!button || !window.jQuery || !window.wc_checkout_params) return;
      const panel = button.closest('.dp-checkout-grid-coupon');
      const input = panel?.querySelector('[data-dp-grid-coupon-code]');
      const message = panel?.querySelector('[data-dp-grid-coupon-message]');
      const couponCode = String(input?.value || '').trim();
      if (!couponCode) {
        if (message) message.textContent = __('Enter a coupon code.', '5d-powers-for-divi');
        return;
      }
      button.disabled = true;
      if (message) message.textContent = __('Applying coupon…', '5d-powers-for-divi');
      const url = window.wc_checkout_params.wc_ajax_url.toString().replace('%%endpoint%%', 'apply_coupon');
      window.jQuery.ajax({ type: 'POST', url, data: { security: window.wc_checkout_params.apply_coupon_nonce, coupon_code: couponCode } })
        .done((response) => {
          if (message) {
            const parsed = document.createElement('div');
            parsed.innerHTML = String(response || '');
            message.textContent = parsed.textContent.trim() || __('Coupon updated.', '5d-powers-for-divi');
          }
          window.jQuery(document.body).trigger('applied_coupon_in_checkout', [couponCode]);
          window.jQuery(document.body).trigger('update_checkout', { update_shipping_method: false });
        })
        .fail(() => {
          if (message) message.textContent = __('The coupon could not be applied.', '5d-powers-for-divi');
        })
        .always(() => { button.disabled = false; });
    });

    if (window.jQuery) {
      window.jQuery(document.body).on('updated_checkout', () => {
        fillBlocks();
        place(mobile);
      });
    }
  };

  const initialize = () => document.querySelectorAll('.divi-powers-checkout-layout--custom').forEach(initializeCustomGrid);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
