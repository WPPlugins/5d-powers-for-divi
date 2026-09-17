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
    const page = context.pageUrl
      ? sprintf(
        /* translators: 1: page title, 2: page URL. */
        __('%1$s (%2$s)', '5d-powers-for-divi'),
        context.pageTitle || __('Current page', '5d-powers-for-divi'),
        safeUrl(context.pageUrl)
      )
      : __('[target page URL, or NEW DRAFT PAGE]', '5d-powers-for-divi');
    const target = sprintf(
      /* translators: 1: website URL, 2: target page description. */
      __('Website: %1$s\nTarget: %2$s', '5d-powers-for-divi'),
      site,
      page
    );
    return [
      {
        title: __('Set the brief', '5d-powers-for-divi'),
		instruction: __('Open ChatGPT or another AI assistant and use this prompt first. Replace the bracketed details and keep the later planning steps in the same conversation. The Free plugin does not connect that conversation back to WordPress.', '5d-powers-for-divi'),
        prompt: sprintf(
          /* translators: %s: formatted website and target page details. */
          __(`Help me plan an editable native Divi 5 page.\n%s\n\nGoal: [what this page should achieve]\nAudience: [who it is for]\nPrimary call to action: [the action visitors should take]\nBrand direction: [colors, fonts, tone, and reference sites]\n\nThis conversation is not connected to WordPress. Do not claim that you inspected or changed the site. Ask me for screenshots, pasted copy, brand references, or saved-layout details when they are needed. We will approve the mockup, prepare separate assets, create a precise Divi build plan, implement it in WordPress, and check the rendered result. Keep page-body content separate from global templates unless I explicitly ask to change them.`, '5d-powers-for-divi'),
          target
        )
      },
      {
        title: __('Create the page mockup', '5d-powers-for-divi'),
        instruction: __('Attach your logo, brand references, and any required photos. If you already have an approved mockup, attach it and skip to the next step. Review the complete design before generating assets.', '5d-powers-for-divi'),
        prompt: __(`Using the brief and attached references, generate one complete, full-page website mockup image for the target page. Include every section from top to bottom at readable resolution. Use a clear conversion path, varied section layouts, deliberate typography, and a cohesive visual style. Preserve the exact supplied logo and important visual details.\n\nPlan a design that can be built with native Divi 5 modules. Keep headings, body copy, buttons, and forms editable in the eventual build. Distinguish page-body content from the site's global header and footer. Explain the intended tablet and phone layout briefly. Do not change WordPress. Show me the mockup for approval before continuing.`, '5d-powers-for-divi')
      },
      {
        title: __('Generate individual images and icons', '5d-powers-for-divi'),
        instruction: __('Approve the mockup first. Request each asset as its own file. Download the results and keep them with the approved mockup; reattach any files ChatGPT can no longer access.', '5d-powers-for-divi'),
        prompt: __(`Use the approved mockup as the visual reference. Inventory the images, backgrounds, illustrations, and icons required to reproduce it. Reuse supplied photos and brand assets where possible, preserving their details. Separate native Divi elements from artwork that needs a file.\n\nGenerate each required artwork asset as an individual downloadable file with a descriptive filename, suitable dimensions, and a consistent style. Deliver one asset per file; do not combine assets into a collage or contact sheet. Use transparent backgrounds for isolated icons or subjects when needed. Use consistent icon shapes and stroke weights. Do not bake page headings, buttons, forms, or entire sections into images. Do not invent logos or claim that a raster image is an SVG.\n\nProvide a manifest mapping each filename to its page section, intended size, crop, and alt text. Verify that each asset is actually available before moving on. Do not change WordPress yet.`, '5d-powers-for-divi')
      },
      {
        title: __('Create the editable Divi build plan', '5d-powers-for-divi'),
        instruction: __('Supply the approved mockup and final assets. Ask for an implementation sheet, then build it manually in Divi or adapt its section brief for the optional on-site Builder AI. Upload final assets to WordPress Media Library yourself.', '5d-powers-for-divi'),
        prompt: sprintf(
          /* translators: %s: formatted website and target page details. */
          __(`Create a precise native Divi 5 implementation sheet for the approved mockup.\n%s\n\nThis conversation cannot read or edit WordPress. Base the plan only on the mockup, assets, screenshots, copy, and site details I supply. Do not invent media URLs or claim that a layout was saved.\n\nFor every section, specify its purpose, native Section/Row/Column/Group/module structure, editable copy, asset filename and alt text, widths, spacing, colors, typography, alignment, image crop, and desktop/tablet/phone behavior. Keep text, buttons, forms, and navigation editable. Do not flatten the page into a screenshot, substitute a generic template, or recommend Code modules or custom scripts when native settings can reproduce the design. Separate page content from the global header and footer.\n\nFinish with an ordered build checklist and a short section-by-section brief that I can paste into 5D Powers for Divi Builder AI if I choose to use my own OpenAI API key. Clearly list every item that still requires a human decision or WordPress verification.`, '5d-powers-for-divi'),
          target
        )
      },
      {
        title: __('Compare, test, and refine', '5d-powers-for-divi'),
        instruction: __('Build on a draft or staging page, then attach desktop, tablet, and phone screenshots for visual comparison. Test links, forms, keyboard behavior, and real responsive behavior directly in a browser.', '5d-powers-for-divi'),
        prompt: __(`Compare the attached rendered-page screenshots with the approved mockup at desktop (1440px), tablet (768px), and phone (390px). Assess composition, section proportions, typography, spacing, colors, asset presence and crops, text wrapping, stacking, clipping, and horizontal overflow. This conversation cannot inspect WordPress or test live interactions, so do not claim that links, forms, keyboard behavior, hover states, native editability, or saved settings passed unless I provide direct evidence.\n\nReport concrete visual differences and prioritize the smallest targeted corrections. Preserve sections that already match. Distinguish design defects from screenshot-capture problems. Keep separate lists for visual checks passed, issues found, and browser or WordPress checks I still need to perform manually.`, '5d-powers-for-divi')
      },
      {
        title: __('Implement and verify the saved result', '5d-powers-for-divi'),
        instruction: __('Make the reviewed corrections in Divi, or review and approve a specific staged proposal from the on-site Builder AI. Publish only when your own browser and WordPress checks pass.', '5d-powers-for-divi'),
        prompt: __(`Create a concise final verification checklist for this Divi page. Include desktop, tablet, and phone layout; expected images and alt text; copy and links; keyboard focus; visible form behavior; native editability; saved draft status; and an available WordPress revision or rollback point. Mark every item as “needs my verification” unless I have supplied evidence that it passed. Do not claim that you read the saved page, applied a change, or published WordPress.`, '5d-powers-for-divi')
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
    const settings = safeUrl(context.aiSettingsUrl);
    const chatgpt = safeUrl(context.chatgptUrl) || 'https://chatgpt.com/';
    const guide = document.createElement('section');
    guide.className = 'dp-chatgpt-guide';
    guide.setAttribute('aria-label', __('Build with ChatGPT guide', '5d-powers-for-divi'));
    guide.innerHTML = `
      <h3>${escapeHtml(__('From mockup to an editable Divi page', '5d-powers-for-divi'))}</h3>
      <p>${escapeHtml(__('Use ChatGPT as a planning and visual-review assistant, then implement the approved result manually in Divi or with the optional on-site Builder AI. Copy one prompt at a time into the same conversation.', '5d-powers-for-divi'))}</p>
	  <p class="dp-chatgpt-guide__note">${escapeHtml(__('The Free plugin does not connect ChatGPT back to this WordPress site. Opening ChatGPT transfers no page, file, credential, or prompt. Builder AI is a separate workflow that starts only when an administrator uses their own optional OpenAI API key.', '5d-powers-for-divi'))}</p>
      <div class="dp-chatgpt-guide__actions"><a href="${escapeHtml(chatgpt)}" target="_blank" rel="noopener noreferrer">${escapeHtml(__('Open ChatGPT ↗', '5d-powers-for-divi'))}</a>${settings ? `<a href="${escapeHtml(settings)}" target="_blank" rel="noopener noreferrer">${escapeHtml(__('Builder AI settings ↗', '5d-powers-for-divi'))}</a>` : ''}</div>
      <p>${escapeHtml(__('Start with the brief below and supply only the references you choose. Verify every implementation step directly in WordPress before publishing.', '5d-powers-for-divi'))}</p>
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
