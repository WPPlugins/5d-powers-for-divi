(function () {
  'use strict';

  const wpI18n = window.wp?.i18n || {};
  const __ = typeof wpI18n.__ === 'function' ? wpI18n.__ : (text) => text;
  const _n = typeof wpI18n._n === 'function'
    ? wpI18n._n
    : (single, plural, count) => (Number(count) === 1 ? single : plural);
  const sprintf = typeof wpI18n.sprintf === 'function'
    ? wpI18n.sprintf
    : (format, ...values) => {
      let valueIndex = 0;
      return String(format).replace(/%%|%(?:(\d+)\$)?[dfs]/g, (match, position) => {
        if ('%%' === match) return '%';
        const index = position ? Number(position) - 1 : valueIndex++;
        return String(values[index] ?? '');
      });
    };

  const fidelityCategoryLabel = (category) => {
    const labels = {
      structure: __('Structure', '5d-powers-for-divi'),
      composition: __('Composition', '5d-powers-for-divi'),
      imagery: __('Imagery', '5d-powers-for-divi'),
      typography: __('Typography', '5d-powers-for-divi'),
      color: __('Color', '5d-powers-for-divi'),
      spacing: __('Spacing', '5d-powers-for-divi'),
      conversion_elements: __('Conversion elements', '5d-powers-for-divi'),
      design_language: __('Design language', '5d-powers-for-divi'),
      responsiveness: __('Responsiveness', '5d-powers-for-divi'),
      editability: __('Editability', '5d-powers-for-divi'),
      portability: __('Portability', '5d-powers-for-divi'),
    };
    return labels[category] || String(category || '');
  };

  const pipelineStageLabel = (stage) => {
    const labels = {
      'Full skill loaded': __('Full skill loaded', '5d-powers-for-divi'),
      'Mockup analyzed': __('Mockup analyzed', '5d-powers-for-divi'),
      'Request analyzed': __('Request analyzed', '5d-powers-for-divi'),
      'Sections compiled independently': __('Sections compiled independently', '5d-powers-for-divi'),
      'Native layout built': __('Native layout built', '5d-powers-for-divi'),
      'Native validation passed': __('Native validation passed', '5d-powers-for-divi'),
      'Private page rendered': __('Private page rendered', '5d-powers-for-divi'),
      'Rendered fidelity reviewed': __('Rendered fidelity reviewed', '5d-powers-for-divi'),
      'Mockup fidelity reviewed': __('Mockup fidelity reviewed', '5d-powers-for-divi'),
    };
    return labels[stage] || String(stage || '');
  };

  const diagnosticLabel = (kind, value) => {
    const labels = {
      stage: {
        analysis: __('Analysis', '5d-powers-for-divi'),
        generation: __('Generation', '5d-powers-for-divi'),
        render: __('Render', '5d-powers-for-divi'),
        review: __('Review', '5d-powers-for-divi'),
        completed: __('Completed', '5d-powers-for-divi'),
        failed: __('Failed', '5d-powers-for-divi'),
      },
      provider_status: {
        queued: __('Queued', '5d-powers-for-divi'),
        in_progress: __('In progress', '5d-powers-for-divi'),
        completed: __('Completed', '5d-powers-for-divi'),
        incomplete: __('Incomplete', '5d-powers-for-divi'),
        failed: __('Failed', '5d-powers-for-divi'),
        cancelled: __('Cancelled', '5d-powers-for-divi'),
        unknown: __('Unknown', '5d-powers-for-divi'),
      },
      end_reason: {
        preview_url_missing: __('Private preview URL missing', '5d-powers-for-divi'),
        preview_url_invalid: __('Private preview URL invalid', '5d-powers-for-divi'),
        capture_library_unavailable: __('Capture library unavailable', '5d-powers-for-divi'),
        review_canvas_missing: __('Review canvas missing', '5d-powers-for-divi'),
        modern_color_capture_failed: __('Modern color capture failed', '5d-powers-for-divi'),
        preview_asset_address_invalid: __('Preview asset address invalid', '5d-powers-for-divi'),
        preview_asset_not_rendered: __('Preview asset not rendered', '5d-powers-for-divi'),
        browser_capture_failed: __('Browser capture failed', '5d-powers-for-divi'),
        provider_ended_response: __('Provider ended response', '5d-powers-for-divi'),
      },
      document_state: {
        loading: __('Loading', '5d-powers-for-divi'),
        interactive: __('Interactive', '5d-powers-for-divi'),
        complete: __('Complete', '5d-powers-for-divi'),
        unavailable: __('Unavailable', '5d-powers-for-divi'),
      },
    };
    const code = String(value || '');
    return labels[kind]?.[code] || code;
  };

  try {
    if (window.top && window.top !== window) return;
  } catch (error) {
    return;
  }

  if (window.__diviPowersBuilderHubLoaded) return;
  window.__diviPowersBuilderHubLoaded = true;
  if (window.__diviPowersPowerMapLoaded) return;
  window.__diviPowersPowerMapLoaded = true;

  const state = {
    config: null,
    postId: 0,
    scan: null,
    open: false,
    loading: false,
    activeTab: 'ids',
    query: '',
    message: '',
    messageType: 'info',
    workspace: 'assistant',
    nativeDocked: false,
    selection: null,
    builderAvailable: false,
    powerMapAvailable: false,
    aiPrompt: '',
    aiScope: 'new_section',
    aiMessages: [],
    aiProposal: null,
		aiFailure: null,
    aiLoading: false,
    aiProgress: '',
    aiJobId: '',
    aiResumeChecked: false,
    aiApproval: '',
    aiResult: null,
    aiRollbackApproval: '',
    aiAction: '',
    aiRecentChecked: false,
  };

  const windows = () => {
    const result = [window];
    try {
      if (window.parent && window.parent !== window) result.push(window.parent);
    } catch (error) {}
    try {
      if (window.top && !result.includes(window.top)) result.push(window.top);
    } catch (error) {}
    return result;
  };

  const getConfig = () => {
    for (const targetWindow of windows()) {
      try {
        if (targetWindow.DiviPowersPowerMapConfig) {
          return targetWindow.DiviPowersPowerMapConfig;
        }
      } catch (error) {}
    }
    return null;
  };

  const findPostId = (config) => {
    const configured = parseInt(config?.postId || 0, 10);
    if (configured > 0) return configured;

    for (const targetWindow of windows()) {
      try {
        const candidates = [
          targetWindow.et_fb_options?.post_id,
          targetWindow.ETBuilderBackend?.postId,
          targetWindow.ETBuilderBackend?.post_id,
          targetWindow.wp?.data?.select?.('core/editor')?.getCurrentPostId?.(),
        ];

        for (const candidate of candidates) {
          const parsed = parseInt(candidate || 0, 10);
          if (parsed > 0) return parsed;
        }

        const url = new URL(targetWindow.location.href);
        for (const key of ['post', 'post_id', 'page_id']) {
          const parsed = parseInt(url.searchParams.get(key) || 0, 10);
          if (parsed > 0) return parsed;
        }

        const bodyClass = targetWindow.document?.body?.className || '';
        const match = String(bodyClass).match(/(?:page|post)-id-(\d+)/);
        if (match) return parseInt(match[1], 10);
      } catch (error) {}
    }

    return 0;
  };

  const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  const normalize = (value) => String(value || '').toLowerCase();

  const builderHubFieldIsFocused = () => {
    const active = document.activeElement;
    return Boolean(
      active
      && active.closest?.('#divi-powers-power-map')
      && active.matches?.('input, textarea, select, [contenteditable="true"]')
    );
  };

  const matchesQuery = (value) => {
    if (!state.query) return true;
    return normalize(JSON.stringify(value)).includes(normalize(state.query));
  };

  const fallbackCopyText = (value) => {
    if (!document.body || typeof document.execCommand !== 'function') return false;

    const previousFocus = document.activeElement;
    const fallback = document.createElement('textarea');
    fallback.value = value;
    fallback.setAttribute('readonly', 'readonly');
    fallback.setAttribute('aria-hidden', 'true');
    fallback.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
    document.body.appendChild(fallback);

    let copied = false;
    try {
      window.focus();
      fallback.focus({ preventScroll: true });
      fallback.select();
      if (typeof fallback.setSelectionRange === 'function') fallback.setSelectionRange(0, value.length);
      copied = document.execCommand('copy');
    } catch (error) {
      copied = false;
    } finally {
      fallback.remove();
      try {
        if (previousFocus && previousFocus !== document.body && typeof previousFocus.focus === 'function') {
          previousFocus.focus({ preventScroll: true });
        }
      } catch (error) {}
    }

    return copied;
  };

  const copyText = async (value) => {
    const text = String(value ?? '');
    try { window.focus(); } catch (error) {}

    const clipboard = window.navigator?.clipboard;
    const documentIsFocused = typeof document.hasFocus !== 'function' || document.hasFocus();
    if (documentIsFocused && window.isSecureContext && clipboard?.writeText) {
      try {
        await clipboard.writeText(text);
        return;
      } catch (error) {}
    }

    if (fallbackCopyText(text)) return;
    throw new Error(__('Copying was blocked. Click anywhere on the page, then try again.', '5d-powers-for-divi'));
  };

  if (window.__diviPowersTestHooks) window.__diviPowersTestHooks.copyText = copyText;

  const injectStyles = () => {
    if (document.getElementById('divi-powers-power-map-styles')) return;

    const style = document.createElement('style');
    style.id = 'divi-powers-power-map-styles';
    style.textContent = `
      .dp-power-map-launcher {
        position: fixed; z-index: 2147483000; top: auto; right: 18px;
        bottom: max(18px, env(safe-area-inset-bottom));
        display: inline-grid; place-items: center; width: 50px; height: 50px;
        padding: 0; border: 1px solid rgba(36,36,36,.14); border-radius: 16px;
        background: rgba(255,255,255,.97); color: #242424;
        box-shadow: 0 10px 30px rgba(0,0,0,.20), 0 0 0 1px rgba(255,255,255,.55) inset;
        font: 700 12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
        cursor: pointer; overflow: visible;
        transition: transform .16s ease, box-shadow .16s ease, opacity .16s ease;
      }
      .dp-power-map-launcher:hover,
      .dp-power-map-launcher:focus-visible {
        transform: translateY(-2px);
        box-shadow: 0 14px 36px rgba(0,0,0,.25), 0 0 0 3px rgba(141,92,255,.16);
        outline: none;
      }
      .dp-power-map-launcher.is-panel-open {
        opacity: 0; pointer-events: none; transform: translateX(12px);
      }
      .dp-power-map-launcher.has-native-launcher { display: none; }
      .dp-power-map-native-launcher {
        position: relative; color: #6d3df5 !important; cursor: pointer;
      }
      .et-vb-builder-bar-wrap > .dp-power-map-native-launcher {
        margin-top: 20px; margin-bottom: 0;
      }
      .et-vb-builder-bar-wrap > .dp-power-map-native-launcher::before {
        content: ''; position: absolute; top: -11px; left: 0; right: 0;
        border-top: 1px solid #d8dce7; pointer-events: none;
      }
      .dp-power-map-native-launcher svg { display: block; width: 24px; height: 24px; pointer-events: none; }
      .dp-power-map-native-launcher.is-panel-open { color: #3157f4 !important; }
      .dp-power-map-launcher__mark {
        display: inline-grid; place-items: center; width: 34px; height: 34px; border-radius: 11px;
        background: linear-gradient(135deg,#9b6cff,#6f3ff5); color: #fff;
        box-shadow: 0 7px 16px rgba(111,63,245,.28);
      }
      .dp-power-map-launcher__mark svg { display: block; width: 20px; height: 20px; }
      .dp-power-map-launcher__label {
        position: absolute; right: calc(100% + 10px); top: 50%;
        min-width: max-content; padding: 8px 10px; border-radius: 9px;
        background: #242424; color: #fff; box-shadow: 0 8px 22px rgba(0,0,0,.22);
        font-size: 11px; font-weight: 800; letter-spacing: .04em;
        opacity: 0; pointer-events: none; transform: translate(6px,-50%);
        transition: opacity .14s ease, transform .14s ease;
      }
      .dp-power-map-launcher__label::after {
        content: ''; position: absolute; left: 100%; top: 50%; transform: translateY(-50%);
        border: 5px solid transparent; border-left-color: #242424;
      }
      .dp-power-map-launcher:hover .dp-power-map-launcher__label,
      .dp-power-map-launcher:focus-visible .dp-power-map-launcher__label {
        opacity: 1; transform: translate(0,-50%);
      }
      .dp-power-map-panel {
        position: fixed; z-index: 2147483001; inset: 0 0 0 auto; width: min(720px, 96vw);
        box-sizing: border-box;
        display: flex; flex-direction: column; background: #f6f5fa; color: #242424;
        box-shadow: -18px 0 50px rgba(0,0,0,.24); transform: translateX(105%);
        transition: transform .22s ease; font-family: -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
      }
      .dp-power-map-panel.is-open { transform: translateX(0); }
      #divi-powers-power-map[hidden], #divi-powers-power-map [hidden] { display: none !important; }
      .dp-power-map-panel.is-native-docked {
        inset: var(--dp-native-panel-top, 0px) auto var(--dp-native-panel-bottom, 0px) var(--dp-native-rail-right, 48px);
        width: min(700px, calc(100vw - var(--dp-native-rail-right, 48px)));
        border-left: 1px solid #d8dce7; border-right: 1px solid #d8dce7;
        box-shadow: 14px 0 38px rgba(27,31,43,.16); transform: none; transition: none;
      }
      .dp-power-map-panel.is-native-docked.is-open { transform: none; }
      .dp-power-map-panel.is-native-docked .dp-power-map-header {
        padding: 17px 18px 0; border-bottom: 1px solid #d8dce7; background: #fff; color: #242936;
      }
      .dp-power-map-panel.is-native-docked .dp-power-map-kicker { color: #3157f4; }
      .dp-power-map-panel.is-native-docked .dp-power-map-header h2 { color: #242936; font-size: 18px; }
      .dp-power-map-panel.is-native-docked .dp-power-map-header p { color: #707788; }
      .dp-power-map-panel.is-native-docked .dp-power-map-close { background: #f0f2f7; color: #4b5261; }
      .dp-power-map-panel.is-native-docked .dp-power-map-workspaces { display: flex; gap: 22px; margin-top: 13px; }
      .dp-power-map-panel.is-native-docked .dp-power-map-workspace {
        position: relative; min-height: 39px; padding: 0 1px; border: 0; border-radius: 0;
        background: transparent; color: #626a7c; font-size: 12px;
      }
      .dp-power-map-panel.is-native-docked .dp-power-map-workspace.is-active { background: transparent; color: #3157f4; }
      .dp-power-map-panel.is-native-docked .dp-power-map-workspace.is-active::after {
        position: absolute; right: 0; bottom: 0; left: 0; height: 3px; border-radius: 3px 3px 0 0; background: #3157f4; content: '';
      }
      .dp-power-map-panel.is-native-docked .dp-power-map-toolbar { margin: 0 0 13px; }
      .dp-power-map-panel.is-native-docked .dp-power-map-button { border-color: #d7dce8; background: #f5f7fb; color: #384154; }
      .dp-power-map-panel * { box-sizing: border-box; }
      .dp-power-map-header { padding: 20px 20px 17px; background: #242424; color: #fff; }
      .dp-power-map-header__top { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; }
      .dp-power-map-kicker { display: block; margin-bottom: 6px; color: #cbbaff; font-size: 10px; font-weight: 800; letter-spacing: .16em; }
      .dp-power-map-header h2 { margin: 0; color: #fff; font-size: 23px; line-height: 1.15; }
      .dp-power-map-header p { margin: 7px 0 0; color: rgba(255,255,255,.68); font-size: 12px; line-height: 1.5; }
      .dp-power-map-close { flex: 0 0 auto; width: 34px; height: 34px; padding: 0; border: 0; border-radius: 10px; background: rgba(255,255,255,.1); color: #fff; font-size: 22px; cursor: pointer; }
      .dp-power-map-toolbar { display: flex; gap: 8px; margin-top: 16px; }
      .dp-power-map-workspaces { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 16px; }
      .dp-power-map-workspace { flex: 1 1 auto; min-height: 35px; padding: 0 10px; border: 1px solid rgba(255,255,255,.18); border-radius: 9px; background: rgba(255,255,255,.08); color: rgba(255,255,255,.75); font-size: 10px; font-weight: 800; cursor: pointer; }
      .dp-power-map-workspace.is-active { border-color: #9d79ff; background: #7a48f4; color: #fff; }
      .dp-power-map-button {
        appearance: none; min-height: 34px; padding: 0 12px; border: 1px solid rgba(255,255,255,.16);
        border-radius: 9px; background: rgba(255,255,255,.08); color: #fff; font-size: 11px; font-weight: 700; cursor: pointer;
      }
      .dp-power-map-button:hover { background: rgba(255,255,255,.15); }
      .dp-power-map-button:disabled { opacity: .45; cursor: default; }
      .dp-builder-ai__connect [data-chatgpt-guide-open] { margin-top: 9px; background: #fff; border-color: #c9bedf; color: #56329c; }
      .dp-power-map-body { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 16px 18px 28px; }
      .dp-power-map-summary { display: grid; grid-template-columns: repeat(5,minmax(0,1fr)); gap: 7px; margin-bottom: 12px; }
      .dp-power-map-stat { padding: 10px 5px; border: 1px solid #e1dfe8; border-radius: 11px; background: #fff; text-align: center; }
      .dp-power-map-stat strong { display: block; font-size: 18px; line-height: 1; }
      .dp-power-map-stat span { display: block; margin-top: 5px; color: #777282; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; }
      .dp-power-map-notice { margin-bottom: 12px; padding: 11px 13px; border-radius: 10px; background: #eee9ff; color: #4f358d; font-size: 11px; line-height: 1.5; }
      .dp-power-map-message { margin-bottom: 12px; padding: 11px 13px; border-radius: 10px; font-size: 11px; line-height: 1.5; }
      .dp-power-map-message--success { background: #e4f7eb; color: #176235; }
      .dp-power-map-message--error { background: #fde8e8; color: #8b2020; }
      .dp-power-map-message--info { background: #e9f0ff; color: #294d91; }
      .dp-power-map-tabs { display: grid; grid-template-columns: repeat(4,1fr); gap: 6px; margin-bottom: 10px; }
      .dp-power-map-tab { min-height: 34px; padding: 0 6px; border: 1px solid #ddd9e7; border-radius: 9px; background: #fff; color: #5c5766; font-size: 10px; font-weight: 800; cursor: pointer; }
      .dp-power-map-tab.is-active { border-color: #8d5cff; background: #8d5cff; color: #fff; }
      .dp-power-map-search { width: 100%; height: 38px; margin-bottom: 12px; padding: 0 12px; border: 1px solid #d9d5e3; border-radius: 10px; background: #fff; color: #242424; font-size: 12px; outline: none; }
      .dp-power-map-search:focus { border-color: #8d5cff; box-shadow: 0 0 0 3px rgba(141,92,255,.14); }
      .dp-power-map-list { display: grid; gap: 10px; }
      .dp-power-map-card { overflow: hidden; border: 1px solid #dfdce6; border-radius: 13px; background: #fff; box-shadow: 0 4px 14px rgba(36,36,36,.04); }
      .dp-power-map-card__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 13px 14px 10px; }
      .dp-power-map-card__title { min-width: 0; }
      .dp-power-map-card__title code { display: block; overflow: hidden; color: #5530b9; font-size: 13px; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
      .dp-power-map-card__title strong { display: block; font-size: 13px; line-height: 1.3; }
      .dp-power-map-card__title small { display: block; margin-top: 4px; color: #817b89; font-size: 10px; }
      .dp-power-map-card__body { padding: 0 14px 13px; }
      .dp-power-map-section-label { margin: 9px 0 6px; color: #847e8c; font-size: 9px; font-weight: 900; letter-spacing: .1em; text-transform: uppercase; }
      .dp-power-map-row { display: flex; align-items: flex-start; gap: 8px; padding: 7px 9px; border-radius: 8px; background: #f7f6fa; font-size: 10px; line-height: 1.4; }
      .dp-power-map-row + .dp-power-map-row { margin-top: 5px; }
      .dp-power-map-row strong { display: block; font-size: 10px; }
      .dp-power-map-row span { color: #777282; }
      .dp-power-map-badges { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 5px; }
      .dp-power-map-badge { display: inline-flex; align-items: center; min-height: 21px; padding: 0 7px; border-radius: 999px; background: #efedf3; color: #5e5966; font-size: 8px; font-weight: 900; letter-spacing: .05em; text-transform: uppercase; }
      .dp-power-map-badge--error { background: #ffe1e1; color: #9b2323; }
      .dp-power-map-badge--warning { background: #fff0cb; color: #805a00; }
      .dp-power-map-badge--success { background: #dcf6e5; color: #176235; }
      .dp-power-map-badge--info { background: #e6edff; color: #31539b; }
      .dp-power-map-actions { display: flex; gap: 6px; padding: 10px 14px 13px; border-top: 1px solid #eeeaf2; }
      .dp-power-map-action { min-height: 30px; padding: 0 10px; border: 1px solid #d9d5e3; border-radius: 8px; background: #fff; color: #403b47; font-size: 9px; font-weight: 800; cursor: pointer; }
      .dp-power-map-action:hover { border-color: #8d5cff; color: #6338d1; }
      .dp-power-map-action--primary { border-color: #8d5cff; background: #8d5cff; color: #fff; }
      .dp-power-map-empty { padding: 28px 20px; border: 1px dashed #ccc7d5; border-radius: 12px; color: #7b7584; text-align: center; font-size: 12px; line-height: 1.6; }
      .dp-builder-hub-status { display: flex; align-items: center; gap: 7px; margin-bottom: 12px; color: #23724c; font-size: 11px; font-weight: 800; }
      .dp-builder-hub-status::before { width: 8px; height: 8px; border-radius: 999px; background: #2b9866; content: ''; }
      .dp-builder-hub-context { padding: 14px; border: 1px solid #dfd9ec; border-radius: 13px; background: #fff; }
      .dp-builder-hub-context small { display: block; margin-bottom: 5px; color: #81798d; font-size: 9px; font-weight: 850; letter-spacing: .08em; text-transform: uppercase; }
      .dp-builder-hub-context strong { display: block; color: #2c2437; font-size: 14px; line-height: 1.4; }
      .dp-builder-hub-context p { max-height: 120px; margin: 9px 0 0; overflow: auto; color: #716a7c; font-size: 11px; line-height: 1.55; }
      .dp-builder-hub-details { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 8px; margin-top: 10px; }
      .dp-builder-hub-detail { padding: 10px; border-radius: 9px; background: #f3f0f8; }
      .dp-builder-hub-detail span { display: block; color: #81798d; font-size: 8px; font-weight: 800; text-transform: uppercase; }
      .dp-builder-hub-detail code { display: block; margin-top: 4px; overflow: hidden; color: #5637a6; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
      .dp-builder-hub-actions { display: flex; gap: 8px; margin-top: 12px; }
      .dp-builder-hub-actions button { flex: 1; min-height: 36px; border: 0; border-radius: 9px; background: #6d3df5; color: #fff; font-size: 10px; font-weight: 800; cursor: pointer; }
      .dp-builder-hub-actions button:last-child { background: #ece7f5; color: #503c75; }
      .dp-builder-hub-coming { margin-top: 12px; padding: 13px; border-radius: 11px; background: linear-gradient(135deg,#272039,#4d327f); color: #fff; font-size: 11px; line-height: 1.55; }
      .dp-builder-ai { margin-top: 12px; padding: 14px; border: 1px solid #dfd9ec; border-radius: 13px; background: #fff; }
      .dp-builder-ai label { display: block; margin-bottom: 7px; color: #2c2437; font-size: 12px; font-weight: 850; }
      .dp-builder-ai textarea { width: 100%; min-height: 112px; padding: 11px 12px; resize: vertical; border: 1px solid #d9d3e3; border-radius: 10px; background: #fff; color: #2c2732; font: 12px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; outline: none; }
      .dp-builder-ai textarea:focus { border-color: #7b4cf5; box-shadow: 0 0 0 3px rgba(123,76,245,.13); }
      .dp-builder-ai textarea:disabled { background: #f5f3f8; color: #8a8491; }
      .dp-builder-ai__actions { display: flex; align-items: center; gap: 9px; margin-top: 10px; }
      .dp-builder-ai__submit { min-height: 38px; padding: 0 15px; border: 0; border-radius: 9px; background: #6d3df5; color: #fff; font-size: 11px; font-weight: 850; cursor: pointer; }
      .dp-builder-ai__submit:disabled { opacity: .55; cursor: wait; }
      .dp-builder-ai__privacy { margin: 9px 0 0; color: #7b7483; font-size: 9px; line-height: 1.5; }
      .dp-builder-ai-intro { padding: 15px; border: 1px solid #ded8eb; border-radius: 13px; background: linear-gradient(135deg,#fff,#f2edff); }
      .dp-builder-ai-intro small { display: block; margin-bottom: 5px; color: #7554c6; font-size: 9px; font-weight: 900; letter-spacing: .08em; text-transform: uppercase; }
      .dp-builder-ai-intro strong { display: block; color: #2d2538; font-size: 15px; line-height: 1.35; }
      .dp-builder-ai-intro p { margin: 7px 0 0; color: #6f6878; font-size: 11px; line-height: 1.55; }
      .dp-builder-ai-scopes { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 8px; margin: 12px 0; }
      .dp-builder-ai-scope { min-height: 82px; padding: 11px; border: 1px solid #ddd7e6; border-radius: 11px; background: #fff; color: #514a5b; text-align: left; cursor: pointer; }
      .dp-builder-ai-scope strong { display: block; color: #302839; font-size: 11px; }
      .dp-builder-ai-scope span { display: block; margin-top: 4px; font-size: 9px; line-height: 1.4; }
      .dp-builder-ai-scope.is-active { border-color: #7141f5; background: #f0eaff; box-shadow: 0 0 0 2px rgba(113,65,245,.1); }
      .dp-builder-ai-contextline { display: flex; flex-wrap: wrap; gap: 7px; margin: 0 0 11px; }
      .dp-builder-ai-contextline span { padding: 6px 8px; border-radius: 999px; background: #f1eef6; color: #5e5668; font-size: 9px; font-weight: 750; }
      .dp-builder-ai-chat { display: grid; gap: 8px; margin-bottom: 12px; }
      .dp-builder-ai-chat__message { max-width: 88%; padding: 10px 12px; border-radius: 12px; font-size: 10px; line-height: 1.5; }
      .dp-builder-ai-chat__message--user { justify-self: end; background: #6d3df5; color: #fff; border-bottom-right-radius: 4px; }
      .dp-builder-ai-chat__message--assistant { justify-self: start; background: #efebf6; color: #4d4656; border-bottom-left-radius: 4px; }
		.dp-builder-ai-chat__message--progress { display: flex; align-items: center; gap: 8px; max-width: 100%; background: #eee9ff; color: #4f358d; }
		.dp-builder-ai-chat__message--progress .dp-power-map-spinner { flex: 0 0 auto; width: 16px; height: 16px; margin: 0; }
		.dp-builder-ai-chat__message--status { max-width: 100%; background: #f5f2fa; color: #6d6576; }
		.dp-builder-ai-failure { margin: 0 0 12px; padding: 12px; border: 1px solid #e8c6c6; border-radius: 11px; background: #fff6f6; color: #5d3030; }
		.dp-builder-ai-failure strong { display: block; margin-bottom: 5px; font-size: 11px; }
		.dp-builder-ai-failure p { margin: 0 0 8px; font-size: 9px; line-height: 1.5; }
		.dp-builder-ai-failure__scores { display: flex; flex-wrap: wrap; gap: 5px; margin: 8px 0; }
		.dp-builder-ai-failure__scores span { padding: 5px 7px; border-radius: 999px; background: #f1dddd; color: #713939; font-size: 8px; font-weight: 800; text-transform: capitalize; }
		.dp-builder-ai-failure ul { margin: 7px 0 0 16px; padding: 0; font-size: 9px; line-height: 1.5; }
      .dp-builder-ai-warning { margin: 9px 0 0; padding: 9px 10px; border-radius: 8px; background: #fff2d4; color: #715409; font-size: 9px; line-height: 1.45; }
      .dp-builder-ai__connect { display: block; margin-top: 12px; padding: 13px; border-radius: 11px; background: #fff4cf; color: #694f05; font-size: 11px; line-height: 1.55; }
      .dp-builder-ai__connect a { color: #5130a9; font-weight: 850; }
      .dp-builder-ai-proposal { margin-top: 12px; overflow: hidden; border: 1px solid #cde8d7; border-radius: 13px; background: #fff; }
      .dp-builder-ai-proposal__head { padding: 14px; background: #e9f8ee; color: #164f32; }
      .dp-builder-ai-proposal__head small { display: block; margin-bottom: 4px; font-size: 8px; font-weight: 900; letter-spacing: .1em; text-transform: uppercase; }
      .dp-builder-ai-proposal__head strong { display: block; font-size: 13px; line-height: 1.4; }
      .dp-builder-ai-proposal__body { padding: 14px; }
      .dp-builder-ai-proposal__body h3 { margin: 0 0 7px; color: #2c2437; font-size: 11px; }
      .dp-builder-ai-proposal__body ul { margin: 0 0 13px 17px; color: #655f6d; font-size: 10px; line-height: 1.55; }
      .dp-builder-ai-safety { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 7px; margin: 12px 0; }
      .dp-builder-ai-safety span { padding: 9px; border-radius: 8px; background: #f4f1f8; color: #5c5367; font-size: 9px; font-weight: 750; }
      .dp-builder-ai-approval { padding: 11px; border-radius: 9px; background: #282133; color: #fff; }
      .dp-builder-ai-approval small { display: block; margin-bottom: 5px; color: #cbbaff; font-size: 8px; font-weight: 850; letter-spacing: .08em; text-transform: uppercase; }
      .dp-builder-ai-approval code { display: block; overflow-wrap: anywhere; color: #fff; font-size: 9px; line-height: 1.45; }
      .dp-builder-ai-confirm { margin-top: 10px; padding: 11px; border: 1px solid #ded8e8; border-radius: 10px; background: #faf9fc; }
      .dp-builder-ai-confirm label { display: block; margin-bottom: 6px; color: #4e4558; font-size: 9px; font-weight: 850; }
      .dp-builder-ai-confirm input { width: 100%; height: 36px; padding: 0 10px; border: 1px solid #d6d0df; border-radius: 8px; background: #fff; color: #2c2732; font: 9px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace; outline: none; }
      .dp-builder-ai-confirm input:focus { border-color: #7b4cf5; box-shadow: 0 0 0 3px rgba(123,76,245,.12); }
      .dp-builder-ai-confirm p { margin: 7px 0 0; color: #776f80; font-size: 9px; line-height: 1.45; }
      .dp-builder-ai-proposal__buttons { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
      .dp-builder-ai-proposal__buttons button { min-height: 32px; padding: 0 10px; border: 1px solid #d7d1df; border-radius: 8px; background: #fff; color: #4c3b6f; font-size: 9px; font-weight: 850; cursor: pointer; }
      .dp-builder-ai-proposal__buttons button[data-builder-ai-apply] { border-color: #6d3df5; background: #6d3df5; color: #fff; }
      .dp-builder-ai-proposal__buttons button[data-builder-ai-rollback] { border-color: #d78a8a; color: #8a2525; }
      .dp-builder-ai-proposal__buttons button:disabled { opacity: .48; cursor: not-allowed; }
      .dp-builder-ai-result { margin-top: 12px; overflow: hidden; border: 1px solid #bfe1cb; border-radius: 13px; background: #fff; }
      .dp-builder-ai-result__head { padding: 15px; background: linear-gradient(135deg,#daf3e3,#edf9f1); color: #155331; }
      .dp-builder-ai-result__head small { display: block; margin-bottom: 4px; font-size: 8px; font-weight: 900; letter-spacing: .1em; text-transform: uppercase; }
      .dp-builder-ai-result__head strong { display: block; font-size: 14px; line-height: 1.4; }
      .dp-builder-ai-result__body { padding: 14px; color: #625b69; font-size: 10px; line-height: 1.55; }
      .dp-builder-ai-result__body > p { margin: 0 0 11px; }
      .dp-builder-ai-result__revision { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 7px; margin-bottom: 11px; }
      .dp-builder-ai-result__revision span { padding: 9px; border-radius: 8px; background: #f3f0f7; color: #554d60; font-size: 9px; font-weight: 750; }
      .dp-builder-ai-rollback { margin-top: 12px; padding-top: 12px; border-top: 1px solid #e7e2eb; }
      .dp-builder-ai-rollback h3 { margin: 0 0 6px; color: #3e3547; font-size: 11px; }
      .dp-builder-ai-proposal details { margin-top: 11px; color: #716a79; font-size: 9px; }
      .dp-builder-ai-proposal summary { color: #5637a6; font-weight: 800; cursor: pointer; }
      .dp-builder-ai-diff { max-height: 180px; margin-top: 8px; overflow: auto; padding: 9px; border-radius: 8px; background: #f7f5fa; }
      .dp-builder-ai-diff code { display: block; white-space: pre-wrap; overflow-wrap: anywhere; color: #5d5763; font-size: 8px; line-height: 1.45; }
      .dp-power-map-loading { display: grid; place-items: center; min-height: 260px; color: #6e6878; font-size: 12px; }
      .dp-power-map-spinner { width: 28px; height: 28px; margin-bottom: 12px; border: 3px solid #e0dbea; border-top-color: #8d5cff; border-radius: 50%; animation: dpPowerMapSpin .7s linear infinite; }
      .dp-power-map-footer { flex: 0 0 auto; padding: 11px 18px; border-top: 1px solid #ddd9e6; background: #fff; color: #777282; font-size: 9px; line-height: 1.5; }
      @keyframes dpPowerMapSpin { to { transform: rotate(360deg); } }
      @media (max-width: 600px) {
        .dp-power-map-launcher {
          right: 12px; bottom: max(12px, env(safe-area-inset-bottom));
          width: 46px; height: 46px; border-radius: 15px;
        }
        .dp-power-map-launcher__mark { width: 31px; height: 31px; border-radius: 10px; }
        .dp-power-map-launcher__label { display: none; }
        .dp-power-map-panel { width: 100vw; }
        .dp-power-map-panel.is-native-docked { width: calc(100vw - var(--dp-native-rail-right, 48px)); }
        .dp-builder-ai-scopes { grid-template-columns: 1fr; }
      }
    `;
    document.head.appendChild(style);
  };

  let nativeMountQueued = false;
  let nativeToolbarObserver = null;
  let nativeRailListenerBound = false;
  let nativeRailResizeObserver = null;
  let observedNativeRail = null;

  const nativeControlLabel = (element) => [
    element?.getAttribute?.('aria-label'),
    element?.getAttribute?.('title'),
    element?.getAttribute?.('data-tooltip'),
    element?.getAttribute?.('data-tooltip-content'),
    element?.getAttribute?.('data-tip'),
  ].filter(Boolean).join(' ');

  const findNativeAiAgentControl = () => {
    const nativeClassControl = document.querySelector('button.et-vb-builder-bar-button--divi-ai-agent');
    if (nativeClassControl) {
      const rect = nativeClassControl.getBoundingClientRect?.();
      if (rect && rect.width >= 20 && rect.width <= 90 && rect.height >= 20 && rect.height <= 90 && rect.left >= 0 && rect.left < 96 && rect.right <= 120) {
        return nativeClassControl;
      }
    }

    const candidates = Array.from(document.querySelectorAll('button, [role="button"], [aria-label], [title]'));
    const direct = candidates.filter((candidate) => {
      if (candidate.closest?.('#divi-powers-power-map') || candidate.id === 'divi-powers-power-map-launcher') return false;
      if (!/\bai\s*agent\b/i.test(nativeControlLabel(candidate))) return false;
      const rect = candidate.getBoundingClientRect?.();
      return Boolean(
        rect && rect.width >= 20 && rect.width <= 90 && rect.height >= 20 && rect.height <= 90
        && rect.left >= 0 && rect.left < 96 && rect.right <= 120
      );
    });
    if (direct.length) {
      return direct.sort((a, b) => {
        const aRect = a.getBoundingClientRect();
        const bRect = b.getBoundingClientRect();
        return (aRect.left + aRect.width / 2) - (bRect.left + bRect.width / 2);
      })[0];
    }

    const textMatch = Array.from(document.querySelectorAll('[role="tooltip"], [class*="tooltip"], button span, [role="button"] span')).find((element) => {
      if (element.children.length || normalize(element.textContent).trim() !== 'ai agent') return false;
      const control = element.closest?.('button, [role="button"]');
      if (!control) return false;
      const rect = control.getBoundingClientRect?.();
      return Boolean(rect && rect.width <= 90 && rect.height <= 90 && rect.left >= 0 && rect.left < 96 && rect.right <= 120);
    });
    return textMatch?.closest?.('button, [role="button"]') || null;
  };

  const nativeRailElement = (control) => {
    const rail = control?.closest?.('.et-vb-builder-bar-wrap');
    if (rail) return rail;
    let current = control?.parentElement || null;
    let best = null;
    for (let depth = 0; current && depth < 8; depth += 1, current = current.parentElement) {
      const rect = current.getBoundingClientRect?.();
      if (!rect || rect.width <= 0 || rect.height <= 0) continue;
      if (rect.left >= 0 && rect.left < 100 && rect.width <= 140 && rect.height >= 260) best = current;
    }
    return best;
  };

  const observeNativeRailGeometry = (rail) => {
    if (rail === observedNativeRail) return;
    nativeRailResizeObserver?.disconnect();
    observedNativeRail = rail;
    if (rail && typeof ResizeObserver === 'function') {
      if (!nativeRailResizeObserver) nativeRailResizeObserver = new ResizeObserver(queueNativeBuilderMount);
      nativeRailResizeObserver.observe(rail);
    }
  };

  const updateNativePanelGeometry = () => {
    const nativeLauncher = document.getElementById('divi-powers-native-launcher');
    const panel = document.getElementById('divi-powers-power-map');
    const fallback = document.getElementById('divi-powers-power-map-launcher');
    const rail = nativeRailElement(nativeLauncher);
    const bounds = rail?.getBoundingClientRect?.();
    const connected = Boolean(nativeLauncher?.isConnected && bounds?.width > 0 && bounds?.height > 0);
    observeNativeRailGeometry(connected ? rail : null);
    state.nativeDocked = connected;
    panel?.classList.toggle('is-native-docked', connected);
    fallback?.classList.toggle('has-native-launcher', connected);
    if (!connected) {
      if (!state.config?.drawerFallbackEnabled && state.open) {
        togglePanel(false);
      }
      return;
    }

    // Preserve fractional CSS pixels so browser zoom cannot introduce a seam.
    document.documentElement.style.setProperty('--dp-native-rail-right', `${bounds.right}px`);
    document.documentElement.style.setProperty('--dp-native-panel-top', `${Math.max(0, bounds.top)}px`);
    document.documentElement.style.setProperty('--dp-native-panel-bottom', `${Math.max(0, window.innerHeight - bounds.bottom)}px`);
  };

  const mountNativeBuilderControl = () => {
    nativeMountQueued = false;
    const existing = document.getElementById('divi-powers-native-launcher');
    if (existing?.isConnected) {
      const rail = nativeRailElement(existing);
      if (rail && rail.lastElementChild !== existing) rail.appendChild(existing);
      updateNativePanelGeometry();
      return true;
    }

    const agentControl = findNativeAiAgentControl();
    const rail = nativeRailElement(agentControl);
    if (!rail) {
      updateNativePanelGeometry();
      return false;
    }

    const nativeLauncher = document.createElement('button');
    nativeLauncher.type = 'button';
    nativeLauncher.id = 'divi-powers-native-launcher';
    nativeLauncher.className = 'et-vb-builder-bar-button dp-power-map-native-launcher';
    nativeLauncher.setAttribute('aria-label', __('5D Powers for Divi', '5d-powers-for-divi'));
    nativeLauncher.setAttribute('title', __('5D Powers for Divi', '5d-powers-for-divi'));
    nativeLauncher.setAttribute('aria-controls', 'divi-powers-power-map');
    nativeLauncher.setAttribute('aria-expanded', state.open ? 'true' : 'false');
    nativeLauncher.classList.toggle('is-panel-open', state.open);
    nativeLauncher.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="6" cy="6" r="2.25"></circle><circle cx="18" cy="6" r="2.25"></circle><circle cx="12" cy="18" r="2.25"></circle>
        <path d="M8 7.2l2.8 7.5M16 7.2l-2.8 7.5M8.3 6h7.4"></path>
      </svg>`;
    nativeLauncher.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      state.workspace = 'assistant';
      render();
      togglePanel(!state.open);
    }, true);
    rail.appendChild(nativeLauncher);
    updateNativePanelGeometry();
    return true;
  };

  const queueNativeBuilderMount = () => {
    if (nativeMountQueued) return;
    nativeMountQueued = true;
    window.requestAnimationFrame(() => mountNativeBuilderControl());
  };

  const observeNativeBuilderToolbar = () => {
    mountNativeBuilderControl();
    if (nativeToolbarObserver || !document.body) return;
    nativeToolbarObserver = new MutationObserver((mutations) => {
      if (mutations.some((mutation) => mutation.type === 'childList'
        || mutation.target === observedNativeRail
        || mutation.attributeName === 'aria-label' || mutation.attributeName === 'title')) queueNativeBuilderMount();
    });
    nativeToolbarObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label', 'title', 'style', 'class'] });
    if (!nativeRailListenerBound) {
      document.addEventListener('click', (event) => {
        const control = event.target?.closest?.('.et-vb-builder-bar-button');
        if (state.open && control && control.id !== 'divi-powers-native-launcher') togglePanel(false);
      }, true);
      nativeRailListenerBound = true;
    }
    window.addEventListener('resize', updateNativePanelGeometry, { passive: true });
  };

  const createUi = () => {
    if (document.getElementById('divi-powers-power-map')) return;

    document.querySelectorAll('#divi-powers-builder-bridge, #divi-powers-builder-bridge-launcher, .divi-powers-builder-bridge-launcher, [data-divi-powers-builder-dock]').forEach((legacy) => legacy.remove());

    injectStyles();

    const launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.className = 'dp-power-map-launcher';
    launcher.id = 'divi-powers-power-map-launcher';
    launcher.innerHTML = `
      <span class="dp-power-map-launcher__mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="6" cy="6" r="2.25"></circle>
          <circle cx="18" cy="6" r="2.25"></circle>
          <circle cx="12" cy="18" r="2.25"></circle>
          <path d="M8 7.2l2.8 7.5M16 7.2l-2.8 7.5M8.3 6h7.4"></path>
        </svg>
      </span>
      <span class="dp-power-map-launcher__label">${escapeHtml(__('5D Powers for Divi', '5d-powers-for-divi'))}</span>
    `;
    launcher.setAttribute('aria-controls', 'divi-powers-power-map');
    launcher.setAttribute('aria-label', __('Open 5D Powers for Divi Builder Hub', '5d-powers-for-divi'));
    launcher.setAttribute('title', __('5D Powers for Divi', '5d-powers-for-divi'));
    launcher.setAttribute('aria-expanded', 'false');

    const panel = document.createElement('aside');
    panel.id = 'divi-powers-power-map';
    panel.className = 'dp-power-map-panel';
    panel.hidden = true;
    panel.setAttribute('inert', '');
    panel.setAttribute('aria-hidden', 'true');
    panel.setAttribute('aria-label', __('5D Powers for Divi Builder Hub', '5d-powers-for-divi'));
    panel.innerHTML = `
      <header class="dp-power-map-header">
        <div class="dp-power-map-header__top">
          <div>
            <span class="dp-power-map-kicker">${escapeHtml(__('5D POWERS FOR DIVI', '5d-powers-for-divi'))}</span>
            <h2 data-builder-hub-title>${escapeHtml(__('5D Powers for Divi', '5d-powers-for-divi'))}</h2>
            <p data-builder-hub-description>${escapeHtml(__('Build, inspect, and manage the current Divi page.', '5d-powers-for-divi'))}</p>
          </div>
          <button type="button" class="dp-power-map-close" aria-label="${escapeHtml(__('Close 5D Powers for Divi', '5d-powers-for-divi'))}">×</button>
        </div>
        <div class="dp-power-map-workspaces">
          <button type="button" class="dp-power-map-workspace is-active" data-builder-workspace="assistant">${escapeHtml(__('AI Builder', '5d-powers-for-divi'))}</button>
          <button type="button" class="dp-power-map-workspace" data-builder-workspace="map">${escapeHtml(__('Power Map', '5d-powers-for-divi'))}</button>
          <button type="button" class="dp-power-map-workspace" data-builder-workspace="guide">${escapeHtml(__('ChatGPT Guide', '5d-powers-for-divi'))}</button>
        </div>
        <div class="dp-power-map-toolbar" data-power-map-toolbar hidden>
          <button type="button" class="dp-power-map-button" data-power-map-refresh>${escapeHtml(__('Scan latest saved version', '5d-powers-for-divi'))}</button>
        </div>
      </header>
      <div class="dp-power-map-body"></div>
      <footer class="dp-power-map-footer" data-builder-hub-footer>${escapeHtml(__('Every AI design is staged for review. Nothing reaches the saved page without exact approval.', '5d-powers-for-divi'))}</footer>
    `;

    const fallbackEnabled = Boolean(state.config?.drawerFallbackEnabled);
    if (fallbackEnabled) document.body.appendChild(launcher);
    document.body.appendChild(panel);
    observeNativeBuilderToolbar();

    if (fallbackEnabled) launcher.addEventListener('click', () => togglePanel(true));
    panel.querySelector('.dp-power-map-close').addEventListener('click', () => togglePanel(false));
    panel.querySelector('[data-power-map-refresh]').addEventListener('click', () => scanPage());
    panel.addEventListener('click', handlePanelClick);
    panel.addEventListener('input', handlePanelInput);
    panel.addEventListener('submit', handlePanelSubmit);
    panel.addEventListener('pointerdown', (event) => event.stopPropagation());
    panel.addEventListener('pointerup', (event) => event.stopPropagation());
    panel.addEventListener('focusin', (event) => event.stopPropagation());
    panel.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if ('Escape' === event.key) togglePanel(false);
    });
    panel.addEventListener('keyup', (event) => event.stopPropagation());
    panel.addEventListener('keypress', (event) => event.stopPropagation());

    document.addEventListener('keydown', (event) => {
      if ('Escape' === event.key && state.open) togglePanel(false);
    });
  };

  const togglePanel = (open) => {
    const panel = document.getElementById('divi-powers-power-map');
    const launcher = document.getElementById('divi-powers-power-map-launcher');
    if (!panel) return;

    if (open && !document.getElementById('divi-powers-native-launcher') && !state.config?.drawerFallbackEnabled) {
      mountNativeBuilderControl();
      if (!document.getElementById('divi-powers-native-launcher')) return;
    }

    if (open) updateNativePanelGeometry();
    if (open && !state.nativeDocked && !state.config?.drawerFallbackEnabled) return;
    if (!open && panel.contains(document.activeElement)) {
      (document.getElementById('divi-powers-native-launcher') || launcher)?.focus({ preventScroll: true });
    }
    state.open = open;
    panel.hidden = !open;
    panel.toggleAttribute('inert', !open);
    panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    panel.classList.toggle('is-open', open);
    launcher?.setAttribute('aria-expanded', open ? 'true' : 'false');
    launcher?.classList.toggle('is-panel-open', open);
    launcher?.setAttribute('aria-label', open
      ? __('5D Powers for Divi Builder Hub is open', '5d-powers-for-divi')
      : __('Open 5D Powers for Divi Builder Hub', '5d-powers-for-divi'));
    const nativeLauncher = document.getElementById('divi-powers-native-launcher');
    nativeLauncher?.setAttribute('aria-expanded', open ? 'true' : 'false');
    nativeLauncher?.classList.toggle('is-panel-open', open);

    if (open && 'map' === state.workspace && !state.scan && !state.loading) scanPage();
    if (open && 'assistant' === state.workspace) {
			loadRecentAiResult();
			resumePendingAiProposal();
		}
  };

  const ajax = async (action, values = {}, files = [], fileField = 'files[]') => {
    const config = state.config || getConfig();
    if (!config?.ajaxUrl || !config?.nonce) {
      throw new Error(__('5D Powers for Divi could not connect to this Visual Builder window.', '5d-powers-for-divi'));
    }

    const body = new FormData();
    body.append('action', action);
    body.append('nonce', config.nonce);
    body.append('post_id', String(state.postId || 0));
    Object.entries(values).forEach(([key, value]) => body.append(key, String(value ?? '')));
    files.forEach((file) => body.append(fileField, file, file.name));

    const response = await fetch(config.ajaxUrl, {
      method: 'POST',
      credentials: 'same-origin',
      body,
    });

		const raw = await response.text();
		let json = null;
		try {
			json = raw ? JSON.parse(raw) : null;
		} catch (error) {}
		if (!json || !json.success) {
			let serverMessage;
			if (response.status >= 500) {
				serverMessage = 'divi_powers_builder_ai_poll' === action
					? __('WordPress could not check the background build yet. 5D Powers for Divi will try again without changing the page.', '5d-powers-for-divi')
					: __('WordPress could not start the protected AI build. Nothing was staged or changed.', '5d-powers-for-divi');
			} else {
				/* translators: %s: HTTP response status code. */
				serverMessage = sprintf(__('5D Powers for Divi request failed (%s).', '5d-powers-for-divi'), response.status);
			}
			const error = new Error(json?.data?.message || serverMessage);
			error.code = json?.data?.code || '';
			error.status = response.status;
			error.details = json?.data?.details || null;
			throw error;
    }

    return json.data;
  };

	const wait = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));
	const setAiProgress = (message) => {
		const text = String(message || __('The protected native Divi build is continuing in the background…', '5d-powers-for-divi'));
		state.aiProgress = text;
		for (let index = state.aiMessages.length - 1; index >= 0; index -= 1) {
			if (state.aiMessages[index]?.progress) {
				state.aiMessages[index].text = text;
				return;
			}
		}
		state.aiMessages.push({ role: 'assistant', text, progress: true });
	};
	const settleAiProgress = () => {
		for (let index = state.aiMessages.length - 1; index >= 0; index -= 1) {
			if (state.aiMessages[index]?.progress) {
				state.aiMessages[index].progress = false;
				state.aiMessages[index].status = true;
				break;
			}
		}
		state.aiProgress = '';
	};
	let html2CanvasPromise = null;
	const loadHtml2Canvas = () => {
		if (typeof window.html2canvas === 'function') return Promise.resolve(window.html2canvas);
		if (html2CanvasPromise) return html2CanvasPromise;
		const config = state.config || getConfig();
		if (!config?.previewCaptureScriptUrl) return Promise.reject(new Error(__('The private visual-review library is unavailable.', '5d-powers-for-divi')));
		html2CanvasPromise = new Promise((resolve, reject) => {
			const existing = document.querySelector('script[data-divi-powers-html2canvas]');
			if (existing) {
				existing.addEventListener('load', () => resolve(window.html2canvas), { once: true });
				existing.addEventListener('error', () => reject(new Error(__('The private visual-review library could not load.', '5d-powers-for-divi'))), { once: true });
				return;
			}
			const script = document.createElement('script');
			script.src = config.previewCaptureScriptUrl;
			script.async = true;
			script.dataset.diviPowersHtml2canvas = '1';
			script.addEventListener('load', () => typeof window.html2canvas === 'function' ? resolve(window.html2canvas) : reject(new Error(__('The private visual-review library did not initialize.', '5d-powers-for-divi'))), { once: true });
			script.addEventListener('error', () => reject(new Error(__('The private visual-review library could not load.', '5d-powers-for-divi'))), { once: true });
			document.head.appendChild(script);
		});
		return html2CanvasPromise;
	};

	const canvasBlob = (canvas, quality) => new Promise((resolve, reject) => {
		canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error(__('The browser could not encode the rendered Divi preview.', '5d-powers-for-divi'))), 'image/jpeg', quality);
	});

	const blobDataUrl = (blob) => new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.addEventListener('load', () => resolve(String(reader.result || '')), { once: true });
		reader.addEventListener('error', () => reject(new Error(__('One private mockup visual could not be embedded for review.', '5d-powers-for-divi'))), { once: true });
		reader.readAsDataURL(blob);
	});

	const verifyEmbeddedImageData = (dataUrl) => new Promise((resolve, reject) => {
		const image = new Image();
		const timeout = window.setTimeout(() => reject(new Error(__('One private mockup visual took too long to prepare for review.', '5d-powers-for-divi'))), 15000);
		image.addEventListener('load', () => {
			window.clearTimeout(timeout);
			image.naturalWidth && image.naturalHeight ? resolve() : reject(new Error(__('One private mockup visual was empty.', '5d-powers-for-divi')));
		}, { once: true });
		image.addEventListener('error', () => {
			window.clearTimeout(timeout);
			reject(new Error(__('One private mockup visual was not a readable image.', '5d-powers-for-divi')));
		}, { once: true });
		image.src = dataUrl;
	});

	const privatePreviewAssetReference = (rawUrl, targetDocument) => {
		try {
			const parsed = new URL(String(rawUrl || ''), targetDocument?.defaultView?.location?.href || window.location.href);
			if ('divi_powers_builder_ai_preview_asset' !== parsed.searchParams.get('action')) return null;
			const reviewOrigin = new URL(targetDocument?.defaultView?.location?.href || window.location.href, window.location.href);
			if (parsed.origin !== reviewOrigin.origin) {
				parsed.protocol = reviewOrigin.protocol;
				parsed.host = reviewOrigin.host;
			}
			return {
				key: parsed.searchParams.get('asset') || parsed.toString(),
				url: parsed.toString(),
				rawUrl: String(rawUrl || ''),
			};
		} catch (error) {
			return null;
		}
	};

	const cssImageUrls = (value) => {
		const urls = [];
		const pattern = /url\(\s*(['"]?)(.*?)\1\s*\)/gi;
		let match;
		while ((match = pattern.exec(String(value || '')))) {
			if (match[2]) urls.push(match[2]);
		}
		return urls;
	};

	const fetchEmbeddedPreviewAsset = async (reference, cache) => {
		if (cache.has(reference.key)) return cache.get(reference.key);
		const controller = new AbortController();
		const timeout = window.setTimeout(() => controller.abort(), 15000);
		let response;
		try {
			response = await window.fetch(reference.url, {
				method: 'GET',
				credentials: 'same-origin',
				cache: 'no-store',
				headers: { Accept: 'image/*' },
				signal: controller.signal,
			});
		} catch (error) {
			throw new Error(__('5D Powers for Divi could not securely load one staged mockup visual for private review.', '5d-powers-for-divi'));
		} finally {
			window.clearTimeout(timeout);
		}
		if (!response.ok) {
			/* translators: %s: HTTP response status code. */
			throw new Error(sprintf(__('A staged mockup visual returned %s instead of an image.', '5d-powers-for-divi'), response.status));
		}
		const blob = await response.blob();
		if (!/^image\/(?:jpeg|png|webp|gif)$/i.test(blob.type || '') || !blob.size) {
			throw new Error(__('A staged mockup visual did not return a supported image.', '5d-powers-for-divi'));
		}
		const dataUrl = await blobDataUrl(blob);
		await verifyEmbeddedImageData(dataUrl);
		cache.set(reference.key, dataUrl);
		return dataUrl;
	};

	const inlinePrivatePreviewAssets = async (targetDocument, root, cache, embeddedKeys) => {
		const imageReferences = [];
		const backgroundReferences = [];
		const elements = [root, ...Array.from(root?.querySelectorAll?.('*') || [])].filter(Boolean);
		for (const element of elements) {
			if (element.matches?.('img')) {
				const rawUrl = element.getAttribute?.('src') || element.src || '';
				const reference = privatePreviewAssetReference(rawUrl, targetDocument);
				if (reference) imageReferences.push({ element, reference });
			}
			let backgroundImage = '';
			try { backgroundImage = targetDocument.defaultView?.getComputedStyle?.(element)?.backgroundImage || ''; } catch (error) {}
			const references = cssImageUrls(backgroundImage)
				.map((rawUrl) => privatePreviewAssetReference(rawUrl, targetDocument))
				.filter(Boolean);
			if (references.length) backgroundReferences.push({ element, backgroundImage, references });
		}

		const references = new Map();
		for (const item of imageReferences) references.set(item.reference.key, item.reference);
		for (const item of backgroundReferences) {
			for (const reference of item.references) references.set(reference.key, reference);
		}
		await Promise.all(Array.from(references.values()).map(async (reference) => {
			await fetchEmbeddedPreviewAsset(reference, cache);
			embeddedKeys.add(reference.key);
		}));

		for (const { element, reference } of imageReferences) {
			element.removeAttribute?.('srcset');
			element.removeAttribute?.('sizes');
			for (const source of element.closest?.('picture')?.querySelectorAll?.('source') || []) {
				source.removeAttribute?.('srcset');
				source.removeAttribute?.('sizes');
			}
			element.src = cache.get(reference.key);
		}
		for (const { element, backgroundImage, references: items } of backgroundReferences) {
			let embeddedBackground = backgroundImage;
			for (const reference of items) {
				embeddedBackground = embeddedBackground.split(reference.rawUrl).join(cache.get(reference.key));
			}
			element.style?.setProperty?.('background-image', embeddedBackground, 'important');
		}
		return imageReferences.map(({ element }) => element);
	};

	const waitForPreviewImages = async (targetDocument) => {
		try { await targetDocument.fonts?.ready; } catch (error) {}
		const images = Array.from(targetDocument.images || []);
		await Promise.all(images.map((image) => image.complete
			? Promise.resolve()
			: new Promise((resolve) => {
				image.addEventListener('load', resolve, { once: true });
				image.addEventListener('error', resolve, { once: true });
				window.setTimeout(resolve, 10000);
			})));
		await wait(1200);
	};

	const isUnsupportedColorCaptureError = (error) => /unsupported color function/i.test(String(error?.message || error || ''));

	const removeAbandonedCaptureClones = (targetDocument) => {
		for (const container of targetDocument?.querySelectorAll?.('iframe.html2canvas-container') || []) {
			try { container.remove(); } catch (error) {}
		}
	};

	const prepareBrowserNativeCaptureClone = (clonedDocument) => {
		for (const element of [clonedDocument?.documentElement, clonedDocument?.body]) {
			if (!element?.style) continue;
			element.style.setProperty('background-color', '#ffffff', 'important');
			element.style.setProperty('color-scheme', 'light', 'important');
		}
	};

	const capturePreviewCanvas = async (html2canvas, root, targetDocument, options) => {
		try {
			return await html2canvas(root, options);
		} catch (error) {
			if (!isUnsupportedColorCaptureError(error)) throw error;
			removeAbandonedCaptureClones(targetDocument);
			try {
				return await html2canvas(root, {
					...options,
					foreignObjectRendering: true,
					onclone: prepareBrowserNativeCaptureClone,
				});
			} catch (fallbackError) {
				removeAbandonedCaptureClones(targetDocument);
				const captureError = new Error(__('The browser could not capture Divi’s modern color styles for private visual review. Nothing was staged or changed.', '5d-powers-for-divi'));
				captureError.code = 'modern_color_capture_failed';
				captureError.cause = fallbackError;
				throw captureError;
			}
		}
	};

	const privatePreviewError = (message, reason, details = {}) => {
		const error = new Error(message);
		error.code = 'divi_powers_ai_private_preview';
		error.details = {
			failure_type: 'private_preview',
			stage: 'render',
			end_reason: reason || 'browser_capture_failed',
			...details,
		};
		return error;
	};

	const waitForPrivatePreviewCanvas = async (iframe) => {
		const deadline = Date.now() + 8000;
		let targetDocument = null;
		do {
			try {
				targetDocument = iframe.contentDocument;
				const root = targetDocument?.getElementById('divi-powers-ai-preview-root')
					|| targetDocument?.querySelector('.divi-powers-ai-private-preview-shell');
				if (root) {
					if (!root.id) root.id = 'divi-powers-ai-preview-root';
					return { targetDocument, root };
				}
			} catch (error) {}
			await wait(250);
		} while (Date.now() < deadline);
		return { targetDocument, root: null };
	};

	const captureRenderedPreview = async (progress) => {
		if (!progress?.preview_url || !progress?.job_id) throw privatePreviewError(__('5D Powers for Divi could not open its private rendered preview. Nothing was staged or changed.', '5d-powers-for-divi'), 'preview_url_missing');
		let previewUrl;
		try {
			const parsedPreviewUrl = new URL(progress.preview_url, window.location.href);
			if (parsedPreviewUrl.origin !== window.location.origin) {
				parsedPreviewUrl.protocol = window.location.protocol;
				parsedPreviewUrl.host = window.location.host;
			}
			previewUrl = parsedPreviewUrl.toString();
		} catch (error) {
			throw privatePreviewError(__('5D Powers for Divi received an invalid private preview address. Nothing was staged or changed.', '5d-powers-for-divi'), 'preview_url_invalid');
		}
		let html2canvas;
		try {
			html2canvas = await loadHtml2Canvas();
		} catch (error) {
			throw privatePreviewError(error?.message || __('The private visual-review library could not load.', '5d-powers-for-divi'), 'capture_library_unavailable');
		}
		const iframe = document.createElement('iframe');
		iframe.setAttribute('aria-hidden', 'true');
		iframe.tabIndex = -1;
		iframe.style.cssText = 'position:fixed;left:-20000px;top:0;width:1440px;height:900px;border:0;visibility:visible;pointer-events:none;z-index:-1;background:#fff;';
		try {
			await new Promise((resolve, reject) => {
				const timeout = window.setTimeout(() => reject(new Error(__('The private Divi preview took too long to load.', '5d-powers-for-divi'))), 45000);
				iframe.addEventListener('load', () => { window.clearTimeout(timeout); resolve(); }, { once: true });
				iframe.addEventListener('error', () => { window.clearTimeout(timeout); reject(new Error(__('The private Divi preview could not load.', '5d-powers-for-divi'))); }, { once: true });
				iframe.src = previewUrl;
				document.body.appendChild(iframe);
			});
			const { targetDocument, root } = await waitForPrivatePreviewCanvas(iframe);
			if (!root) {
				let previewPath = '';
				try { previewPath = new URL(iframe.contentWindow?.location?.href || previewUrl).pathname; } catch (error) {}
				throw privatePreviewError(
					__('Divi opened the private preview but did not return its review canvas. Nothing was staged or changed.', '5d-powers-for-divi'),
					'review_canvas_missing',
					{
						preview_title: String(targetDocument?.title || '').slice(0, 120),
						preview_path: String(previewPath || '').slice(0, 180),
						document_state: String(targetDocument?.readyState || 'unavailable'),
					}
				);
			}
			const renderFailure = root.matches?.('[data-divi-powers-render-error]')
				? root
				: root.querySelector?.('[data-divi-powers-render-error]');
			if (renderFailure) {
				return await ajax('divi_powers_builder_ai_render_failure', { job_id: progress.job_id });
			}
			await waitForPreviewImages(targetDocument);
			const previewAssetCache = new Map();
			const embeddedPreviewAssetKeys = new Set();
			const expectedPreviewAssets = Math.max(0, Number(progress.preview_asset_count || 0));
			const declaredPreviewAssets = Array.isArray(progress.preview_assets) ? progress.preview_assets : [];
			for (const asset of declaredPreviewAssets) {
				const reference = privatePreviewAssetReference(asset?.url || '', targetDocument);
				if (!reference) {
					/* translators: %s: staged visual label. */
					const assetError = new Error(sprintf(
						__('5D Powers for Divi could not verify the private address for %s.', '5d-powers-for-divi'),
						asset?.label || __('one staged mockup visual', '5d-powers-for-divi')
					));
					assetError.code = 'preview_asset_address_invalid';
					throw assetError;
				}
				await fetchEmbeddedPreviewAsset(reference, previewAssetCache);
			}

			const captureViewport = async (viewportWidth, label, displayLabel) => {
				iframe.style.width = `${viewportWidth}px`;
				iframe.style.height = '900px';
				await wait(900);
				try { targetDocument.defaultView?.dispatchEvent(new Event('resize')); } catch (error) {}
				await wait(600);
				const embeddedImages = await inlinePrivatePreviewAssets(targetDocument, root, previewAssetCache, embeddedPreviewAssetKeys);
				await waitForPreviewImages(targetDocument);
				if (embeddedImages.some((image) => !image.complete || !image.naturalWidth || !image.naturalHeight)) {
					const assetError = new Error(__('A staged mockup visual did not render inside the private Divi preview. The AI layout was not rebuilt.', '5d-powers-for-divi'));
					assetError.code = 'preview_asset_not_rendered';
					throw assetError;
				}
				const width = Math.max(320, Math.min(viewportWidth, Math.ceil(root.getBoundingClientRect().width || viewportWidth)));
				const heightLimit = viewportWidth <= 480 ? 20000 : 12000;
				const height = Math.max(320, Math.min(heightLimit, Math.ceil(Math.max(root.scrollHeight, root.getBoundingClientRect().height))));
				iframe.style.height = `${Math.min(height, heightLimit)}px`;
				let canvas = await capturePreviewCanvas(html2canvas, root, targetDocument, {
					backgroundColor: '#ffffff',
					useCORS: true,
					allowTaint: false,
					logging: false,
					scale: 1,
					width,
					height,
					windowWidth: viewportWidth,
					windowHeight: height,
					scrollX: 0,
					scrollY: 0,
				});
				let blob = await canvasBlob(canvas, 0.84);
				if (blob.size > 4194304) blob = await canvasBlob(canvas, 0.66);
				if (blob.size > 4194304) {
					const ratio = Math.sqrt(3900000 / blob.size);
					const reduced = document.createElement('canvas');
					reduced.width = Math.max(1, Math.floor(canvas.width * ratio));
					reduced.height = Math.max(1, Math.floor(canvas.height * ratio));
					reduced.getContext('2d').drawImage(canvas, 0, 0, reduced.width, reduced.height);
					canvas = reduced;
					blob = await canvasBlob(canvas, 0.72);
				}
				if (blob.size > 4194304) {
					/* translators: %s: viewport label, such as desktop or phone. */
					throw new Error(sprintf(__('The rendered %s preview is too large for a safe visual review. Nothing was staged or changed.', '5d-powers-for-divi'), displayLabel));
				}
				return new File([blob], `divi-powers-rendered-${label}.jpg`, { type: 'image/jpeg' });
			};

			const desktop = await captureViewport(1440, 'desktop', __('desktop', '5d-powers-for-divi'));
			const phone = await captureViewport(390, 'phone', __('phone', '5d-powers-for-divi'));
			const missingPreviewAssets = declaredPreviewAssets
				.map((asset) => String(asset?.key ?? ''))
				.filter((key) => key && !embeddedPreviewAssetKeys.has(key));
			return await ajax('divi_powers_builder_ai_capture', {
				job_id: progress.job_id,
				expected_preview_assets: expectedPreviewAssets,
				rendered_preview_assets: embeddedPreviewAssetKeys.size,
				missing_preview_assets: JSON.stringify(missingPreviewAssets),
			}, [desktop, phone], 'previews[]');
		} catch (error) {
			if ('divi_powers_ai_background_failed' === error?.code) throw error;
			if ('private_preview' === error?.details?.failure_type) throw error;
			throw privatePreviewError(error?.message || __('The browser could not capture the private Divi preview. Nothing was staged or changed.', '5d-powers-for-divi'), error?.code || 'browser_capture_failed', error?.details || {});
		} finally {
			iframe.remove();
		}
	};
	const pendingJobStorageKey = () => `divi-powers-ai-pending-${state.postId || 0}`;
	const rememberPendingJob = (jobId) => {
		try { window.sessionStorage.setItem(pendingJobStorageKey(), String(jobId || '')); } catch (error) {}
	};
	const forgetPendingJob = () => {
		try { window.sessionStorage.removeItem(pendingJobStorageKey()); } catch (error) {}
	};
	const terminalPendingJobCodes = new Set([
		'divi_powers_ai_background_failed',
		'divi_powers_ai_job_missing',
		'divi_powers_ai_job_invalid',
		'divi_powers_ai_job_denied',
	]);
	const isTerminalPendingJobError = (error) => terminalPendingJobCodes.has(error?.code || '');
	const savedPendingJob = () => {
		try { return window.sessionStorage.getItem(pendingJobStorageKey()) || ''; } catch (error) { return ''; }
	};

	const pollAiProposal = async (started) => {
		let current = started;
		let transientFailures = 0;
		let checks = 0;
		state.aiJobId = current?.job_id || '';
		if (state.aiJobId) rememberPendingJob(state.aiJobId);

		while (current?.pending) {
			if (current?.needs_render_capture) {
				setAiProgress(current.message || __('Rendering the private Divi draft for visual review…', '5d-powers-for-divi'));
				render();
				try {
					current = await captureRenderedPreview(current);
				} catch (error) {
					if (isTerminalPendingJobError(error)) forgetPendingJob();
					if ('private_preview' === error?.details?.failure_type) forgetPendingJob();
					throw error;
				}
				continue;
			}
			setAiProgress(current.message || __('The protected native Divi build is continuing in the background…', '5d-powers-for-divi'));
			render();
			await wait(3000);
			checks += 1;
			if (checks > 800) {
				throw new Error(__('The background build is taking longer than expected. Nothing was applied. Leave this page open and try checking again shortly.', '5d-powers-for-divi'));
			}

			try {
				current = await ajax('divi_powers_builder_ai_poll', { job_id: state.aiJobId });
				transientFailures = 0;
			} catch (error) {
				transientFailures += 1;
				if (transientFailures <= 10 && (!error?.code || Number(error?.status || 0) >= 500 || 'divi_powers_ai_poll_network' === error.code || 'divi_powers_ai_wordpress_failure' === error.code)) {
					/* translators: %1$s: reconnect attempt number; %2$s: maximum reconnect attempts. */
					setAiProgress(sprintf(__('The build is still safe. Reconnecting to its status (%1$s/%2$s)…', '5d-powers-for-divi'), transientFailures, 10));
					render();
					await wait(Math.min(15000, 2000 + (transientFailures * 1000)));
					continue;
				}
				if (isTerminalPendingJobError(error)) forgetPendingJob();
				throw error;
			}
		}

		settleAiProgress();
		state.aiJobId = '';
		forgetPendingJob();
		return current;
	};

	const resumePendingAiProposal = async () => {
		if (state.aiResumeChecked || state.aiLoading || state.aiProposal || state.aiResult) return;
		state.config = state.config || getConfig();
		state.postId = state.postId || findPostId(state.config);
		if (!state.postId) return;
		state.aiResumeChecked = true;
		const jobId = savedPendingJob();
		if (!jobId) return;

		state.aiLoading = true;
		setAiProgress(__('Reconnecting to the protected background build…', '5d-powers-for-divi'));
		render();
		try {
			const proposal = await pollAiProposal({ pending: true, job_id: jobId, message: state.aiProgress });
			state.aiProposal = proposal;
			state.aiFailure = null;
			state.aiMessages.push({ role: 'assistant', text: proposal?.summary || __('Your native Divi proposal is ready to review.', '5d-powers-for-divi') });
			state.message = proposal?.message || __('Proposal created and staged. The live page has not changed.', '5d-powers-for-divi');
			state.messageType = 'success';
		} catch (error) {
			if (isTerminalPendingJobError(error)) forgetPendingJob();
			settleAiProgress();
			state.aiFailure = error?.details && (
				Number.isFinite(Number(error.details.score))
				|| (Array.isArray(error.details.issues) && error.details.issues.length)
				|| Boolean(error.details.provider_status || error.details.end_reason || error.details.stage)
				|| Boolean(error.details.failure_type)
			) ? error.details : null;
			state.message = error.message || __('5D Powers for Divi could not reconnect to the background build.', '5d-powers-for-divi');
			state.messageType = 'error';
		} finally {
			state.aiLoading = false;
			settleAiProgress();
			state.aiJobId = '';
			render();
		}
	};

  const loadRecentAiResult = async () => {
    if (state.aiRecentChecked || state.aiLoading || state.aiResult) return;
    state.config = state.config || getConfig();
    state.postId = state.postId || findPostId(state.config);
    if (!state.postId) return;

    state.aiRecentChecked = true;
    try {
      const recent = await ajax('divi_powers_builder_ai_recent');
      if (recent?.available && !state.aiLoading && !state.aiProposal && !state.aiResult) {
        state.aiResult = recent;
        state.message = recent.message || __('A recently applied AI change is available to review or roll back.', '5d-powers-for-divi');
        state.messageType = 'info';
        render();
      }
    } catch (error) {}
  };

  const scanPage = async () => {
    if (state.loading) return;

    state.config = state.config || getConfig();
    state.postId = state.postId || findPostId(state.config);
    state.message = '';

    if (!state.postId) {
      state.message = __('Power Map could not determine the current page ID. Open it from the WordPress Pages screen and try again.', '5d-powers-for-divi');
      state.messageType = 'error';
      render();
      return;
    }

    state.loading = true;
    render();

    try {
      state.scan = await ajax('divi_powers_power_map_scan');
    } catch (error) {
      state.message = error.message || __('Power Map could not scan this page.', '5d-powers-for-divi');
      state.messageType = 'error';
    } finally {
      state.loading = false;
      render();
    }
  };

  const handlePanelInput = (event) => {
    if (event.target.matches('[data-builder-ai-prompt]')) {
      state.aiPrompt = event.target.value || '';
      return;
    }
    if (event.target.matches('[data-builder-ai-approval]')) {
      state.aiApproval = event.target.value || '';
      const button = document.querySelector('#divi-powers-power-map [data-builder-ai-apply]');
      if (button) button.disabled = state.aiAction !== '' || state.aiApproval.trim() !== (state.aiProposal?.apply_confirmation || '');
      return;
    }
    if (event.target.matches('[data-builder-ai-rollback-approval]')) {
      state.aiRollbackApproval = event.target.value || '';
      const button = document.querySelector('#divi-powers-power-map [data-builder-ai-rollback]');
      if (button) button.disabled = state.aiAction !== '' || state.aiRollbackApproval.trim() !== (state.aiResult?.rollback_confirmation || '');
      return;
    }
    if (event.target.matches('[data-power-map-search]')) {
      state.query = event.target.value || '';
      renderContentOnly();
    }
  };

  const handlePanelSubmit = async (event) => {
    if (!event.target.matches('[data-builder-ai-form]')) return;
    event.preventDefault();
    if (state.aiLoading || state.aiAction) return;

    const prompt = String(state.aiPrompt || '').trim();
    if (prompt.length < 3) {
      setMessage(__('Describe the change you want first.', '5d-powers-for-divi'), 'error');
      return;
    }

    state.config = state.config || getConfig();
    state.postId = state.postId || findPostId(state.config);
    if (!state.postId) {
      setMessage(__('5D Powers for Divi could not identify this page. Open it from WordPress Pages and try again.', '5d-powers-for-divi'), 'error');
      return;
    }
    if (!state.config?.aiConfigured) {
      setMessage(__('Connect an OpenAI API key in 5D Powers for Divi → AI Connections first.', '5d-powers-for-divi'), 'error');
      return;
    }

    state.aiLoading = true;
    state.aiJobId = '';
    state.aiProposal = null;
    state.aiResult = null;
		state.aiFailure = null;
    state.aiApproval = '';
    state.aiRollbackApproval = '';
    state.message = '';
		state.aiMessages.push({ role: 'user', text: prompt });
		setAiProgress(__('Reading the saved page and planning the requested native Divi changes…', '5d-powers-for-divi'));
    render();

    try {
      const bridge = getBuilderBridge();
      if (bridge?.saveSelectedContext) {
        state.selection = await bridge.saveSelectedContext();
      }
			let proposal = await ajax(
        'divi_powers_builder_ai_propose',
        { prompt, scope: state.aiScope }
      );
			if (proposal?.pending) proposal = await pollAiProposal(proposal);
			state.aiProposal = proposal;
			state.aiFailure = null;
      state.aiMessages.push({ role: 'assistant', text: state.aiProposal?.summary || __('Your native Divi proposal is ready to review.', '5d-powers-for-divi') });
      state.message = state.aiProposal?.message || __('Proposal created and staged. The live page has not changed.', '5d-powers-for-divi');
      state.messageType = 'success';
		} catch (error) {
			if (isTerminalPendingJobError(error)) forgetPendingJob();
			settleAiProgress();
			state.aiFailure = error?.details && (
				Number.isFinite(Number(error.details.score))
				|| (Array.isArray(error.details.issues) && error.details.issues.length)
				|| Boolean(error.details.provider_status || error.details.end_reason || error.details.stage)
				|| Boolean(error.details.failure_type)
			) ? error.details : null;
			/* translators: %1$s: quality score; %2$s: minimum required score. */
			const qualityReview = sprintf(__('Quality review: %1$s/%2$s required.', '5d-powers-for-divi'), state.aiFailure?.score, state.aiFailure?.minimum_score);
			const scoreText = state.aiFailure && Number.isFinite(Number(state.aiFailure.score)) ? ` ${qualityReview}` : '';
			state.aiMessages.push({ role: 'assistant', text: `${error.message || __('I could not prepare that proposal safely.', '5d-powers-for-divi')}${scoreText}` });
      state.message = error.message || __('5D Powers for Divi could not create the proposal.', '5d-powers-for-divi');
      state.messageType = 'error';
    } finally {
      state.aiLoading = false;
			settleAiProgress();
			state.aiJobId = '';
      render();
    }
  };

  const handlePanelClick = async (event) => {
    event.stopPropagation();

    if (event.target.closest('[data-chatgpt-guide-open]')) {
      state.workspace = 'guide';
      render();
      return;
    }

    const scope = event.target.closest('[data-builder-ai-scope]');
    if (scope && !state.aiLoading && !state.aiAction) {
      state.aiScope = scope.dataset.builderAiScope || 'new_section';
      state.aiProposal = null;
			state.aiFailure = null;
      state.aiApproval = '';
      state.message = '';
      render();
      return;
    }

    const workspace = event.target.closest('[data-builder-workspace]');
    if (workspace) {
      const requestedWorkspace = workspace.dataset.builderWorkspace || 'assistant';
      if (!['assistant', 'map', 'guide'].includes(requestedWorkspace)) return;
      if ('assistant' === requestedWorkspace && !state.builderAvailable) return;
      if ('map' === requestedWorkspace && !state.powerMapAvailable) return;
      state.workspace = requestedWorkspace;
      render();
      if ('map' === state.workspace && !state.scan && !state.loading) scanPage();
      return;
    }

    const copyContext = event.target.closest('[data-builder-copy-context]');
    if (copyContext) {
      const bridge = getBuilderBridge();
      if (!bridge?.getPageContext) {
        setMessage(__('Builder context is still connecting. Try again in a moment.', '5d-powers-for-divi'), 'error');
        return;
      }
      try {
        const context = await bridge.getPageContext();
        await copyText(JSON.stringify(context, null, 2));
        setMessage(__('Page details copied.', '5d-powers-for-divi'), 'success');
      } catch (error) {
        setMessage(error.message || __('The context could not be copied.', '5d-powers-for-divi'), 'error');
      }
      return;
    }

    const refreshContext = event.target.closest('[data-builder-refresh-context]');
    if (refreshContext) {
      state.selection = getBuilderBridge()?.getSelectedContext?.() || state.selection;
      render();
      return;
    }

    const copyApproval = event.target.closest('[data-builder-ai-copy-approval]');
    if (copyApproval) {
      const phrase = state.aiProposal?.apply_confirmation || '';
      if (!phrase) return;
      try {
        await copyText(phrase);
        setMessage(__('Approval phrase copied. Nothing has been applied.', '5d-powers-for-divi'), 'success');
      } catch (error) {
        setMessage(error.message || __('The approval phrase could not be copied.', '5d-powers-for-divi'), 'error');
      }
      return;
    }

    const applyProposal = event.target.closest('[data-builder-ai-apply]');
    if (applyProposal) {
      const expected = state.aiProposal?.apply_confirmation || '';
      if (!expected || state.aiApproval.trim() !== expected) {
        setMessage(__('Type the exact approval phrase before applying this change.', '5d-powers-for-divi'), 'error');
        return;
      }
      if (state.aiAction) return;

      state.aiAction = 'apply';
      state.message = '';
      render();
      try {
        state.aiResult = await ajax('divi_powers_builder_ai_apply', {
          job_id: state.aiProposal.job_id || '',
          confirmation: state.aiApproval.trim(),
        });
        state.message = state.aiResult?.message || __('The approved change was saved with a WordPress revision.', '5d-powers-for-divi');
        state.messageType = 'success';
        state.aiRollbackApproval = '';
        state.aiRecentChecked = true;
      } catch (error) {
        state.message = error.message || __('The approved proposal could not be applied.', '5d-powers-for-divi');
        state.messageType = 'error';
      } finally {
        state.aiAction = '';
        render();
      }
      return;
    }

    const rollbackProposal = event.target.closest('[data-builder-ai-rollback]');
    if (rollbackProposal) {
      const expected = state.aiResult?.rollback_confirmation || '';
      if (!expected || state.aiRollbackApproval.trim() !== expected) {
        setMessage(__('Type the exact rollback phrase before restoring the revision.', '5d-powers-for-divi'), 'error');
        return;
      }
      if (state.aiAction) return;

      state.aiAction = 'rollback';
      state.message = '';
      render();
      try {
        const rollback = await ajax('divi_powers_builder_ai_rollback', {
          job_id: state.aiResult.job_id || '',
          post_id: state.aiResult.post_id || state.postId || 0,
          revision_id: state.aiResult.revision_id || 0,
          expected_sha256: state.aiResult.new_sha256 || '',
          confirmation: state.aiRollbackApproval.trim(),
        });
        state.aiResult = { ...state.aiResult, ...rollback, rolled_back: true };
        state.message = rollback?.message || __('The previous WordPress revision was restored.', '5d-powers-for-divi');
        state.messageType = 'success';
      } catch (error) {
        state.message = error.message || __('The WordPress revision could not be restored.', '5d-powers-for-divi');
        state.messageType = 'error';
      } finally {
        state.aiAction = '';
        render();
      }
      return;
    }

    const reloadBuilder = event.target.closest('[data-builder-ai-reload]');
    if (reloadBuilder) {
      window.location.reload();
      return;
    }

    const dismissRecent = event.target.closest('[data-builder-ai-dismiss-recent]');
    if (dismissRecent) {
      if (state.aiAction) return;
      state.aiAction = 'dismiss';
      render();
      try {
        await ajax('divi_powers_builder_ai_dismiss_recent');
        state.aiResult = null;
        state.aiProposal = null;
				state.aiFailure = null;
        state.aiPrompt = '';
        state.aiApproval = '';
        state.aiRollbackApproval = '';
        state.message = __('The saved change is staying in place. You can start another request.', '5d-powers-for-divi');
        state.messageType = 'success';
      } catch (error) {
        state.message = error.message || __('The recent-change notice could not be dismissed.', '5d-powers-for-divi');
        state.messageType = 'error';
      } finally {
        state.aiAction = '';
        render();
      }
      return;
    }

    const resetProposal = event.target.closest('[data-builder-ai-reset]');
    if (resetProposal) {
      state.aiProposal = null;
      state.aiResult = null;
			state.aiFailure = null;
      state.aiPrompt = '';
      state.aiApproval = '';
      state.aiRollbackApproval = '';
      state.message = '';
      render();
      return;
    }

    const tab = event.target.closest('[data-power-map-tab]');
    if (tab) {
      state.activeTab = tab.dataset.powerMapTab;
      render();
      return;
    }

    const copy = event.target.closest('[data-power-map-copy]');
    if (copy) {
      const id = copy.dataset.powerMapCopy || '';
      try {
        await copyText(id);
        /* translators: %s: copied Power ID. */
        setMessage(sprintf(__('Copied “%s”.', '5d-powers-for-divi'), id), 'success');
      } catch (error) {
        setMessage(error.message || __('The browser blocked clipboard access.', '5d-powers-for-divi'), 'error');
      }
      return;
    }

    const rename = event.target.closest('[data-power-map-rename]');
    if (rename) {
      await renamePowerId(rename.dataset.powerMapRename || '');
    }
  };

  const renamePowerId = async (oldId) => {
    if (!oldId) return;

    /* translators: %s: current Power ID. */
		const dialog = window.DiviPowersDialog;
		if (!dialog) {
			setMessage(__('The confirmation dialog is unavailable. Reload the builder and try again.', '5d-powers-for-divi'), 'error');
			return;
		}

		const newId = await dialog.prompt(sprintf(__('Rename Power ID “%s” to:', '5d-powers-for-divi'), oldId), oldId);
    if (null === newId || newId.trim() === oldId) return;

    const cleanId = newId.trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(cleanId)) {
      setMessage(__('Use only letters, numbers, hyphens, and underscores. The ID must begin with a letter or number.', '5d-powers-for-divi'), 'error');
      return;
    }

		const confirmed = await dialog.confirm(
      /* translators: %1$s: current Power ID; %2$s: new Power ID. */
      sprintf(__('Save the Divi page before continuing. Power Map will rename “%1$s” to “%2$s” in the SAVED page and update every known reference. Continue?', '5d-powers-for-divi'), oldId, cleanId)
    );
    if (!confirmed) return;

    state.loading = true;
    state.message = '';
    render();

    try {
      const result = await ajax('divi_powers_power_map_rename', {
        old_id: oldId,
        new_id: cleanId,
      });
      state.scan = result.scan || state.scan;
      /* translators: %1$s: previous Power ID; %2$s: new Power ID. */
      state.message = result.message || sprintf(__('Renamed %1$s to %2$s.', '5d-powers-for-divi'), oldId, cleanId);
      state.messageType = 'success';
    } catch (error) {
      state.message = error.message || __('The Power ID could not be renamed.', '5d-powers-for-divi');
      state.messageType = 'error';
    } finally {
      state.loading = false;
      render();
    }
  };

  const setMessage = (message, type = 'info') => {
    state.message = message;
    state.messageType = type;
    render();
  };

  const render = () => {
    const body = document.querySelector('#divi-powers-power-map .dp-power-map-body');
    const refresh = document.querySelector('#divi-powers-power-map [data-power-map-refresh]');
    if (!body) return;
    const title = document.querySelector('[data-builder-hub-title]');
    const description = document.querySelector('[data-builder-hub-description]');
    const toolbar = document.querySelector('[data-power-map-toolbar]');
    const footer = document.querySelector('[data-builder-hub-footer]');
    document.querySelectorAll('[data-builder-workspace]').forEach((button) => {
      const workspace = button.dataset.builderWorkspace;
      const available = 'guide' === workspace || ('assistant' === workspace ? state.builderAvailable : state.powerMapAvailable);
      button.hidden = !available;
      button.classList.toggle('is-active', workspace === state.workspace);
    });
    if (title) title.textContent = 'map' === state.workspace
      ? __('Power Map', '5d-powers-for-divi')
      : __('Build with 5D Powers for Divi AI', '5d-powers-for-divi');
    if (description) description.textContent = 'map' === state.workspace
      ? __('See how 5D Powers for Divi elements are connected on the saved page.', '5d-powers-for-divi')
      : __('Describe a page, section, or edit using a written prompt.', '5d-powers-for-divi');
    if (toolbar) toolbar.hidden = 'map' !== state.workspace;
    if (footer) footer.textContent = 'map' === state.workspace
      ? __('Renaming an ID updates its saved connections and creates a WordPress revision. Save the page first.', '5d-powers-for-divi')
      : __('Every AI design is staged for review. Nothing reaches the saved page without exact approval.', '5d-powers-for-divi');
    if (refresh) refresh.disabled = state.loading;

    if ('guide' === state.workspace) {
      if (title) title.textContent = __('Build with ChatGPT', '5d-powers-for-divi');
      if (description) description.textContent = __('Mockup, assets, native Divi build, and quality checks.', '5d-powers-for-divi');
      if (footer) footer.textContent = __('Use one ChatGPT conversation for planning and visual review. Verify every implementation step directly in WordPress.', '5d-powers-for-divi');
      if (!body.querySelector('.dp-chatgpt-guide')) {
        if (window.DiviPowersChatGPTGuide?.mount) window.DiviPowersChatGPTGuide.mount(body, state.config || {});
        else body.innerHTML = `<p class="dp-power-map-empty">${escapeHtml(__('Reload the Builder to load the ChatGPT guide, or open 5D Powers for Divi → Builder AI.', '5d-powers-for-divi'))}</p>`;
      }
      return;
    }

    if ('assistant' === state.workspace) {
      renderAssistant(body);
      return;
    }

    if (state.loading) {
      body.innerHTML = `<div class="dp-power-map-loading"><div><div class="dp-power-map-spinner"></div>${escapeHtml(__('Reading saved Divi blocks…', '5d-powers-for-divi'))}</div></div>`;
      return;
    }

    if (!state.scan) {
      body.innerHTML = `${renderMessage()}<div class="dp-power-map-empty">${escapeHtml(__('Save this Divi 5 page, then scan its latest saved version.', '5d-powers-for-divi'))}</div>`;
      return;
    }

    const summary = state.scan.summary || {};
    body.innerHTML = `
      <div class="dp-power-map-summary">
        ${renderStat(summary.power_ids || 0, __('Power IDs', '5d-powers-for-divi'))}
        ${renderStat(summary.triggers || 0, __('Triggers', '5d-powers-for-divi'))}
        ${renderStat(summary.targets || 0, __('Targets', '5d-powers-for-divi'))}
        ${renderStat(summary.groups || 0, __('Groups', '5d-powers-for-divi'))}
        ${renderStat(summary.issues || 0, __('Issues', '5d-powers-for-divi'))}
      </div>
      ${renderMessage()}
      <div class="dp-power-map-notice">${escapeHtml(state.scan.notice || '')}</div>
      <div class="dp-power-map-tabs">
        ${renderTab('ids', __('Power IDs', '5d-powers-for-divi'))}
        ${renderTab('groups', __('Groups', '5d-powers-for-divi'))}
        ${renderTab('issues', __('Issues', '5d-powers-for-divi'))}
        ${renderTab('elements', __('Elements', '5d-powers-for-divi'))}
      </div>
      <input class="dp-power-map-search" type="search" data-power-map-search value="${escapeHtml(state.query)}" placeholder="${escapeHtml(__('Search IDs, labels, groups, or issues…', '5d-powers-for-divi'))}" />
      <div data-power-map-content></div>
    `;

    renderContentOnly();
  };

  const getBuilderBridge = () => {
    for (const targetWindow of windows()) {
      try { if (targetWindow.DivPowersBuilderBridge?.isReady?.()) return targetWindow.DivPowersBuilderBridge; } catch (error) {}
      try {
        for (const frame of targetWindow.document?.querySelectorAll?.('iframe') || []) {
          if (frame.contentWindow?.DivPowersBuilderBridge?.isReady?.()) return frame.contentWindow.DivPowersBuilderBridge;
        }
      } catch (error) {}
    }
    return null;
  };

  const renderAssistant = (body) => {
    const selection = state.selection || getBuilderBridge()?.getSelectedContext?.() || null;
    const config = state.config || getConfig() || {};
    const pageTitle = config.pageTitle || __('Current Divi page', '5d-powers-for-divi');
    const aiReady = Boolean(config.aiConfigured);
    const settingsUrl = config.aiSettingsUrl || '';
    const scopeLabels = {
      whole_page: __('Whole page', '5d-powers-for-divi'),
      new_section: __('New section', '5d-powers-for-divi'),
      selected_element: __('Selected element', '5d-powers-for-divi'),
    };
    const messages = state.aiMessages.slice(-8).map((message) => `
      <div class="dp-builder-ai-chat__message dp-builder-ai-chat__message--${escapeHtml(message.role)}${message.progress ? ' dp-builder-ai-chat__message--progress' : ''}${message.status ? ' dp-builder-ai-chat__message--status' : ''}">${message.progress ? '<span class="dp-power-map-spinner" aria-hidden="true"></span>' : ''}<span>${escapeHtml(message.text)}</span></div>
    `).join('');
		const failure = state.aiFailure && 'object' === typeof state.aiFailure ? state.aiFailure : null;
		const failureHasScore = failure && Number.isFinite(Number(failure.score));
		const failureScores = failure?.category_scores && 'object' === typeof failure.category_scores
			? Object.entries(failure.category_scores).map(([category, score]) => `<span>${escapeHtml(fidelityCategoryLabel(category))} ${escapeHtml(score)}/100</span>`).join('')
			: '';
		const failureIssues = Array.isArray(failure?.issues)
			? failure.issues.map((issue) => `<li>${escapeHtml(issue)}</li>`).join('')
			: '';
		const failureHasProvider = Boolean(failure && (failure.provider_status || failure.provider_message));
		const failureHasRender = 'private_render' === failure?.failure_type;
		const failureHasPreview = 'private_preview' === failure?.failure_type;
		const failureProviderItems = failureHasProvider ? [
			failure.stage ? `<li><b>${escapeHtml(__('Build stage:', '5d-powers-for-divi'))}</b> ${escapeHtml(diagnosticLabel('stage', failure.stage))}</li>` : '',
			failure.provider_status ? `<li><b>${escapeHtml(__('OpenAI status:', '5d-powers-for-divi'))}</b> ${escapeHtml(diagnosticLabel('provider_status', failure.provider_status))}</li>` : '',
			failure.end_reason ? `<li><b>${escapeHtml(__('Reason:', '5d-powers-for-divi'))}</b> ${escapeHtml(diagnosticLabel('end_reason', failure.end_reason))}</li>` : '',
		].filter(Boolean).join('') : '';
		const failurePreviewItems = failureHasPreview ? [
			failure.stage ? `<li><b>${escapeHtml(__('Build stage:', '5d-powers-for-divi'))}</b> ${escapeHtml(diagnosticLabel('stage', failure.stage))}</li>` : '',
			failure.end_reason ? `<li><b>${escapeHtml(__('Reason:', '5d-powers-for-divi'))}</b> ${escapeHtml(diagnosticLabel('end_reason', failure.end_reason))}</li>` : '',
			failure.document_state ? `<li><b>${escapeHtml(__('Document state:', '5d-powers-for-divi'))}</b> ${escapeHtml(diagnosticLabel('document_state', failure.document_state))}</li>` : '',
			failure.preview_title ? `<li><b>${escapeHtml(__('Page opened:', '5d-powers-for-divi'))}</b> ${escapeHtml(failure.preview_title)}</li>` : '',
			failure.preview_path ? `<li><b>${escapeHtml(__('Preview path:', '5d-powers-for-divi'))}</b> ${escapeHtml(failure.preview_path)}</li>` : '',
		].filter(Boolean).join('') : '';
		const failureRenderItems = failureHasRender ? [
			failure.stage ? `<li><b>${escapeHtml(__('Build stage:', '5d-powers-for-divi'))}</b> ${escapeHtml(diagnosticLabel('stage', failure.stage))}</li>` : '',
			failure.attempts ? `<li><b>${escapeHtml(__('Protected builds:', '5d-powers-for-divi'))}</b> ${escapeHtml(failure.attempts)}</li>` : '',
		].filter(Boolean).join('') : '';
		/* translators: %1$s: quality score; %2$s: minimum required score. */
		const failureQualityHeading = sprintf(__('Quality review: %1$s/100 · %2$s required', '5d-powers-for-divi'), failure?.score, failure?.minimum_score);
		/* translators: %s: number of protected build attempts. */
		const stoppedAfterAttempts = sprintf(_n('Why the protected build stopped after %s attempt', 'Why the protected build stopped after %s attempts', Number(failure?.attempts), '5d-powers-for-divi'), failure?.attempts);
		const failureStoppedHeading = failure?.attempts ? stoppedAfterAttempts : __('Why the protected build stopped', '5d-powers-for-divi');
		const failureMarkup = failure ? `
			<div class="dp-builder-ai-failure" role="status">
				<strong>${escapeHtml(failureHasScore ? failureQualityHeading : (failureHasRender ? __('Divi could not render the private draft', '5d-powers-for-divi') : (failureHasPreview ? __('Private Divi preview could not be captured', '5d-powers-for-divi') : (failureHasProvider ? __('OpenAI ended the protected build', '5d-powers-for-divi') : failureStoppedHeading))))}</strong>
				${failure.summary ? `<p>${escapeHtml(failure.summary)}</p>` : (failureHasScore ? `<p>${escapeHtml(__('The draft stayed private because it did not yet match the mockup closely enough.', '5d-powers-for-divi'))}</p>` : (failureHasRender ? `<p>${escapeHtml(__('5D Powers for Divi caught the server rendering error before review and kept the saved page unchanged.', '5d-powers-for-divi'))}</p>` : (failureHasPreview ? `<p>${escapeHtml(__('The generated native page stayed private and the saved WordPress page remained unchanged.', '5d-powers-for-divi'))}</p>` : (failureHasProvider ? `<p>${escapeHtml(__('The page stayed unchanged. 5D Powers for Divi did not receive a complete provider result to validate or stage.', '5d-powers-for-divi'))}</p>` : `<p>${escapeHtml(__('The page stayed unchanged. These are the exact bounded checks the draft did not pass.', '5d-powers-for-divi'))}</p>`))))}
				${failureProviderItems ? `<ul>${failureProviderItems}</ul>` : ''}
				${failurePreviewItems ? `<ul>${failurePreviewItems}</ul>` : ''}
				${failureRenderItems ? `<ul>${failureRenderItems}</ul>` : ''}
				${failure?.provider_message ? `<p><b>${escapeHtml(__('Provider detail:', '5d-powers-for-divi'))}</b> ${escapeHtml(failure.provider_message)}</p>` : ''}
				${failureScores ? `<div class="dp-builder-ai-failure__scores">${failureScores}</div>` : ''}
				${failureIssues ? `<p><b>${escapeHtml(__('What the next build must fix', '5d-powers-for-divi'))}</b></p><ul>${failureIssues}</ul>` : ''}
			</div>
		` : '';
		/* translators: %s: current page title. */
		const pageContextLabel = sprintf(__('Page: %s', '5d-powers-for-divi'), pageTitle);
		/* translators: %s: selected build mode. */
		const modeContextLabel = sprintf(__('Mode: %s', '5d-powers-for-divi'), scopeLabels[state.aiScope] || __('New section', '5d-powers-for-divi'));
		/* translators: %s: configured AI model label. */
		const aiContextLabel = sprintf(__('AI: %s', '5d-powers-for-divi'), config.aiModelLabel || 'GPT-5.6 Sol');
		/* translators: %s: selected Divi element label. */
		const selectionContextLabel = sprintf(__('Selection: %s', '5d-powers-for-divi'), selection?.label || __('No element selected', '5d-powers-for-divi'));
		const changeModelLink = `<a href="${escapeHtml(settingsUrl)}" target="_top">${escapeHtml(__('Change model', '5d-powers-for-divi'))}</a>`;
		/* translators: %1$s: configured AI model label; %2$s: link to the model settings. */
		const privacyNotice = sprintf(
			__('Uses %1$s with your OpenAI API key and sends the saved page, your written request and optional selected-element details to OpenAI. %2$s. Nothing is applied automatically. Save recent Builder changes first.', '5d-powers-for-divi'),
			escapeHtml(config.aiModelLabel || 'GPT-5.6 Sol'),
			changeModelLink
		);
		const connectionsLink = `<a href="${escapeHtml(settingsUrl)}" target="_top">${escapeHtml(__('5D Powers for Divi → AI Connections', '5d-powers-for-divi'))}</a>`;
		/* translators: %s: link to the Divi Powers AI Connections settings. */
		const connectionInstruction = sprintf(__('Add and test your OpenAI API key in %s.', '5d-powers-for-divi'), connectionsLink);
    body.innerHTML = `
      ${renderMessage()}
      <div class="dp-builder-ai-intro">
        <small>${escapeHtml(__('Native Divi 5 page builder', '5d-powers-for-divi'))}</small>
        <strong>${escapeHtml(__('Tell 5D Powers for Divi what you want to build.', '5d-powers-for-divi'))}</strong>
        <p>${escapeHtml(__('Use a written prompt. 5D Powers for Divi reads the saved page and prepares editable native Divi sections, rows, columns, and modules.', '5d-powers-for-divi'))}</p>
      </div>
      <div class="dp-builder-ai__connect"><strong>${escapeHtml(__('Building from a mockup?', '5d-powers-for-divi'))}</strong><br>${escapeHtml(__('Use the manual ChatGPT guide to plan the design and assets, then build in Divi or adapt the plan for this on-site Builder AI.', '5d-powers-for-divi'))}<br><button type="button" class="dp-power-map-button" data-chatgpt-guide-open>${escapeHtml(__('Open ChatGPT planning prompts', '5d-powers-for-divi'))}</button></div>
      <div class="dp-builder-ai-scopes" role="group" aria-label="${escapeHtml(__('Choose what 5D Powers for Divi should build', '5d-powers-for-divi'))}">
        <button type="button" class="dp-builder-ai-scope ${'whole_page' === state.aiScope ? 'is-active' : ''}" data-builder-ai-scope="whole_page"><strong>${escapeHtml(__('Whole page', '5d-powers-for-divi'))}</strong><span>${escapeHtml(__('Create a complete new page design. This is the only mode that may replace the saved layout.', '5d-powers-for-divi'))}</span></button>
        <button type="button" class="dp-builder-ai-scope ${'new_section' === state.aiScope ? 'is-active' : ''}" data-builder-ai-scope="new_section"><strong>${escapeHtml(__('New section', '5d-powers-for-divi'))}</strong><span>${escapeHtml(__('Add native sections to the end of this page while preserving everything already saved.', '5d-powers-for-divi'))}</span></button>
        <button type="button" class="dp-builder-ai-scope ${'selected_element' === state.aiScope ? 'is-active' : ''}" data-builder-ai-scope="selected_element"><strong>${escapeHtml(__('Selected element', '5d-powers-for-divi'))}</strong><span>${escapeHtml(__('Make a small settings or content change to the element currently selected in Divi.', '5d-powers-for-divi'))}</span></button>
      </div>
      <div class="dp-builder-ai-contextline">
		<span>${escapeHtml(pageContextLabel)}</span>
		<span>${escapeHtml(modeContextLabel)}</span>
		<span>${escapeHtml(aiContextLabel)}</span>
        ${'selected_element' === state.aiScope
          ? `<span>${escapeHtml(selectionContextLabel)}</span>`
          : `<span>${escapeHtml(__('Selection optional', '5d-powers-for-divi'))}</span>`}
      </div>
      ${'whole_page' === state.aiScope ? `<div class="dp-builder-ai-warning"><strong>${escapeHtml(__('Whole page rebuild:', '5d-powers-for-divi'))}</strong> ${escapeHtml(__('The proposal can replace the existing saved layout, but only after you review it and type the exact approval phrase.', '5d-powers-for-divi'))}</div>` : ''}
      ${state.aiResult ? '' : aiReady ? `
        <form class="dp-builder-ai" data-builder-ai-form>
          ${messages ? `<div class="dp-builder-ai-chat" aria-live="polite">${messages}</div>` : ''}
					${failureMarkup}
          <label for="divi-powers-ai-prompt">${escapeHtml(__('What do you want to build?', '5d-powers-for-divi'))}</label>
          <textarea id="divi-powers-ai-prompt" data-builder-ai-prompt maxlength="8000" autocomplete="off" ${state.aiLoading || state.aiAction ? 'disabled' : ''} placeholder="${escapeHtml(__("For example: Add a testimonial section with three quotes, using this page's colors and typography. Make it responsive.", '5d-powers-for-divi'))}">${escapeHtml(state.aiPrompt)}</textarea>
          <div class="dp-builder-ai__actions">
            <button type="submit" class="dp-builder-ai__submit" ${state.aiLoading || state.aiAction ? 'disabled' : ''}>${escapeHtml(state.aiLoading ? __('Building in background…', '5d-powers-for-divi') : __('Build proposal', '5d-powers-for-divi'))}</button>
          </div>
		  <p class="dp-builder-ai__privacy">${privacyNotice}</p>
        </form>
      ` : `
        <div class="dp-builder-ai__connect"><strong>${escapeHtml(__('Connect AI to build inside Divi.', '5d-powers-for-divi'))}</strong><br>${connectionInstruction}</div>
      `}
      ${state.aiProposal && !state.aiResult ? renderAiProposal(state.aiProposal) : ''}
      ${state.aiResult ? renderAiResult(state.aiResult) : ''}
    `;
  };

  const renderAiProposal = (proposal) => {
    const changes = Array.isArray(proposal.changes) ? proposal.changes : [];
    const diff = proposal.diff || {};
    const validation = proposal.validation || {};
    const confirmation = proposal.apply_confirmation || '';
    const removed = Array.isArray(diff.removed_preview) ? diff.removed_preview : [];
    const added = Array.isArray(diff.added_preview) ? diff.added_preview : [];
    const usage = proposal.usage || {};
    const pipeline = Array.isArray(proposal.pipeline_stages) ? proposal.pipeline_stages : [];
		const fidelityCategories = proposal.fidelity_categories && 'object' === typeof proposal.fidelity_categories
			? Object.entries(proposal.fidelity_categories).map(([category, score]) => `${fidelityCategoryLabel(category)} ${score}/100`).join(' · ')
			: '';
		const operationCount = Number(proposal.operation_count || 0);
		let workCountLabel;
		if ('selected_element' === proposal.scope) {
			/* translators: %s: number of targeted setting changes. */
			workCountLabel = sprintf(_n('%s targeted setting change', '%s targeted setting changes', operationCount, '5d-powers-for-divi'), operationCount);
		} else {
			/* translators: %s: number of native Divi blocks. */
			workCountLabel = sprintf(_n('%s native block in the generated design', '%s native blocks in the generated design', operationCount, '5d-powers-for-divi'), operationCount);
		}
		const tokenCount = Number(usage.total_tokens || 0);
		/* translators: %s: number of AI tokens used. */
		const tokenCountLabel = sprintf(_n('%s token', '%s tokens', tokenCount, '5d-powers-for-divi'), tokenCount);
		const attemptCount = Number(proposal.attempts || 1);
		/* translators: %s: number of protected build attempts. */
		const attemptCountLabel = sprintf(_n('%s protected build attempt', '%s protected build attempts', attemptCount, '5d-powers-for-divi'), attemptCount);
		const removedLineCount = Number(diff.removed_line_count || 0);
		/* translators: %s: number of saved lines replaced. */
		const removedLineCountLabel = sprintf(_n('%s saved line replaced', '%s saved lines replaced', removedLineCount, '5d-powers-for-divi'), removedLineCount);
		const addedLineCount = Number(diff.added_line_count || 0);
		/* translators: %s: number of proposed lines added. */
		const addedLineCountLabel = sprintf(_n('%s proposed line added', '%s proposed lines added', addedLineCount, '5d-powers-for-divi'), addedLineCount);
		const plannedSectionCount = Number(proposal.planned_sections || 0);
		/* translators: %s: number of planned page sections. */
		const plannedSectionCountLabel = sprintf(_n('%s planned page section', '%s planned page sections', plannedSectionCount, '5d-powers-for-divi'), plannedSectionCount);
		const stagedAssetCount = Number(proposal.staged_asset_count || 0);
		/* translators: %s: number of privately staged visual assets. */
		const stagedAssetCountLabel = sprintf(_n('%s visual asset privately staged', '%s visual assets privately staged', stagedAssetCount, '5d-powers-for-divi'), stagedAssetCount);
		/* translators: %s: mockup fidelity score out of 100. */
		const fidelityScoreLabel = sprintf(__('✓ Mockup fidelity review: %s/100', '5d-powers-for-divi'), proposal.fidelity_score);
		/* translators: %1$s: job ID; %2$s: model; %3$s: token count; %4$s: work count; %5$s: build attempt count. */
		const technicalDetailsLabel = sprintf(
			__('Job %1$s · %2$s · %3$s · %4$s · %5$s', '5d-powers-for-divi'),
			proposal.job_id || '',
			proposal.model || '',
			tokenCountLabel,
			workCountLabel,
			attemptCountLabel
		);
		/* translators: %s: build pipeline stages. */
		const pipelineLabel = sprintf(__('Pipeline: %s', '5d-powers-for-divi'), pipeline.map(pipelineStageLabel).join(' → '));
    const technical = [
      ...removed.slice(0, 8).map((line) => `− ${line}`),
      ...added.slice(0, 8).map((line) => `+ ${line}`),
    ];

    return `
      <section class="dp-builder-ai-proposal">
        <div class="dp-builder-ai-proposal__head">
          <small>${escapeHtml(__('Proposal staged · live page unchanged', '5d-powers-for-divi'))}</small>
          <strong>${escapeHtml(proposal.summary || __('5D Powers for Divi prepared the requested update.', '5d-powers-for-divi'))}</strong>
        </div>
        <div class="dp-builder-ai-proposal__body">
          ${changes.length ? `<h3>${escapeHtml(__('What would change', '5d-powers-for-divi'))}</h3><ul>${changes.map((change) => `<li>${escapeHtml(change)}</li>`).join('')}</ul>` : ''}
          <div class="dp-builder-ai-safety">
            <span>${escapeHtml(validation.valid ? __('✓ Native Divi validation passed', '5d-powers-for-divi') : __('Validation needs attention', '5d-powers-for-divi'))}</span>
            <span>${escapeHtml(__('✓ Live page not changed', '5d-powers-for-divi'))}</span>
            <span>${escapeHtml(removedLineCountLabel)}</span>
            <span>${escapeHtml(addedLineCountLabel)}</span>
            ${null !== proposal.fidelity_score && undefined !== proposal.fidelity_score && Number.isFinite(Number(proposal.fidelity_score))
							? `<span>${escapeHtml(fidelityScoreLabel)}</span>`
							: ''}
            ${proposal.planned_sections ? `<span>${escapeHtml(plannedSectionCountLabel)}</span>` : ''}
            ${proposal.staged_asset_count ? `<span>${escapeHtml(stagedAssetCountLabel)}</span>` : ''}
          </div>
					${proposal.fidelity_summary ? `<p class="dp-builder-ai__privacy"><strong>${escapeHtml(__('Fidelity review:', '5d-powers-for-divi'))}</strong> ${escapeHtml(proposal.fidelity_summary)}${fidelityCategories ? `<br>${escapeHtml(fidelityCategories)}` : ''}</p>` : ''}
          <div class="dp-builder-ai-approval">
            <small>${escapeHtml(__('Exact approval phrase', '5d-powers-for-divi'))}</small>
            <code>${escapeHtml(confirmation)}</code>
          </div>
          <div class="dp-builder-ai-confirm">
            <label for="divi-powers-ai-approval">${escapeHtml(__('Type the exact phrase above to approve this saved-page update', '5d-powers-for-divi'))}</label>
            <input id="divi-powers-ai-approval" type="text" data-builder-ai-approval value="${escapeHtml(state.aiApproval)}" autocomplete="off" autocapitalize="off" spellcheck="false" ${state.aiAction ? 'disabled' : ''}>
            <p>${escapeHtml(__('Applying updates the saved WordPress page. 5D Powers for Divi rechecks the page and creates a recovery revision first.', '5d-powers-for-divi'))}</p>
          </div>
          <div class="dp-builder-ai-proposal__buttons">
            <button type="button" data-builder-ai-copy-approval>${escapeHtml(__('Copy approval phrase', '5d-powers-for-divi'))}</button>
            <button type="button" data-builder-ai-apply ${state.aiAction || state.aiApproval.trim() !== confirmation ? 'disabled' : ''}>${escapeHtml('apply' === state.aiAction ? __('Applying safely…', '5d-powers-for-divi') : __('Apply approved change', '5d-powers-for-divi'))}</button>
            <button type="button" data-builder-ai-reset>${escapeHtml(__('Create another proposal', '5d-powers-for-divi'))}</button>
          </div>
          <p class="dp-builder-ai__privacy">${escapeHtml(__('Viewing, copying, or editing the phrase does not change the page. The update runs only when the exact phrase matches and you choose Apply.', '5d-powers-for-divi'))}</p>
          <details>
            <summary>${escapeHtml(__('Technical details', '5d-powers-for-divi'))}</summary>
            <p>${escapeHtml(technicalDetailsLabel)}</p>
            ${pipeline.length ? `<p>${escapeHtml(pipelineLabel)}</p>` : ''}
            ${technical.length ? `<div class="dp-builder-ai-diff">${technical.map((line) => `<code>${escapeHtml(line)}</code>`).join('')}</div>` : `<p>${escapeHtml(__('No line preview is available.', '5d-powers-for-divi'))}</p>`}
          </details>
        </div>
      </section>
    `;
  };

  const renderAiResult = (result) => {
    const rolledBack = Boolean(result.rolled_back);
    const confirmation = result.rollback_confirmation || '';
		/* translators: %s: WordPress revision ID. */
		const revisionLabel = sprintf(__('WordPress revision #%s', '5d-powers-for-divi'), result.revision_id || '');
    return `
      <section class="dp-builder-ai-result">
        <div class="dp-builder-ai-result__head">
          <small>${escapeHtml(rolledBack ? __('Revision restored', '5d-powers-for-divi') : __('Approved change saved', '5d-powers-for-divi'))}</small>
          <strong>${escapeHtml(rolledBack ? __('The page was rolled back safely.', '5d-powers-for-divi') : __('The page update is complete.', '5d-powers-for-divi'))}</strong>
        </div>
        <div class="dp-builder-ai-result__body">
          <p>${escapeHtml(rolledBack ? __('WordPress restored the exact pre-change revision. Reload the Visual Builder to see the restored page.', '5d-powers-for-divi') : __('5D Powers for Divi saved the approved proposal only after creating a recoverable WordPress revision. Reload the Visual Builder to see the new saved version.', '5d-powers-for-divi'))}</p>
          <div class="dp-builder-ai-result__revision">
            <span>${escapeHtml(revisionLabel)}</span>
            <span>${escapeHtml(rolledBack ? __('✓ Previous version restored', '5d-powers-for-divi') : __('✓ Recovery point created', '5d-powers-for-divi'))}</span>
          </div>
          <div class="dp-builder-ai-proposal__buttons">
            <button type="button" data-builder-ai-reload>${escapeHtml(__('Reload Visual Builder', '5d-powers-for-divi'))}</button>
            ${!rolledBack ? `<button type="button" data-builder-ai-dismiss-recent ${state.aiAction ? 'disabled' : ''}>${escapeHtml('dismiss' === state.aiAction ? __('Keeping change…', '5d-powers-for-divi') : __('Keep change & start another request', '5d-powers-for-divi'))}</button>` : ''}
          </div>
          ${!rolledBack && confirmation ? `
            <div class="dp-builder-ai-rollback">
              <h3>${escapeHtml(__('Need to undo this change?', '5d-powers-for-divi'))}</h3>
              <p>${escapeHtml(__('Rollback restores the WordPress revision created immediately before this update.', '5d-powers-for-divi'))}</p>
              <div class="dp-builder-ai-approval">
                <small>${escapeHtml(__('Exact rollback phrase', '5d-powers-for-divi'))}</small>
                <code>${escapeHtml(confirmation)}</code>
              </div>
              <div class="dp-builder-ai-confirm">
                <label for="divi-powers-ai-rollback-approval">${escapeHtml(__('Type the exact phrase to restore the previous revision', '5d-powers-for-divi'))}</label>
                <input id="divi-powers-ai-rollback-approval" type="text" data-builder-ai-rollback-approval value="${escapeHtml(state.aiRollbackApproval)}" autocomplete="off" autocapitalize="off" spellcheck="false" ${state.aiAction ? 'disabled' : ''}>
              </div>
              <div class="dp-builder-ai-proposal__buttons">
                <button type="button" data-builder-ai-rollback ${state.aiAction || state.aiRollbackApproval.trim() !== confirmation ? 'disabled' : ''}>${escapeHtml('rollback' === state.aiAction ? __('Restoring revision…', '5d-powers-for-divi') : __('Restore previous revision', '5d-powers-for-divi'))}</button>
              </div>
            </div>
          ` : ''}
        </div>
      </section>
    `;
  };

  const renderMessage = () => state.message
    ? `<div class="dp-power-map-message dp-power-map-message--${escapeHtml(state.messageType)}">${escapeHtml(state.message)}</div>`
    : '';

  const renderStat = (number, label) => `<div class="dp-power-map-stat"><strong>${escapeHtml(number)}</strong><span>${escapeHtml(label)}</span></div>`;

  const renderTab = (id, label) => `<button type="button" class="dp-power-map-tab ${state.activeTab === id ? 'is-active' : ''}" data-power-map-tab="${id}">${escapeHtml(label)}</button>`;

  const renderContentOnly = () => {
    const content = document.querySelector('#divi-powers-power-map [data-power-map-content]');
    if (!content || !state.scan) return;

    let html = '';
    if ('groups' === state.activeTab) html = renderGroups();
    else if ('issues' === state.activeTab) html = renderIssues();
    else if ('elements' === state.activeTab) html = renderElements();
    else html = renderPowerIds();

    content.innerHTML = html;
  };

  const renderPowerIds = () => {
    const ids = Object.values(state.scan.power_ids || {})
      .filter(matchesQuery)
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));

    if (!ids.length) return `<div class="dp-power-map-empty">${escapeHtml(__('No matching Power IDs were found in the saved page.', '5d-powers-for-divi'))}</div>`;

    return `<div class="dp-power-map-list">${ids.map((item) => {
      const definitions = item.definitions || [];
      const references = item.references || [];
      const entryPoints = item.entry_points || [];
      const activationSources = [...references, ...entryPoints];
      const badges = [];
      if (item.duplicate) badges.push(renderBadge(__('Duplicate', '5d-powers-for-divi'), 'error'));
      else if (item.unused) badges.push(renderBadge(__('No activation source', '5d-powers-for-divi'), 'info'));
      else if (entryPoints.length && !references.length) badges.push(renderBadge(__('Automatic entry', '5d-powers-for-divi'), 'success'));
      else badges.push(renderBadge(__('Connected ID', '5d-powers-for-divi'), 'success'));
			/* translators: %s: number of Power ID definitions. */
			const definitionCount = sprintf(_n('%s definition', '%s definitions', definitions.length, '5d-powers-for-divi'), definitions.length);
			/* translators: %s: number of activation sources. */
			const activationCount = sprintf(_n('%s activation source', '%s activation sources', activationSources.length, '5d-powers-for-divi'), activationSources.length);

      return `
        <article class="dp-power-map-card">
          <div class="dp-power-map-card__head">
            <div class="dp-power-map-card__title"><code>${escapeHtml(item.id)}</code><small>${escapeHtml(definitionCount)} · ${escapeHtml(activationCount)}</small></div>
            <div class="dp-power-map-badges">${badges.join('')}</div>
          </div>
          <div class="dp-power-map-card__body">
            <div class="dp-power-map-section-label">${escapeHtml(__('Defined by', '5d-powers-for-divi'))}</div>
            ${definitions.map((definition) => {
							/* translators: %1$s: Divi module name; %2$s: saved block path. */
							return renderRow(definition.label, sprintf(__('%1$s · block %2$s', '5d-powers-for-divi'), definition.module, definition.path));
						}).join('')}
            <div class="dp-power-map-section-label">${escapeHtml(__('Opened or used by', '5d-powers-for-divi'))}</div>
            ${activationSources.length
              ? activationSources.map((source) => renderRow(source.label, source.kind_label || source.kind)).join('')
              : renderRow(__('No activation source', '5d-powers-for-divi'), __('May be reserved for custom code or a future control.', '5d-powers-for-divi'))}
          </div>
          <div class="dp-power-map-actions">
            <button type="button" class="dp-power-map-action" data-power-map-copy="${escapeHtml(item.id)}">${escapeHtml(__('Copy ID', '5d-powers-for-divi'))}</button>
            ${item.duplicate
              ? `<button type="button" class="dp-power-map-action" disabled title="${escapeHtml(__('Resolve duplicate definitions manually before renaming.', '5d-powers-for-divi'))}">${escapeHtml(__('Rename unavailable', '5d-powers-for-divi'))}</button>`
              : `<button type="button" class="dp-power-map-action dp-power-map-action--primary" data-power-map-rename="${escapeHtml(item.id)}">${escapeHtml(__('Safe Rename', '5d-powers-for-divi'))}</button>`}
          </div>
        </article>
      `;
    }).join('')}</div>`;
  };

  const renderGroups = () => {
    const groups = (state.scan.groups || []).filter(matchesQuery);
    if (!groups.length) return `<div class="dp-power-map-empty">${escapeHtml(__('No matching Content Switcher groups were found.', '5d-powers-for-divi'))}</div>`;

    return `<div class="dp-power-map-list">${groups.map((group) => {
			const controlCount = (group.controls || []).length;
			/* translators: %s: number of controls in a Content Switcher group. */
			const controlCountLabel = sprintf(_n('%s control', '%s controls', controlCount, '5d-powers-for-divi'), controlCount);
			return `
      <article class="dp-power-map-card">
        <div class="dp-power-map-card__head">
          <div class="dp-power-map-card__title"><strong>${escapeHtml(group.id)}</strong><small>${escapeHtml(group.type_label || group.type)}</small></div>
          <div class="dp-power-map-badges">${renderBadge(controlCountLabel, 'info')}${(group.issues || []).length ? renderBadge(__('Needs attention', '5d-powers-for-divi'), 'warning') : renderBadge(__('Mapped', '5d-powers-for-divi'), 'success')}</div>
        </div>
        <div class="dp-power-map-card__body">
          <div class="dp-power-map-section-label">${escapeHtml(__('Controls', '5d-powers-for-divi'))}</div>
          ${(group.controls || []).map((control) => renderRow(control.label, control.node_id)).join('') || renderRow(__('No controls', '5d-powers-for-divi'), '')}
          <div class="dp-power-map-section-label">${escapeHtml(__('Targets', '5d-powers-for-divi'))}</div>
          ${(group.targets || []).map((target) => renderRow(target, __('Power ID', '5d-powers-for-divi'))).join('') || renderRow(__('Actions determine targets dynamically', '5d-powers-for-divi'), __('Previous / Next or progress-only control', '5d-powers-for-divi'))}
          ${(group.issues || []).map((issue) => renderRow(issue, __('Group issue', '5d-powers-for-divi'))).join('')}
        </div>
      </article>
    `;
		}).join('')}</div>`;
  };

  const renderIssues = () => {
    const order = { error: 0, warning: 1, info: 2 };
    const issues = (state.scan.issues || [])
      .filter(matchesQuery)
      .sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));

    if (!issues.length) return `<div class="dp-power-map-empty">${escapeHtml(__('No matching issues. The saved page wiring looks clean.', '5d-powers-for-divi'))}</div>`;

    return `<div class="dp-power-map-list">${issues.map((issue) => `
      <article class="dp-power-map-card">
        <div class="dp-power-map-card__head">
          <div class="dp-power-map-card__title"><strong>${escapeHtml(issue.message)}</strong><small>${escapeHtml(issue.label || issue.power_id || __('Page relationship', '5d-powers-for-divi'))}</small></div>
          <div class="dp-power-map-badges">${renderBadge(issue.severity_label || issue.severity, issue.severity)}</div>
        </div>
        ${(issue.power_id || issue.node_id) ? `<div class="dp-power-map-card__body">${issue.power_id ? renderRow(issue.power_id, __('Power ID', '5d-powers-for-divi')) : ''}${issue.node_id ? renderRow(issue.node_id, __('Saved block reference', '5d-powers-for-divi')) : ''}</div>` : ''}
      </article>
    `).join('')}</div>`;
  };

  const renderElements = () => {
    const nodes = (state.scan.nodes || []).filter(matchesQuery);
    if (!nodes.length) return `<div class="dp-power-map-empty">${escapeHtml(__('No matching powered Divi elements were found.', '5d-powers-for-divi'))}</div>`;

    return `<div class="dp-power-map-list">${nodes.map((node) => `
      <article class="dp-power-map-card">
        <div class="dp-power-map-card__head">
          <div class="dp-power-map-card__title"><strong>${escapeHtml(node.label)}</strong><small>${escapeHtml(sprintf(
							/* translators: %1$s: Divi module name; %2$s: saved block path. */
							__('%1$s · block %2$s', '5d-powers-for-divi'),
							node.module,
							node.path
						))}</small></div>
          <div class="dp-power-map-badges">${(node.role_labels || node.roles || []).map((role) => renderBadge(role, 'info')).join('')}</div>
        </div>
        <div class="dp-power-map-card__body">
          ${node.power_id ? renderRow(node.power_id, __('Defined Power ID', '5d-powers-for-divi')) : ''}
          ${(node.references || []).map((reference) => renderRow(reference.target_id, reference.kind_label || reference.kind)).join('')}
          ${(node.entry_points || []).map((entryPoint) => renderRow(entryPoint.target_id, entryPoint.kind_label || entryPoint.kind)).join('')}
          ${(node.group_ids || []).map((groupId) => renderRow(groupId, __('Group ID', '5d-powers-for-divi'))).join('')}
        </div>
      </article>
    `).join('')}</div>`;
  };

  const renderBadge = (label, type = '') => `<span class="dp-power-map-badge ${type ? `dp-power-map-badge--${escapeHtml(type)}` : ''}">${escapeHtml(label)}</span>`;
  const renderRow = (title, subtitle) => `<div class="dp-power-map-row"><div><strong>${escapeHtml(title)}</strong>${subtitle ? `<span>${escapeHtml(subtitle)}</span>` : ''}</div></div>`;

  const pageSettingsObservers = new WeakSet();

  const allBuilderWindows = () => {
    const result = [];
    const add = (target) => {
      if (!target || result.includes(target)) return;
      try {
        if (!target.document) return;
        result.push(target);
        for (const frame of target.document.querySelectorAll?.('iframe') || []) {
          try { add(frame.contentWindow); } catch (error) {}
        }
      } catch (error) {}
    };
    add(window);
    try { add(window.parent); } catch (error) {}
    try { add(window.top); } catch (error) {}
    return result;
  };

  const injectPageSettingsLauncher = (targetDocument) => {
    if (!targetDocument?.body) return;
    if (!targetDocument.getElementById('divi-powers-page-settings-style')) {
      const style = targetDocument.createElement('style');
      style.id = 'divi-powers-page-settings-style';
      style.textContent = `
        .dp-page-settings-ai-launcher { margin: 10px 0; }
        .dp-page-settings-ai-launcher button { width: 100%; min-height: 48px; padding: 10px 13px; border: 1px solid #7650ee; border-radius: 6px; background: linear-gradient(135deg,#7446f5,#5d35d8); color: #fff; text-align: left; cursor: pointer; box-shadow: 0 6px 18px rgba(89,52,210,.18); }
        .dp-page-settings-ai-launcher button:hover,
        .dp-page-settings-ai-launcher button:focus,
        .dp-page-settings-ai-launcher button:focus-visible { border-color: #5d35d8 !important; background: linear-gradient(135deg,#6337e3,#4c28bd) !important; color: #fff !important; box-shadow: 0 8px 22px rgba(70,38,175,.28) !important; outline: 2px solid rgba(117,80,238,.28); outline-offset: 2px; }
        .dp-page-settings-ai-launcher strong { display: block; color: #fff; font: 700 14px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
        .dp-page-settings-ai-launcher span { display: block; margin-top: 3px; color: rgba(255,255,255,.86); font: 500 11px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
        .dp-page-settings-ai-launcher button:hover strong,
        .dp-page-settings-ai-launcher button:focus strong,
        .dp-page-settings-ai-launcher button:focus-visible strong { color: #fff !important; }
        .dp-page-settings-ai-launcher button:hover span,
        .dp-page-settings-ai-launcher button:focus span,
        .dp-page-settings-ai-launcher button:focus-visible span { color: rgba(255,255,255,.92) !important; }
      `;
      targetDocument.head?.appendChild(style);
    }

    const buttons = Array.from(targetDocument.querySelectorAll('button, [role="button"]'));
    const nativeAiButton = buttons.find((button) => normalize(button.textContent).includes('generate content with ai'));
    if (!nativeAiButton || nativeAiButton.parentElement?.querySelector(':scope > .dp-page-settings-ai-launcher')) return;

    const wrapper = targetDocument.createElement('div');
    wrapper.className = 'dp-page-settings-ai-launcher';
    const button = targetDocument.createElement('button');
    button.type = 'button';
    button.innerHTML = `<strong>${escapeHtml(__('✦ Build with 5D Powers for Divi AI', '5d-powers-for-divi'))}</strong><span>${escapeHtml(__('Describe a page, add a section, or refine a selected element.', '5d-powers-for-divi'))}</span>`;
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      state.workspace = 'assistant';
      render();
      togglePanel(true);
    });
    wrapper.appendChild(button);
    nativeAiButton.insertAdjacentElement('afterend', wrapper);
  };

  const observePageSettings = () => {
    for (const targetWindow of allBuilderWindows()) {
      let targetDocument = null;
      try { targetDocument = targetWindow.document; } catch (error) {}
      if (!targetDocument?.body) continue;
      injectPageSettingsLauncher(targetDocument);
      if (pageSettingsObservers.has(targetDocument)) continue;
      const observer = new MutationObserver(() => injectPageSettingsLauncher(targetDocument));
      observer.observe(targetDocument.body, { childList: true, subtree: true });
      pageSettingsObservers.add(targetDocument);
    }
  };

  const initialize = () => {
    state.config = getConfig();
    const builderConfig = windows().some((targetWindow) => {
      try { return Boolean(targetWindow.diviPowersBuilderBridge); } catch (error) { return false; }
    });
    if (!state.config?.enabled && !builderConfig) return false;

    state.builderAvailable = builderConfig;
    state.powerMapAvailable = Boolean(state.config?.enabled);
    state.postId = findPostId(state.config);
    state.workspace = builderConfig ? 'assistant' : 'map';
    createUi();
    render();
    observePageSettings();
    window.setInterval(observePageSettings, 1500);
    return true;
  };

  window.addEventListener('divi-powers:builder-context', (event) => {
    state.selection = event?.detail?.selection || null;
    if ('assistant' === state.workspace && !builderHubFieldIsFocused()) render();
  });

  const boot = () => {
    let attempts = 0;
    const tryInitialize = () => {
      attempts += 1;
      if (initialize() || attempts >= 40) return;
      window.setTimeout(tryInitialize, 250);
    };
    tryInitialize();
  };

  if ('loading' === document.readyState) document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
