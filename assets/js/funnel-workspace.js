(() => {
  'use strict';

  const __ = window.wp?.i18n?.__ || ((text) => text);

  const body = document.body;

  const closeOverlays = () => {
    document.querySelectorAll('.dp-fw__drawer.is-open, .dp-fw__modal.is-open').forEach((element) => {
      element.classList.remove('is-open');
      element.setAttribute('aria-hidden', 'true');
    });
    body.classList.remove('dp-fw-overlay-open');
  };

  document.addEventListener('click', (event) => {
    const drawerButton = event.target.closest('[data-dp-open-drawer]');
    const modalButton = event.target.closest('[data-dp-open-modal]');
    const closer = event.target.closest('[data-dp-close]');
    const copyButton = event.target.closest('[data-dp-copy]');

    if (drawerButton) {
      const drawer = document.querySelector(`[data-dp-drawer="${drawerButton.dataset.dpOpenDrawer}"]`);
      if (drawer) {
        closeOverlays();
        drawer.classList.add('is-open');
        drawer.setAttribute('aria-hidden', 'false');
        body.classList.add('dp-fw-overlay-open');
        drawer.querySelector('input, select, button, a')?.focus();
      }
    }

    if (modalButton) {
      const modal = document.querySelector(`[data-dp-modal="${modalButton.dataset.dpOpenModal}"]`);
      if (modal) {
        closeOverlays();
        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        body.classList.add('dp-fw-overlay-open');
        modal.querySelector('input, select, button')?.focus();
      }
    }

    if (closer) {
      closeOverlays();
    }

    if (copyButton) {
      event.preventDefault();
      const input = copyButton.closest('.dp-fw__copy')?.querySelector('input');
      if (input) {
        const complete = () => {
          const original = copyButton.textContent;
          copyButton.textContent = __('Copied', '5d-powers-for-divi');
          window.setTimeout(() => { copyButton.textContent = original; }, 1200);
        };
        const fallback = () => {
          input.select();
          document.execCommand('copy');
          complete();
        };
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(input.value).then(complete).catch(fallback);
        } else {
          fallback();
        }
      }
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeOverlays();
    }
  });

  document.querySelectorAll('input[name="creation_method"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      document.querySelectorAll('[data-dp-method]').forEach((panel) => {
        panel.hidden = panel.dataset.dpMethod !== radio.value;
      });
    });
  });

  const sortable = document.querySelector('[data-dp-sortable]');
  if (sortable) {
    let dragged = null;

    sortable.addEventListener('dragstart', (event) => {
      dragged = event.target.closest('.dp-fw__step');
      if (!dragged) return;
      dragged.classList.add('is-dragging');
      event.dataTransfer.effectAllowed = 'move';
    });

    sortable.addEventListener('dragover', (event) => {
      event.preventDefault();
      const target = event.target.closest('.dp-fw__step');
      if (!dragged || !target || target === dragged) return;
      const rect = target.getBoundingClientRect();
      const after = event.clientY > rect.top + rect.height / 2;
      if (after) {
        let next = target.nextElementSibling;
        while (next && next.classList.contains('dp-fw__connector')) {
          next = next.nextElementSibling;
        }
        sortable.insertBefore(dragged, next);
      } else {
        sortable.insertBefore(dragged, target);
      }
    });

    sortable.addEventListener('dragend', () => {
      if (!dragged) return;
      dragged.classList.remove('is-dragging');
      dragged = null;

      const form = document.createElement('form');
      form.method = 'post';
      form.action = sortable.dataset.reorderUrl;
      const values = {
        action: sortable.dataset.reorderAction,
        funnel_id: sortable.dataset.funnelId,
        nonce: sortable.dataset.nonce,
        step_order: Array.from(sortable.querySelectorAll('.dp-fw__step')).map((step) => step.dataset.stepId).join(','),
      };
      Object.entries(values).forEach(([name, value]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = value;
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
    });
  }
})();
