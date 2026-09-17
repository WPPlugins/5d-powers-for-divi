(() => {
  'use strict';

  const fallbackSprintf = (format, ...values) => {
    let nextValue = 0;
    return String(format).replace(/%(?:(\d+)\$)?s/g, (token, position) => {
      const index = position ? Number(position) - 1 : nextValue++;
      return undefined === values[index] ? token : String(values[index]);
    });
  };
  const i18n = window.wp?.i18n || {};
  const __ = typeof i18n.__ === 'function' ? i18n.__ : (text) => text;
  const sprintf = typeof i18n.sprintf === 'function' ? i18n.sprintf : fallbackSprintf;

  const config = window.DiviPowersSupport || {};
  const reportField = document.querySelector('[data-dp-support-report]');
  const statusField = document.querySelector('[data-dp-support-status]');
  let widgetLoading = false;
  let widgetLoaded = false;

  const setStatus = (message) => {
    if (statusField) statusField.textContent = message || '';
  };

  const getReport = () => {
    if (!reportField) return '';
    let report = reportField.value || '';
    const userAgent = window.navigator && window.navigator.userAgent
      ? window.navigator.userAgent
      : __('Unknown', '5d-powers-for-divi');
    report = report.replace(
      'User agent: [added locally by the Help & Support screen]',
      sprintf(
        /* translators: %s: browser user-agent string. */
        __('User agent: %s', '5d-powers-for-divi'),
        userAgent
      )
    );
    return report;
  };

  const copyText = async (value) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return;
    }

    const fallback = document.createElement('textarea');
    fallback.value = value;
    fallback.setAttribute('readonly', 'readonly');
    fallback.style.position = 'fixed';
    fallback.style.opacity = '0';
    document.body.appendChild(fallback);
    fallback.select();
    const copied = document.execCommand('copy');
    fallback.remove();
    if (!copied) throw new Error('copy-failed');
  };

  const flashButton = (button, label) => {
    if (!button) return;
    const original = button.textContent;
    button.textContent = label;
    window.setTimeout(() => {
      button.textContent = original;
    }, 1600);
  };

  const applyTawkContext = () => {
    const api = window.Tawk_API;
    if (!api) return;

    if (typeof api.setAttributes === 'function' && config.attributes) {
      api.setAttributes(config.attributes, () => {});
    }

    if (typeof api.addTags === 'function' && Array.isArray(config.tags)) {
      api.addTags(config.tags.slice(0, 10), () => {});
    }

    if (typeof api.addEvent === 'function') {
      api.addEvent('support-opened', {
        edition: (config.attributes && config.attributes.edition) || 'unknown',
        screen: 'help-support'
      }, () => {});
    }
  };

  const showWidget = () => {
    const api = window.Tawk_API;
    if (!api) return;
    applyTawkContext();
    if (typeof api.showWidget === 'function') api.showWidget();
    if (typeof api.maximize === 'function') api.maximize();
  };

  const openDirectChat = () => {
    if (!config.directChatUrl) {
      setStatus(
        (config.strings && config.strings.chatMissing)
          || __('Support chat is not configured.', '5d-powers-for-divi')
      );
      return false;
    }
    window.open(config.directChatUrl, '_blank', 'noopener,noreferrer');
    return true;
  };

  const openChat = (button) => {
    if (!config.widgetEnabled || !config.propertyId) {
      openDirectChat();
      return;
    }

    setStatus((config.strings && config.strings.opening) || __('Opening support chat…', '5d-powers-for-divi'));
    if (button) button.setAttribute('aria-busy', 'true');

    window.Tawk_API = window.Tawk_API || {};
    const api = window.Tawk_API;

    if (widgetLoaded || typeof api.start === 'function') {
      widgetLoaded = true;
      if (typeof api.start === 'function') {
        api.start({ showWidget: true });
      }
      window.setTimeout(showWidget, 250);
      window.setTimeout(showWidget, 900);
      if (button) button.removeAttribute('aria-busy');
      setStatus('');
      return;
    }

    if (widgetLoading) return;
    widgetLoading = true;

    api.autoStart = false;
    api.customStyle = { zIndex: 999999 };
    api.onLoad = () => {
      widgetLoaded = true;
      widgetLoading = false;
      showWidget();
      if (button) button.removeAttribute('aria-busy');
      setStatus('');
    };

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://embed.tawk.to/${encodeURIComponent(config.propertyId)}/${encodeURIComponent(config.widgetId || 'default')}`;
    script.charset = 'UTF-8';
    script.setAttribute('crossorigin', '*');
    script.onload = () => {
      if (window.Tawk_API && typeof window.Tawk_API.start === 'function') {
        window.Tawk_API.start({ showWidget: true });
      }
      window.setTimeout(showWidget, 500);
    };
    script.onerror = () => {
      widgetLoading = false;
      if (button) button.removeAttribute('aria-busy');
      const message = (config.strings && config.strings.chatFailed)
        || __('Embedded chat could not load.', '5d-powers-for-divi');
      setStatus(message);
      openDirectChat();
    };

    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript && firstScript.parentNode) {
      firstScript.parentNode.insertBefore(script, firstScript);
    } else {
      document.head.appendChild(script);
    }
  };

  document.addEventListener('click', async (event) => {
    const copyButton = event.target.closest('[data-dp-copy-report]');
    if (copyButton) {
      try {
        await copyText(getReport());
        flashButton(copyButton, (config.strings && config.strings.copied) || __('Copied', '5d-powers-for-divi'));
        setStatus('');
      } catch (error) {
        if (reportField) {
          reportField.focus();
          reportField.select();
        }
        setStatus(
          (config.strings && config.strings.copyFailed)
            || __('Select and copy the report manually.', '5d-powers-for-divi')
        );
      }
      return;
    }

    const downloadButton = event.target.closest('[data-dp-download-report]');
    if (downloadButton) {
      const blob = new Blob([getReport()], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = config.filename || 'divi-powers-support-report.txt';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return;
    }

    const openButton = event.target.closest('[data-dp-open-chat]');
    if (openButton) {
      openChat(openButton);
      return;
    }

    const copyOpenButton = event.target.closest('[data-dp-copy-open-chat]');
    if (copyOpenButton && !copyOpenButton.disabled) {
      try {
        await copyText(getReport());
        setStatus(
          (config.strings && config.strings.reportReady)
            || __('The report is copied. Paste it into the chat when requested.', '5d-powers-for-divi')
        );
      } catch (error) {
        setStatus(
          (config.strings && config.strings.copyFailed)
            || __('Select and copy the report manually.', '5d-powers-for-divi')
        );
      }
      openChat(copyOpenButton);
    }
  });
})();
