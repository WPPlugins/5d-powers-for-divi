// Load in the Visual Builder only. An open picker subscribes for its lifetime.
(function () {
  'use strict';
  window.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key?.toLowerCase() === 'z' && !event.shiftKey) {
      window.dispatchEvent(new CustomEvent('divi-powers:accent-undo', { detail: { keyEvent: event } }));
      return;
    }
    // Give an open picker first refusal before Divi handles Escape.
    if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing
        && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      window.dispatchEvent(new CustomEvent('divi-powers:accent-escape', { detail: { keyEvent: event } }));
      return;
    }
    if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey
        || !(event.ctrlKey || event.metaKey) || event.key?.toLowerCase() !== 's') return;
    const request = new CustomEvent('divi-powers:before-accent-save', {
      cancelable: true, detail: { keyEvent: event },
    });
    if (!window.dispatchEvent(request)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}());
