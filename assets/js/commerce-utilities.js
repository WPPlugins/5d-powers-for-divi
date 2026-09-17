(() => {
  'use strict';
  const __ = window.wp?.i18n?.__ || ((text) => text);
  const root = document.querySelector('[data-dp-commerce-generator]');
  if (!root) return;

  const profile = root.querySelector('[data-dp-commerce-profile]');
  const product = root.querySelector('[data-dp-commerce-product]');
  const quantity = root.querySelector('[data-dp-commerce-quantity]');
  const coupon = root.querySelector('[data-dp-commerce-coupon]');
  const source = root.querySelector('[data-dp-commerce-source]');
  const campaign = root.querySelector('[data-dp-commerce-campaign]');
  const output = root.querySelector('[data-dp-commerce-url]');
  const copy = root.querySelector('[data-dp-commerce-copy]');
  const open = root.querySelector('[data-dp-commerce-open]');
  const note = root.querySelector('[data-dp-commerce-note]');

  const update = () => {
    const productId = Number(product?.value || 0);
    if (!productId) {
      output.value = '';
      copy.disabled = true;
      open.href = '#';
      open.setAttribute('aria-disabled', 'true');
      note.textContent = __('Select a product to generate the link.', '5d-powers-for-divi');
      note.classList.remove('is-ready');
      return;
    }

    const option = profile?.selectedOptions?.[0];
    const routeUrl = option?.dataset?.url || '';
    const url = new URL(routeUrl || root.dataset.homeUrl || window.location.origin);
    if (routeUrl) {
      url.searchParams.set('dp_buy_now', String(productId));
    } else {
      url.searchParams.set('add-to-cart', String(productId));
      url.searchParams.set('dp_buy_now', '1');
    }
    url.searchParams.set('quantity', String(Math.max(1, Math.min(99, Number(quantity?.value || 1)))));
    const values = [
      ['dp_coupon', coupon?.value],
      ['utm_source', source?.value],
      ['utm_campaign', campaign?.value],
    ];
    values.forEach(([key, value]) => {
      const clean = String(value || '').trim();
      if (clean) url.searchParams.set(key, clean); else url.searchParams.delete(key);
    });

    output.value = url.toString();
    copy.disabled = false;
    open.href = url.toString();
    open.removeAttribute('aria-disabled');
    note.textContent = routeUrl
      ? __('This link starts the selected Woo Journey and preloads the chosen offer.', '5d-powers-for-divi')
      : __('This link adds the product and continues to the native WooCommerce checkout.', '5d-powers-for-divi');
    note.classList.add('is-ready');
  };

  root.querySelectorAll('input,select').forEach((field) => field.addEventListener(field.tagName === 'SELECT' ? 'change' : 'input', update));
  copy?.addEventListener('click', async () => {
    if (!output.value) return;
    try {
      await navigator.clipboard.writeText(output.value);
      const old = copy.textContent;
      copy.textContent = __('Copied', '5d-powers-for-divi');
      window.setTimeout(() => { copy.textContent = old; }, 1200);
    } catch (error) {
      output.focus();
      output.select();
      document.execCommand('copy');
    }
  });
  open?.addEventListener('click', (event) => {
    if (!output.value) event.preventDefault();
  });
  update();
})();

