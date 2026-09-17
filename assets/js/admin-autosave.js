(() => {
  'use strict';

  const __ = window.wp?.i18n?.__ || ((text) => text);

  const config = window.DiviPowersAdminAutosave || {};
  const endpoint = config.ajaxUrl || window.ajaxurl || '';
  const timers = new WeakMap();

  if (!endpoint) {
    return;
  }

  const getDefinition = (form) => {
    const type = form.getAttribute('data-divi-powers-autosave-form');

    if (type === 'powers') {
      return { action: 'divi_powers_save_settings', nonce: config.powersNonce || '' };
    }

    return null;
  };

  const statusFor = (form) => form.querySelector('.divi-powers-autosave-status');

  const setStatus = (form, message, state) => {
    const status = statusFor(form);
    form.classList.toggle('is-divi-powers-saving', state === 'saving');
    form.classList.toggle('has-divi-powers-save-error', state === 'error');

    if (status) {
      status.textContent = message || '';
      status.setAttribute('data-state', state || '');
    }
  };

  const save = (form) => {
    const definition = getDefinition(form);

    if (!definition || !definition.nonce) {
      return Promise.resolve(false);
    }

    const body = new FormData(form);
    body.set('action', definition.action);
    body.set('nonce', definition.nonce);
    setStatus(form, config.savingText || __('Saving…', '5d-powers-for-divi'), 'saving');

    return window.fetch(endpoint, {
      method: 'POST',
      credentials: 'same-origin',
      body,
    })
      .then((response) => response.json())
      .then((result) => {
        if (!result || !result.success) {
          throw new Error(result && result.data && result.data.message
            ? result.data.message
            : (config.errorText || __('Could not save. Please try again.', '5d-powers-for-divi')));
        }

        setStatus(form, config.savedText || __('Saved', '5d-powers-for-divi'), 'saved');
        window.setTimeout(() => {
          const status = statusFor(form);
          if (status && status.getAttribute('data-state') === 'saved') {
            setStatus(form, '', '');
          }
        }, 1800);
        return true;
      })
      .catch((error) => {
        setStatus(
          form,
          (error && error.message) || config.errorText || __('Could not save. Please try again.', '5d-powers-for-divi'),
          'error'
        );
        return false;
      });
  };

  const queueSave = (form, delay = 0) => {
    if (timers.has(form)) {
      window.clearTimeout(timers.get(form));
    }

    const timer = window.setTimeout(() => {
      timers.delete(form);
      save(form);
    }, delay);
    timers.set(form, timer);
  };

  const bind = (form) => {
    if (!getDefinition(form)) {
      return;
    }

    form.addEventListener('change', (event) => {
      if (!event.target || !event.target.matches('input, select, textarea')) {
        return;
      }
      queueSave(form);
    });

    form.addEventListener('input', (event) => {
      if (!event.target || !event.target.matches('textarea, input[type="text"], input[type="number"], input[type="color"]')) {
        return;
      }
      queueSave(form, 650);
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      queueSave(form);
    });
  };

  const init = () => {
    document.querySelectorAll('[data-divi-powers-autosave-form]').forEach(bind);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

