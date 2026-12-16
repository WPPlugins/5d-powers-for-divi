(function () {
  'use strict';
  if (window.DiviPowersChatGPTGuide) return;

  const fallbackSprintf = (format, ...values) => {
    let nextValue = 0;
    return String(format).replace(/%(?:(\d+)\$)?[sd]/g, (token, position) => {
      const index = position ? Number(position) - 1 : nextValue++;
      return undefined === values[index] ? token : String(values[index]);
    });
  };
  const i18n = window.wp?.i18n || window.vendor?.wp?.i18n || {
    __: (text) => text,
    sprintf: fallbackSprintf,
  };

  const { __, sprintf } = i18n;

  const escapeHtml = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  const safeUrl = (value) => {
    if (!value) return '';
    try {
      const url = new URL(value, window.location.href);
      return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
    } catch (error) { return ''; }
  };

  const steps = (context) => {
    const site = safeUrl(context.siteUrl) || __('your_site_url', '5d-powers-for-divi');
    const page = context.pageUrl ? safeUrl(context.pageUrl) : __('your_page_url', '5d-powers-for-divi');
    return [
      {
        title: __( 'Create a mockup, then build it in Divi', '5d-powers-for-divi' ),
        instruction: __( 'Attach your logo, brand assets and inspiration. Use this prompt in one conversation and approve the image before the build starts.', '5d-powers-for-divi' ),
        prompt: sprintf(__( 'Design a page_type for business_name aimed at target_audience. The main action is primary_action. Use visual_style and brand_colors. Ask for missing brand assets or essential facts first.\n\nFirst, generate one full-page desktop website mockup as an image, from header to footer. Show the actual layout, readable headlines, buttons and imagery without a browser frame or device. If image generation is unavailable, give me a ready-to-use image prompt and wait for the resulting image. Stop for my feedback. Do not edit WordPress.\n\nAfter I approve the image, use it as the visual reference for %2$s on %1$s. Verify Divi Powers access and inspect the saved page and layout requirements. Build the design with native editable Divi 5 sections, rows and modules. Match typography, spacing, colors and proportions. Use separate image assets and real text and buttons. Never flatten the mockup into a page background. Preserve unrelated content and global templates. Adapt the design for tablet and phone.\n\nIf you have editing access, validate and save a new draft or linked working copy. Otherwise give me step-by-step Divi settings. Compare the preview with the approved image, flag differences and share the preview link if available. Leave publication to me.', '5d-powers-for-divi' ), site, page)
      },
      {
        title: __('Check access', '5d-powers-for-divi'),
        instruction: __('Paste this into your chat after connecting. For advice without a connection, start with the planning prompt.', '5d-powers-for-divi'),
        prompt: sprintf(__('Check whether Divi Powers is connected to %s. Use divi_powers_get_site_status and tell me which page tools are available. If the site is not connected, ask me to connect it before claiming to inspect or edit WordPress.', '5d-powers-for-divi'), site)
      },
      {
        title: __('Plan the Divi 5 change', '5d-powers-for-divi'),
        instruction: __('Describe the goal and provide references. The assistant should inspect the saved page when connected and use native editable Divi 5 modules.', '5d-powers-for-divi'),
        prompt: sprintf(__('Help me plan an editable native Divi 5 page or update. Site: %1$s. Target: %2$s. Goal: page_goal. Audience: target_audience. Brand: brand_style. If connected, inspect the saved page and its layout contract. Otherwise ask me for the page copy or screenshots and give me manual steps. Show me the proposed structure and copy before editing.', '5d-powers-for-divi'), site, page)
      },
      {
        title: __('Save a draft or working copy', '5d-powers-for-divi'),
        instruction: __('For a new page, create a WordPress draft or Pending Review page. For a published page, create a linked working copy while the current URL stays live.', '5d-powers-for-divi'),
        prompt: __('If you lack editing access, give me manual steps and stop. Otherwise build the approved native Divi 5 layout. Validate it, then save a new draft or a linked working copy for this published page. Return the WordPress edit and preview links. Do not update the live page unless I ask.', '5d-powers-for-divi')
      },
      {
        title: __('Review and publish', '5d-powers-for-divi'),
        instruction: __('Review the preview on desktop, tablet, and phone. When ready, publish in WordPress or ask the connected assistant to publish the linked working copy. A WordPress revision provides a restore point.', '5d-powers-for-divi'),
        prompt: __('If you cannot inspect the draft, request screenshots. Compare the saved draft with my goal and list anything still needing my browser check. If I ask you to publish a linked working copy, re-read it and its source first, then publish the update to the original page. Give me the live URL and revision ID.', '5d-powers-for-divi')
      },
      {
        title: __( 'Explore three design directions', '5d-powers-for-divi' ),
        instruction: __( 'Compare styles before committing to a layout.', '5d-powers-for-divi' ),
        prompt: __( 'Create three separate homepage mockup images for business_name. Use the same offer, main_offer, and the same call to action, primary_action. Explore an editorial layout, a product-led layout and a bold typographic layout. Give each a different hero composition and section order. Show one design per image. If images are unavailable, write three image prompts. Wait for my choice before building anything.', '5d-powers-for-divi' )
      },
      {
        title: __( 'Build from an image I already have', '5d-powers-for-divi' ),
        instruction: __( 'Attach your approved screenshot or mockup.', '5d-powers-for-divi' ),
        prompt: sprintf(__( 'Recreate my attached design as an editable Divi 5 draft for %2$s. Inspect the image section by section. Use separate assets, live headings, native buttons, icon lists and reusable presets. Ask for missing assets. Match the reference at desktop width and adapt for tablet and phone. Preserve global templates. If you cannot save a draft, give me the module settings in build order. Do not publish.', '5d-powers-for-divi' ), site, page)
      },
      {
        title: __( 'Redesign one section', '5d-powers-for-divi' ),
        instruction: __( 'Keep everything outside the selected section intact.', '5d-powers-for-divi' ),
        prompt: sprintf(__( 'On %2$s, redesign only section_name to help visitors primary_action. Create a before-and-after explanation and an image of the proposed section. Keep the surrounding typography and color palette. Wait for approval before making a draft. If you cannot inspect the page, ask for a screenshot.', '5d-powers-for-divi' ), site, page)
      },
      {
        title: __( 'Add an editable accent or divider', '5d-powers-for-divi' ),
        instruction: __( 'Choose one section and describe the visual effect.', '5d-powers-for-divi' ),
        prompt: sprintf(__( 'Verify that you are connected to %1$s and inspect the saved layout of %2$s. Read its native layout contract. Add an editable Text Accent or Custom Divider to section_name for page_goal if the contract supports it. Preserve the surrounding content, links, and responsive settings. Validate the proposed layout and save a draft or working copy. Check what renders at desktop and phone sizes. Tell me which Visual Builder settings still need a manual check.', '5d-powers-for-divi' ), site, page)
      },
      {
        title: __( 'Create separate image assets', '5d-powers-for-divi' ),
        instruction: __( 'Use the approved mockup to plan production artwork.', '5d-powers-for-divi' ),
        prompt: __( 'Review my approved mockup and list each image needed for section_name with its aspect ratio, crop and focal point. Create the individual images in visual_style or give me a prompt for each. Keep text, buttons and icons separate for Divi. Include suggested alt text and mark decorative images.', '5d-powers-for-divi' )
      },
      {
        title: __( 'Improve the page copy', '5d-powers-for-divi' ),
        instruction: __( 'Give your assistant a specific audience and action.', '5d-powers-for-divi' ),
        prompt: sprintf(__( 'Review the copy on %2$s for target_audience. Ask me to paste it if needed. Write three headline and subheading pairs, one clear button label for primary_action and a shorter version of each section in brand_voice. Keep factual claims accurate. Return copy only.', '5d-powers-for-divi' ), site, page)
      },
      {
        title: __( 'Plan a WooCommerce funnel', '5d-powers-for-divi' ),
        instruction: __( 'Map the path from an offer to an order.', '5d-powers-for-divi' ),
        prompt: sprintf(__( 'Plan a Divi and WooCommerce funnel for product_name at offer_price. Map the landing page, checkout and confirmation. Check which Divi Powers tools and reviewed draft actions are available on %1$s. Show the proposed configuration and test cases. If I ask you to queue a supported draft, give me the WordPress review link and wait for approval there. Keep the funnel inactive and use test products and test payments for QA.', '5d-powers-for-divi' ), site, page)
      },
      {
        title: __( 'Check mobile and accessibility', '5d-powers-for-divi' ),
        instruction: __( 'Attach desktop and phone screenshots if the preview is private.', '5d-powers-for-divi' ),
        prompt: sprintf(__( 'Review %2$s at desktop, tablet and phone sizes. Check wrapping, overflow, contrast, focus order, tap targets and loading behavior. Distinguish observed issues from checks that need a browser. Suggest specific native Divi settings for each fix. Do not edit the page.', '5d-powers-for-divi' ), site, page)
      },
      {
        title: __( 'Compare the build to the mockup', '5d-powers-for-divi' ),
        instruction: __( 'Attach the approved image and a screenshot of the current build.', '5d-powers-for-divi' ),
        prompt: sprintf(__( 'Compare the approved mockup with the saved preview of %2$s. Go section by section and rank differences in layout, spacing, typography, imagery and alignment. Give me exact Divi controls to adjust where you can verify them. Ask for screenshots if needed. Wait for my approval before editing.', '5d-powers-for-divi' ), site, page)
      }
    ];
  };

  const addStyles = () => {
    if (document.getElementById('dp-chatgpt-guide-style')) return;
    const style = document.createElement('style');
    style.id = 'dp-chatgpt-guide-style';
    style.textContent = `
      .dp-chatgpt-guide { color:#343044; font:13px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; overflow-wrap:anywhere; }
      .dp-chatgpt-guide * { box-sizing:border-box; }
      .dp-chatgpt-guide h3 { margin:0 0 8px; color:#2b2437; font-size:20px; line-height:1.3; }
      .dp-chatgpt-guide p { margin:8px 0 14px; font-size:13px; line-height:1.6; }
      .dp-chatgpt-guide__actions { display:flex; flex-wrap:wrap; gap:10px; margin:14px 0 20px; }
      .dp-chatgpt-guide a { color:#5931be; text-decoration:underline; }
      .dp-chatgpt-guide__actions a, .dp-chatgpt-guide button { display:inline-block; min-height:36px; padding:8px 12px; border:1px solid #c9bedf; border-radius:7px; background:#fff; color:#502d9b; font:600 12px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; text-decoration:none; cursor:pointer; }
      .dp-assistant-card { padding:14px; border:1px solid #ded8ee; border-radius:12px; background:#fff; margin-bottom:20px; }
      .dp-assistant-line { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px; }
      .dp-assistant-line strong { flex:1 1 145px; }
      .dp-assistant-line strong::before { content:""; display:inline-block; width:9px; height:9px; border-radius:50%; margin-right:7px; background:#797284; }
      .dp-assistant-line [data-state="recent"]::before { background:#00825b; }
      .dp-assistant-line [data-state="authorized"]::before { background:#4864d9; }
      .dp-assistant-line [data-state="refresh"]::before { background:#b65e00; }
      .dp-chatgpt-guide [data-dp-next] { margin:0 6px 6px 0; }
      .dp-chatgpt-guide [data-dp-copy-guide] { background:#6335c9; color:white; border-color:#6335c9; }
      .dp-chatgpt-guide button[hidden] { display:none; }
      .dp-chatgpt-guide textarea.dp-endpoint { min-height:68px; }
      .dp-chatgpt-guide details + h3 { margin-top:22px; }
      .dp-chatgpt-guide details { margin:12px 0; border:1px solid #ddd6e9; border-radius:9px; background:#fff; }
      .dp-chatgpt-guide summary { padding:14px; color:#362849; font-weight:750; cursor:pointer; }
      .dp-chatgpt-guide__step { padding:0 14px 14px; }
      .dp-chatgpt-guide label { display:block; margin:10px 0 6px; font-weight:600; }
      .dp-chatgpt-guide textarea { display:block; width:100%; min-height:170px; max-height:460px; resize:vertical; margin:0 0 10px; padding:12px; border:1px solid #d8d0e4; border-radius:6px; background:#faf9fc; color:#30283d; font:12px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
      .dp-chatgpt-guide textarea:focus, .dp-chatgpt-guide button:focus-visible, .dp-chatgpt-guide a:focus-visible, .dp-chatgpt-guide summary:focus-visible { outline:2px solid #7042dc; outline-offset:3px; }
      .dp-chatgpt-guide__status { display:block; min-height:20px; margin-top:7px; color:#575062; font-size:12px; }
      .dp-chatgpt-guide__note { padding:12px; border-left:3px solid #9a7bcf; background:#f3eefb; border-radius:4px; }
    `;
    document.head.appendChild(style);
  };

  const watchConnection = (guide, context) => {
    const output = guide.querySelector('[data-dp-state]');
    const refresh = guide.querySelector('[data-dp-refresh]');
    const panel = guide.closest('.dp-power-map-panel');
    const labels = {
      off: __('Remote access is off', '5d-powers-for-divi'),
      ready: __('Ready to connect', '5d-powers-for-divi'),
      authorized: __('Authorized for your account', '5d-powers-for-divi'),
      recent: __('Active in the last 5 minutes', '5d-powers-for-divi'),
      refresh: __('Waiting for access renewal', '5d-powers-for-divi'),
      unknown: __('Status unavailable', '5d-powers-for-divi'),
    };
    const endpoint = safeUrl(context.ajaxUrl);
    if (!context.canCheckAssistant || !endpoint || !context.nonce || new URL(endpoint).origin !== location.origin) {
      refresh.hidden = true;
      output.textContent = context.canCheckAssistant ? labels.unknown : __('An administrator can check the connection.', '5d-powers-for-divi');
      return;
    }
    let timer, request;
    const visible = () => guide.isConnected && !document.hidden && !panel?.hidden && guide.getClientRects().length > 0;
    const update = async () => {
      clearTimeout(timer);
      if (!visible() || request) return;
      const current = new AbortController();
      request = current;
      refresh.disabled = true;
      const deadline = setTimeout(() => current.abort(), 10000);
      let state = 'unknown', access = '';
      try {
        const response = await fetch(endpoint, {
          method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
          signal: current.signal,
          body: new URLSearchParams({ action: 'divi_powers_assistant_status', nonce: context.nonce }),
        });
        if (!response.ok) throw new Error();
        const payload = await response.json();
        if (payload.success && Object.prototype.hasOwnProperty.call(labels, payload.data?.state)) {
          state = payload.data.state;
          if (payload.data.access === 'readwrite') access = __(' · Editing enabled', '5d-powers-for-divi');
          if (payload.data.access === 'readonly') access = __(' · Read only', '5d-powers-for-divi');
        }
      } catch { state = 'unknown'; }
      finally {
        clearTimeout(deadline);
        if (request === current) {
          request = null;
          refresh.disabled = false;
          output.dataset.state = state;
          const message = labels[state] + access;
          if (output.textContent !== message) output.textContent = message;
          if (visible()) timer = setTimeout(update, 30000);
        }
      }
    };
    const sync = () => {
      if (visible()) { update(); return; }
      clearTimeout(timer);
      request?.abort();
      request = null;
      refresh.disabled = false;
      if (!guide.isConnected) {
        observer.disconnect();
        document.removeEventListener('visibilitychange', sync);
      }
    };
    const observer = new MutationObserver(sync);
    observer.observe(guide.parentNode, { childList: true });
    if (panel) observer.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', sync);
    refresh.addEventListener('click', update);
    sync();
  };

  // Keep edits in this drawer only, including when switching workspaces.
  const drafts = new WeakMap();
  const tokens = (field) => {
    const originals = new Set(field.defaultValue.match(/\b[a-z]+(?:_[a-z]+)+\b/g) || []);
    originals.delete('divi_powers_get_site_status');
    return Array.from(field.value.matchAll(/\b[a-z]+(?:_[a-z]+)+\b/g))
      .filter(match => originals.has(match[0]) && !/\S*:\/\/\S*$/.test(field.value.slice(0, match.index)));
  };
  const selectToken = (field, match) => {
    field.focus();
    field.setSelectionRange(match.index, match.index + match[0].length);
  };

  const mount = (container, context = {}) => {
    if (!container) return;
    addStyles();
    const saved = drafts.get(container) || new Map();
    drafts.set(container, saved);
    const endpoint = safeUrl(context.mcpEndpoint);
    const settings = safeUrl(context.aiConnectionUrl);
    const chatgpt = safeUrl(context.chatgptUrl) || 'https://chatgpt.com/';
    const guide = document.createElement('section');
    guide.className = 'dp-chatgpt-guide';
    guide.setAttribute('aria-label', __('AI connection and prompts', '5d-powers-for-divi'));
    guide.innerHTML = `
      <div class="dp-assistant-card">
        <div class="dp-assistant-line"><strong data-dp-state role="status">${escapeHtml(__('Checking connection…', '5d-powers-for-divi'))}</strong><button type="button" data-dp-refresh>${escapeHtml(__('Refresh', '5d-powers-for-divi'))}</button></div>
        <small>${escapeHtml(__('Checks your WordPress authorization every 30 seconds while open. Recent activity means an assistant used your access.', '5d-powers-for-divi'))}</small>
      </div>
      <h3>${escapeHtml(__('Work in your favorite chat', '5d-powers-for-divi'))}</h3>
      <p>${escapeHtml(__('Copy a prompt into any assistant. To inspect or edit saved pages, connect a client that supports remote MCP and OAuth.', '5d-powers-for-divi'))}</p>
      <div class="dp-chatgpt-guide__actions">
        <a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">${escapeHtml(__('Claude ↗', '5d-powers-for-divi'))}</a>
        <a href="${escapeHtml(chatgpt)}" target="_blank" rel="noopener noreferrer">${escapeHtml(__('ChatGPT ↗', '5d-powers-for-divi'))}</a>
        ${settings ? `<a href="${escapeHtml(settings)}" target="_blank" rel="noopener noreferrer">${escapeHtml(__('Settings ↗', '5d-powers-for-divi'))}</a>` : ''}
      </div>
      <details><summary>${escapeHtml(__('Connect Claude or another assistant', '5d-powers-for-divi'))}</summary>
        <div class="dp-chatgpt-guide__step">
          <p>${escapeHtml(__('Enable AI Connection in WordPress. In Claude, open Settings → Connectors and add a custom connector. In another app, add a remote MCP server. Paste this URL and approve access in WordPress.', '5d-powers-for-divi'))}</p>
          ${endpoint ? `<label>${escapeHtml(__('MCP server URL', '5d-powers-for-divi'))}<textarea class="dp-endpoint" readonly rows="2" spellcheck="false">${escapeHtml(endpoint)}</textarea></label>
          <button type="button" data-dp-copy-guide>${escapeHtml(__('Copy URL', '5d-powers-for-divi'))}</button><span class="dp-chatgpt-guide__status" role="status"></span>` : ''}
          <p>${escapeHtml(__('No OpenAI API key is needed. Your assistant may have its own plan requirements.', '5d-powers-for-divi'))}</p>
        </div>
      </details>
      <h3>${escapeHtml(__('Mockup to Divi', '5d-powers-for-divi'))}</h3>
      <p>${escapeHtml(__('Double-click a placeholder like business_name and type your own words. Use Next placeholder to jump between fields. Copy your edited prompt before reloading.', '5d-powers-for-divi'))}</p>
      ${steps(context).map((step, index) => `
        ${index === 1 ? `<h3>${escapeHtml(__('Site workflow', '5d-powers-for-divi'))}</h3>` : ''}
        ${index === 5 ? `<h3>${escapeHtml(__('More prompt starters', '5d-powers-for-divi'))}</h3>` : ''}
        <details${index === 0 ? ' open' : ''}>
        <summary>${index === 0 || index >= 5 ? '' : index + '. '}${escapeHtml(step.title)}</summary>
        <div class="dp-chatgpt-guide__step"><p>${escapeHtml(step.instruction)}</p>
          <label>${escapeHtml(__('Prompt', '5d-powers-for-divi'))}<textarea data-dp-starter="${index}" rows="9" aria-label="${escapeHtml(sprintf(
            /* translators: %s: guide step title. */
            __('%s prompt', '5d-powers-for-divi'),
            step.title
          ))}" spellcheck="false">${escapeHtml(step.prompt)}</textarea></label>
          <button type="button" data-dp-next hidden>${escapeHtml(__('Next placeholder', '5d-powers-for-divi'))}</button>
          <button type="button" data-dp-copy-guide>${escapeHtml(__('Copy prompt', '5d-powers-for-divi'))}</button><span class="dp-chatgpt-guide__status" role="status" aria-live="polite"></span>
        </div></details>`).join('')}
    `;
    guide.querySelectorAll('[data-dp-starter]').forEach((field) => {
      const key = field.defaultValue;
      if (saved.has(key)) field.value = saved.get(key);
      const step = field.closest('.dp-chatgpt-guide__step');
      const next = step.querySelector('[data-dp-next]');
      const status = step.querySelector('[role="status"]');
      let cursor = 0;
      const update = () => { next.hidden = !tokens(field).length; };
      update();
      field.addEventListener('input', () => {
        saved.set(key, field.value);
        cursor = field.selectionEnd;
        status.textContent = '';
        update();
      });
      field.addEventListener('dblclick', () => {
        const match = tokens(field).find(item => item.index <= field.selectionStart && field.selectionStart < item.index + item[0].length);
        if (match) {
          selectToken(field, match);
          cursor = field.selectionEnd;
        }
      });
      next.addEventListener('click', () => {
        const list = tokens(field);
        const match = list.find(item => item.index >= cursor) || list[0];
        if (match) {
          selectToken(field, match);
          cursor = field.selectionEnd;
        }
      });
    });
    guide.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-dp-copy-guide]');
      if (!button) return;
      event.preventDefault();
      const step = button.closest('.dp-chatgpt-guide__step');
      const prompt = step.querySelector('textarea');
      const status = step.querySelector('[role="status"]');
      try {
        if (!navigator.clipboard?.writeText) throw new Error(__('Clipboard unavailable', '5d-powers-for-divi'));
        await navigator.clipboard.writeText(prompt.value);
        status.textContent = __('Copied to clipboard.', '5d-powers-for-divi');
      } catch (error) {
        prompt.focus();
        prompt.select();
        status.textContent = __('Selected. Press Ctrl+C or Command+C to copy.', '5d-powers-for-divi');
      }
    });
    container.replaceChildren(guide);
    watchConnection(guide, context);
  };

  window.DiviPowersChatGPTGuide = { mount };
  const boot = () => document.querySelectorAll('[data-dp-chatgpt-guide-mount]').forEach((container) => mount(container, {
    siteUrl: container.dataset.siteUrl,
    aiSettingsUrl: container.dataset.aiSettingsUrl,
    chatgptUrl: container.dataset.chatgptUrl,
  }));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
