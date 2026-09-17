(function () {
  'use strict';

  const __ = window.wp?.i18n?.__ || window.vendor?.wp?.i18n?.__ || ((text) => text);

  let config = window.diviPowersBuilderBridge || {};
  try { if (!config.ajaxUrl && window.parent) config = window.parent.diviPowersBuilderBridge || config; } catch (error) {}
  try { if (!config.ajaxUrl && window.top) config = window.top.diviPowersBuilderBridge || config; } catch (error) {}
  if (!config.ajaxUrl || !config.nonce || !config.postId) return;

  const state = { selection: null, signature: '', syncTimer: null, eventTimer: null, lastSentAt: 0 };
  const clean = (value) => String(value == null ? '' : value).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const textKey = (key) => /content|body|text|title|heading|headline|subtitle|label|button|quote|author|description|caption|html|value/i.test(String(key || ''));
  const skipKey = (key) => /url|href|src|color|background|padding|margin|width|height|class|style|css|icon|image|font|shadow|border|spacing|animation/i.test(String(key || ''));

  function collectFields(value, path = [], fields = [], depth = 0) {
    if (depth > 6 || fields.length >= 20 || value == null) return fields;
    if (typeof value === 'string') {
      const key = path[path.length - 1] || '';
      const text = clean(value);
      if (text && !/^(#|https?:|mailto:|tel:)/i.test(text) && (textKey(key) || text.length > 8)) {
        fields.push({
          path: path.join('.'),
          label: String(key || __('text', '5d-powers-for-divi')).replace(/[_-]+/g, ' '),
          text: text.slice(0, 1000),
        });
      }
      return fields;
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => collectFields(item, path.concat(String(index)), fields, depth + 1));
      return fields;
    }
    if (typeof value === 'object') {
      Object.keys(value).forEach((key) => {
        if (!skipKey(key) || textKey(key)) collectFields(value[key], path.concat(key), fields, depth + 1);
      });
    }
    return fields;
  }

  function builderWindows() {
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
  }

  function dataSources(target) {
    const sources = [];
    try {
      for (const data of [target.vendor?.wp?.data, target.wp?.data]) {
        if (data?.select && !sources.includes(data)) sources.push(data);
      }
    } catch (error) {}
    return sources;
  }

  function selectedWordPressBlock() {
    for (const target of builderWindows()) {
      for (const data of dataSources(target)) {
        for (const store of ['core/block-editor', 'core/editor']) {
          try {
            const block = data.select(store)?.getSelectedBlock?.();
            if (block) return block;
          } catch (error) {}
        }
      }
    }
    return null;
  }

  function selectedDiviStoreModule() {
    const stores = ['divi/edit-post', 'divi/edit-post/store', 'divi/visual-builder', 'divi/builder'];
    const idGetters = [
      'getSelectedModuleId',
      'getActiveModuleId',
      'getCurrentModuleId',
      'getSelectedModule',
      'getActiveModule',
      'getCurrentModule',
    ];

    for (const target of builderWindows()) {
      for (const data of dataSources(target)) {
        for (const store of stores) {
          let selector = null;
          try { selector = data.select(store); } catch (error) {}
          if (!selector) continue;

          for (const getter of idGetters) {
            if (typeof selector[getter] !== 'function') continue;
            try {
              const result = selector[getter]();
              const id = typeof result === 'string'
                ? result
                : result?.id || result?.moduleId || result?.contentId || result?.clientId || '';
              if (!id) continue;

              const module = typeof result === 'object' && result ? result : selector.getModule?.(id) || {};
              const attrs = selector.getModuleAttrs?.(id) || module?.attrs || module?.attributes || {};
              return {
                id,
                name: selector.getModuleName?.(id) || module?.name || module?.label || '',
                type: selector.getModuleType?.(id) || module?.type || module?.name || '',
                attrs,
                source: 'divi_data_store',
              };
            } catch (error) {}
          }
        }
      }
    }
    return null;
  }

  function diviTypeFromElement(element) {
    const classes = Array.from(element?.classList || []);
    const generic = new Set([
      'et_pb_module',
      'et_pb_section',
      'et_pb_row',
      'et_pb_column',
      'et_pb_row_inner',
      'et_pb_specialty_column',
      'et_pb_bg_layout_light',
      'et_pb_bg_layout_dark',
      'et_pb_equal_columns',
      'et_pb_with_background',
    ]);
    return classes.find((token) => /^et_pb_[a-z0-9_]+$/.test(token) && !generic.has(token)) || '';
  }

  function friendlyDiviName(type) {
    return String(type || '')
      .replace(/^et_pb_/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function selectedDiviDomModule() {
    const selectors = [
      '.et-vb-module--is-edited[data-id]',
      '[data-id][class*="--is-edited"]',
      '.et_pb_module.et_vb_options_visible[data-id]',
    ];

    for (const target of builderWindows()) {
      let element = null;
      try {
        for (const selector of selectors) {
          element = target.document.querySelector(selector);
          if (element) break;
        }
      } catch (error) {}
      if (!element) continue;

      const id = element.getAttribute('data-id') || element.dataset?.id || '';
      if (!id) continue;
      const type = diviTypeFromElement(element) || 'et_pb_module';
      const content = clean(element.innerText || element.textContent || '').slice(0, 4000);
      return {
        id,
        name: friendlyDiviName(type) || __('Divi module', '5d-powers-for-divi'),
        type,
        attrs: content ? { content } : {},
        source: 'divi_canvas_selection',
      };
    }
    return null;
  }

  function selectedDiviModule() {
    return selectedDiviStoreModule() || selectedDiviDomModule();
  }

  function activeSettingsField() {
    for (const target of builderWindows()) {
      let active = null;
      try { active = target.document.activeElement; } catch (error) {}
      if (!active || (!/^(INPUT|TEXTAREA)$/i.test(active.tagName || '') && !active.isContentEditable)) continue;
      const root = active.closest?.('[role="dialog"],[aria-modal="true"],[class*="settings"],[class*="et-vb"],[class*="et-fb"]');
      if (!root) continue;
      const label = active.getAttribute?.('aria-label') || active.getAttribute?.('placeholder') || active.name || '';
      return {
        label: clean(label),
        text: clean('value' in active ? active.value : active.textContent),
        path: active.name || label || 'activeField',
      };
    }
    return null;
  }

  function getSelectedContext() {
    const divi = selectedDiviModule();
    const block = selectedWordPressBlock();
    const field = activeSettingsField();
    const attrs = divi?.attrs || block?.attributes || {};
    const name = divi?.name || block?.name || '';
    const moduleType = divi?.type || block?.name || '';
    const id = divi?.id || block?.clientId || '';
    const fields = collectFields(attrs);
    if (field?.text) fields.unshift(field);

    const structuralName = name + ' ' + moduleType;
    const type = /section/i.test(structuralName)
      ? 'section'
      : /column/i.test(structuralName)
        ? 'column'
        : /row/i.test(structuralName)
          ? 'row'
          : name || moduleType
            ? 'module'
            : 'page';

    return {
      source: field ? 'divi_settings_field' : divi?.source || (block ? 'wordpress_block_selection' : 'divi_builder_page'),
      type,
      label: field?.label
        ? (name || __('Divi element', '5d-powers-for-divi')) + ' — ' + field.label
        : name || __('Current Divi page', '5d-powers-for-divi'),
      moduleName: name,
      moduleType,
      blockName: block?.name || '',
      clientId: block?.clientId || '',
      diviId: id,
      moduleId: id,
      fieldName: field?.path || '',
      fieldLabel: field?.label || '',
      text: fields.map((item) => item.text).filter(Boolean).slice(0, 12).join(' ').slice(0, 2000),
      fields: fields.slice(0, 20),
    };
  }

  function request(action, values = {}) {
    const body = new URLSearchParams({ action, nonce: config.nonce, post_id: String(config.postId), ...values });
    return fetch(config.ajaxUrl, { method: 'POST', credentials: 'same-origin', body })
      .then((response) => response.json())
      .then((json) => {
        if (!json?.success) {
          throw new Error(json?.data?.message || __('Builder Bridge request failed.', '5d-powers-for-divi'));
        }
        return json.data;
      });
  }

  function emit(selection) {
    const detail = { version: config.version, postId: config.postId, selection };
    window.dispatchEvent(new CustomEvent(config.contextEvent || 'divi-powers:builder-context', { detail }));
    try { window.parent?.dispatchEvent(new CustomEvent(config.contextEvent || 'divi-powers:builder-context', { detail })); } catch (error) {}
    try {
      if (window.top && window.top !== window.parent) {
        window.top.dispatchEvent(new CustomEvent(config.contextEvent || 'divi-powers:builder-context', { detail }));
      }
    } catch (error) {}
  }

  function sync() {
    const selection = getSelectedContext();
    const signature = JSON.stringify(selection);
    const now = Date.now();
    const changed = signature !== state.signature;
    if (!changed && now - state.lastSentAt < 30000) return selection;
    state.selection = selection;
    state.signature = signature;
    state.lastSentAt = now;
    if (changed) emit(selection);
    clearTimeout(state.syncTimer);
    state.syncTimer = setTimeout(() => {
      request('divi_powers_builder_update_selection', { selection: JSON.stringify(selection) }).catch(() => {});
    }, 300);
    return selection;
  }

  const bridge = window.DivPowersBuilderBridge || (window.DivPowersBuilderBridge = {});
  bridge.version = config.version;
  bridge.getSelectedContext = getSelectedContext;
  bridge.getPageContext = () => request('divi_powers_builder_get_context');
  bridge.saveSelectedContext = () => {
    const selection = getSelectedContext();
    state.selection = selection;
    state.signature = JSON.stringify(selection);
    state.lastSentAt = Date.now();
    emit(selection);
    return request('divi_powers_builder_update_selection', { selection: JSON.stringify(selection) })
      .then(() => selection);
  };
  bridge.openAssistant = () => {
    const selection = sync();
    window.dispatchEvent(new CustomEvent(config.assistantEvent || 'divi-powers:assistant-open', { detail: { postId: config.postId, selection } }));
    return selection;
  };
  bridge.isReady = () => true;

  const isBuilderHubEvent = (event) => {
    const target = event?.target;
    return Boolean(target?.closest?.('#divi-powers-power-map, #divi-powers-power-map-launcher'));
  };
  const scheduleSync = (event) => {
    if (isBuilderHubEvent(event)) return;
    clearTimeout(state.eventTimer);
    state.eventTimer = setTimeout(sync, 90);
  };
  const start = () => {
    sync();
    for (const target of builderWindows()) {
      try {
        target.document.addEventListener('pointerup', scheduleSync, true);
        target.document.addEventListener('focusin', scheduleSync, true);
      } catch (error) {}
    }
    setInterval(sync, 800);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
