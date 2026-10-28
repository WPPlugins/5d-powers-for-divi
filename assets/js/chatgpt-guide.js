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
    const site = safeUrl(context.siteUrl) || __('[your site URL]', '5d-powers-for-divi');
    const page = context.pageUrl ? safeUrl(context.pageUrl) : __('[new page]', '5d-powers-for-divi');
    return [
      {
        title: __('Connect the site', '5d-powers-for-divi'),
        instruction: __('Enable AI Connection in WordPress, add this site’s MCP endpoint in an assistant that supports remote MCP, and approve WordPress sign-in.', '5d-powers-for-divi'),
        prompt: sprintf(__('Check whether Divi Powers is connected to %s. Use divi_powers_get_site_status and tell me which page tools are available. If the site is not connected, ask me to connect it before claiming to inspect or edit WordPress.', '5d-powers-for-divi'), site)
      },
      {
        title: __('Plan the Divi 5 change', '5d-powers-for-divi'),
        instruction: __('Describe the goal and provide references. The assistant should inspect the saved page when connected and use native editable Divi 5 modules.', '5d-powers-for-divi'),
        prompt: sprintf(__('Help me plan an editable native Divi 5 page or update. Site: %1$s. Target: %2$s. Goal: [goal]. Audience: [audience]. Brand: [brand]. If connected, inspect the saved page and its layout contract. Show me the proposed structure and copy before editing.', '5d-powers-for-divi'), site, page)
      },
      {
        title: __('Save a draft or working copy', '5d-powers-for-divi'),
        instruction: __('For a new page, create a WordPress draft or Pending Review page. For a published page, create a linked working copy while the current URL stays live.', '5d-powers-for-divi'),
        prompt: __('Build the approved native Divi 5 layout. Validate it, then save a new draft or a linked working copy for this published page. Return the WordPress edit and preview links. Do not update the live page unless I ask.', '5d-powers-for-divi')
      },
      {
        title: __('Review and publish', '5d-powers-for-divi'),
        instruction: __('Review the preview on desktop, tablet, and phone. When ready, publish in WordPress or ask the connected assistant to publish the linked working copy. A WordPress revision provides a restore point.', '5d-powers-for-divi'),
        prompt: __('Compare the saved draft with my goal and list anything still needing my browser check. If I ask you to publish a linked working copy, re-read it and its source first, then publish the update to the original page. Give me the live URL and revision ID.', '5d-powers-for-divi')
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
      .dp-chatgpt-guide__actions a:first-child { background:#693ad2; color:#fff; border-color:#693ad2; }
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

  const mount = (container, context = {}) => {
    if (!container) return;
    addStyles();
    const settings = safeUrl(context.aiConnectionUrl);
    const chatgpt = safeUrl(context.chatgptUrl) || 'https://chatgpt.com/';
    const guide = document.createElement('section');
    guide.className = 'dp-chatgpt-guide';
    guide.setAttribute('aria-label', __('Build with ChatGPT guide', '5d-powers-for-divi'));
    guide.innerHTML = `
      <h3>${escapeHtml(__('Connect, draft, review, publish', '5d-powers-for-divi'))}</h3>
      <p>${escapeHtml(__('Use a connected assistant to inspect Divi 5 pages and save native WordPress drafts. Copy one prompt at a time into your conversation.', '5d-powers-for-divi'))}</p>
	  <p class="dp-chatgpt-guide__note">${escapeHtml(__('AI Connection is included in Free and starts disabled. Enable it in WordPress, then approve each client through OAuth. Builder AI is an optional on-site workflow.', '5d-powers-for-divi'))}</p>
      <div class="dp-chatgpt-guide__actions"><a href="${escapeHtml(chatgpt)}" target="_blank" rel="noopener noreferrer">${escapeHtml(__('Open ChatGPT ↗', '5d-powers-for-divi'))}</a>${settings ? `<a href="${escapeHtml(settings)}" target="_blank" rel="noopener noreferrer">${escapeHtml(__('AI Connection settings ↗', '5d-powers-for-divi'))}</a>` : ''}</div>
      <p>${escapeHtml(__('Check the WordPress preview and live result at each step.', '5d-powers-for-divi'))}</p>
      ${steps(context).map((step, index) => `<details${index === 0 ? ' open' : ''}>
        <summary>${index + 1}. ${escapeHtml(step.title)}</summary>
        <div class="dp-chatgpt-guide__step"><p>${escapeHtml(step.instruction)}</p>
          <label>${escapeHtml(__('Prompt', '5d-powers-for-divi'))}<textarea readonly rows="7" aria-label="${escapeHtml(sprintf(
            /* translators: %s: guide step title. */
            __('%s prompt', '5d-powers-for-divi'),
            step.title
          ))}" spellcheck="false">${escapeHtml(step.prompt)}</textarea></label>
          <button type="button" data-dp-copy-guide>${escapeHtml(__('Copy prompt', '5d-powers-for-divi'))}</button><span class="dp-chatgpt-guide__status" role="status" aria-live="polite"></span>
        </div></details>`).join('')}
    `;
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
        status.textContent = __('Copied. Paste this prompt into your ChatGPT conversation.', '5d-powers-for-divi');
      } catch (error) {
        prompt.focus();
        prompt.select();
        status.textContent = __('Prompt selected. Press Ctrl+C or Command+C to copy, then paste into ChatGPT.', '5d-powers-for-divi');
      }
    });
    container.replaceChildren(guide);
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
