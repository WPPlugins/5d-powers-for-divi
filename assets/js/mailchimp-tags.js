(() => {
  'use strict';

  const __ = window.wp?.i18n?.__ || ((text) => text);

  const selector = '[data-divi-powers-mailchimp-tags]';
  let activeWrapper = null;

  const normalizeChoiceMessage = (value) => String(value || '')
    .trim()
    .replace(/[.!?。！？]+$/u, '')
    .trim()
    .toLocaleLowerCase();
  const emptyChoiceMessage = normalizeChoiceMessage(__('No options added', '5d-powers-for-divi'));

  const parseTags = (value) => {
    try {
      const parsed = JSON.parse(value || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  };

  const configFor = (wrapper) => {
    if (!wrapper) return null;
    const tags = parseTags(wrapper.dataset.diviPowersMailchimpTags);
    const account = String(wrapper.dataset.diviPowersMailchimpAccount || '').trim();
    const list = String(wrapper.dataset.diviPowersMailchimpList || '').trim();
    const signature = String(wrapper.dataset.diviPowersMailchimpSignature || '').trim();
    if (!tags.length || !account || !list || !signature) return null;
    return { tags, account, list, signature };
  };

  const removeEmptyChoiceFields = (wrapper) => {
    wrapper?.querySelectorAll?.('.et_pb_signup_custom_field, .et_pb_contact_field').forEach((field) => {
      const nodes = [field, ...field.querySelectorAll('p, span, div')];
      const hasEmptyMessage = nodes.some((node) => (
        normalizeChoiceMessage(node.textContent) === emptyChoiceMessage
      ));
      const hasChoices = field.querySelector('input[type="checkbox"], input[type="radio"], select option');
      const hasInteractiveField = field.querySelector('input:not([type="hidden"]), textarea, select, button');
      const hasEmbeddedContent = field.querySelector('a[href], img, video, iframe, canvas, svg');
      if (!hasChoices && !hasInteractiveField && (hasEmptyMessage || !hasEmbeddedContent)) field.remove();
    });
  };

  const removeAllEmptyChoiceFields = () => {
    document.querySelectorAll(selector).forEach(removeEmptyChoiceFields);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', removeAllEmptyChoiceFields, { once: true });
  } else {
    removeAllEmptyChoiceFields();
  }

  const prepareForm = (wrapper) => {
    const config = configFor(wrapper);
    const form = wrapper?.querySelector('form');
    if (!config || !form) return;

    removeEmptyChoiceFields(wrapper);
    activeWrapper = wrapper;
    const fields = {
      divi_powers_mailchimp_tags: JSON.stringify(config.tags),
      divi_powers_mailchimp_account: config.account,
      divi_powers_mailchimp_list: config.list,
      divi_powers_mailchimp_signature: config.signature,
    };

    Object.entries(fields).forEach(([name, value]) => {
      let input = form.querySelector(`input[name="${name}"]`);
      if (!input) {
        input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        form.appendChild(input);
      }
      input.value = value;
    });
  };

  document.addEventListener('submit', (event) => {
    const wrapper = event.target?.closest?.(selector);
    if (wrapper) prepareForm(wrapper);
  }, true);

  document.addEventListener('click', (event) => {
    const wrapper = event.target?.closest?.(selector);
    if (wrapper) prepareForm(wrapper);
  }, true);

  const findWrapperForData = (params) => {
    if (activeWrapper && document.documentElement.contains(activeWrapper)) {
      return activeWrapper;
    }

    const email = String(params.get('et_email') || '').trim().toLowerCase();
    if (!email) return document.querySelector(selector);

    return Array.from(document.querySelectorAll(selector)).find((wrapper) => {
      const input = wrapper.querySelector('input[type="email"], input[name*="email" i]');
      return String(input?.value || '').trim().toLowerCase() === email;
    }) || null;
  };

  const serializeAjaxData = (data) => {
    if (typeof data === 'string') return data;
    if (!data || typeof data !== 'object' || data instanceof FormData) return null;

    // jQuery's AJAX prefilters run after its normal processData serialization.
    // If another script leaves an object here, convert it with jQuery.param so
    // jQuery still receives the URL-encoded string its later .replace() step expects.
    if (typeof window.jQuery?.param === 'function') {
      return window.jQuery.param(data);
    }

    const params = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, String(value));
    });
    return params.toString();
  };

  const appendConfig = (data) => {
    const serialized = serializeAjaxData(data);
    if (serialized === null) return data;

    const params = new URLSearchParams(serialized);
    if (params.get('action') !== 'et_pb_submit_subscribe_form') return data;

    const wrapper = findWrapperForData(params);
    const config = configFor(wrapper);
    if (!config) return data;

    params.set('divi_powers_mailchimp_tags', JSON.stringify(config.tags));
    params.set('divi_powers_mailchimp_account', config.account);
    params.set('divi_powers_mailchimp_list', config.list);
    params.set('divi_powers_mailchimp_signature', config.signature);

    // Always hand jQuery a string here. Returning an object from an ajaxPrefilter
    // happens too late for processData and triggers jQuery 3.7's data.replace error.
    return params.toString();
  };

  if (window.jQuery?.ajaxPrefilter) {
    window.jQuery.ajaxPrefilter((options, originalOptions) => {
      // Prefer options.data: by prefilter time this is jQuery's processed payload.
      // Fall back to originalOptions only when a caller supplied no processed value.
      const source = options?.data ?? originalOptions?.data;
      const updated = appendConfig(source);
      if (updated !== source) options.data = updated;
    });
  }
})();
