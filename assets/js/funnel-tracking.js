(() => {
  'use strict';

  const cfg = window.DiviPowersFunnelTracking;
  if (!cfg || !cfg.funnelId || !cfg.stepId) {
    return;
  }

  const params = {
    funnel_id: String(cfg.funnelId),
    funnel_name: String(cfg.funnelName || ''),
    funnel_step_id: String(cfg.stepId),
    funnel_step_type: String(cfg.stepType || 'content'),
    funnel_step_label: String(cfg.stepLabel || ''),
    funnel_step_position: Number(cfg.position || 1),
  };

  const emitGoogleEvent = (name, extra = {}) => {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function gtag() {
      window.dataLayer.push(arguments);
    };
    window.gtag('event', name, { ...params, ...extra });
  };

  const eventByType = {
    landing: 'dp_landing_view',
    offer: 'dp_offer_view',
    checkout: 'dp_checkout_view',
    thank_you: 'dp_thank_you_view',
    order_confirmation: 'dp_thank_you_view',
    upsell: 'dp_upsell_view',
    downsell: 'dp_downsell_view',
  };

  const storageKey = `divi-powers-step:${cfg.funnelId}:${cfg.stepId}`;
  let alreadySeen = false;
  try {
    alreadySeen = window.sessionStorage.getItem(storageKey) === '1';
    if (!alreadySeen) {
      window.sessionStorage.setItem(storageKey, '1');
    }
  } catch (error) {
    alreadySeen = false;
  }

  emitGoogleEvent('dp_funnel_step_view');
  if (cfg.isEntry) {
    emitGoogleEvent('dp_funnel_view');
  }
  if (eventByType[cfg.stepType]) {
    emitGoogleEvent(eventByType[cfg.stepType]);
  }
  if (cfg.isGoal) {
    emitGoogleEvent('dp_funnel_complete');
  }
  if (cfg.testEvent) {
    emitGoogleEvent('dp_funnel_test', { debug_mode: true });
  }

  if (alreadySeen || !cfg.endpoint) {
    return;
  }

  const payload = JSON.stringify({
    page_id: Number(cfg.pageId),
    funnel_id: Number(cfg.funnelId),
    step_id: String(cfg.stepId),
    token: String(cfg.token || ''),
  });

  fetch(cfg.endpoint, {
    method: 'POST',
    credentials: 'same-origin',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  }).catch(() => {});
})();
