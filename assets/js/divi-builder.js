(function () {
  'use strict';

  const hooks = window.vendor?.wp?.hooks;
  const element = window.vendor?.wp?.element;
  const data = window.vendor?.wp?.data;
  const fallbackSprintf = (format, ...values) => {
    let nextValue = 0;
    return String(format).replace(/%(?:(\d+)\$)?[sd]/g, (token, position) => {
      const index = position ? Number(position) - 1 : nextValue++;
      return undefined === values[index] ? token : String(values[index]);
    });
  };
  const i18n = window.wp?.i18n || window.vendor?.wp?.i18n || {
    __: (text) => text,
    _n: (single, plural, count) => (1 === count ? single : plural),
    sprintf: fallbackSprintf,
  };

  if (!hooks || !element) {
    return;
  }

  const { __, _n, sprintf } = i18n;

  window.__diviPowersMotionBuilderPreview = true;

  const namespace = 'divi-powers';
  const specialModuleHooks = ['divi.image', 'divi.section'];
  const cloudLibraryStyles = `
    .dp-cloud-modal{height:100%;overflow:auto;padding:26px;box-sizing:border-box;background:#f7f7fa;color:#242232}.dp-cloud-modal__header{position:sticky;top:-26px;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:24px;margin:-26px -26px 18px;padding:20px 26px;border-bottom:1px solid #e3dfeb;background:rgba(255,255,255,.97);box-shadow:0 6px 20px rgba(26,19,47,.05)}.dp-cloud-modal__header span{color:#6840cf;font-size:9px;font-weight:800;letter-spacing:.14em}.dp-cloud-modal__header h2{margin:3px 0;font-size:23px}.dp-cloud-modal__header p{margin:0;color:#726c7d;font-size:12px}.dp-cloud-modal__header-actions{display:flex;align-items:center;flex-wrap:wrap;justify-content:flex-end;gap:8px}.dp-cloud-modal input{width:210px;height:36px;padding:0 11px;border:1px solid #d8d3e3;border-radius:7px}.dp-cloud-modal button{min-height:34px;padding:0 12px;border:0;border-radius:6px;background:#6d3df5;color:#fff;font-weight:700;cursor:pointer}.dp-cloud-modal button.is-secondary{background:#242035}.dp-cloud-modal button:disabled{cursor:default;opacity:.58}.dp-cloud-modal__notice{margin:0 0 16px;padding:11px 13px;border-radius:8px;background:#eaf8f0;color:#176b44;font-size:12px}.dp-cloud-modal__collections{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0 0 18px}.dp-cloud-modal__collections>strong{margin-right:4px;font-size:12px}.dp-cloud-modal__collections button{min-height:29px;padding:0 10px;border:1px solid #d9d1eb;background:#fff;color:#5d3bb4;font-size:11px}.dp-cloud-modal__grid{columns:4 225px;column-gap:14px}.dp-cloud-modal-card{display:inline-block;width:100%;margin:0 0 14px;overflow:hidden;break-inside:avoid;border:1px solid #e0dce8;border-radius:10px;background:#fff;box-shadow:0 5px 16px rgba(27,20,48,.055)}.dp-cloud-modal-card__image{display:block;min-height:120px;overflow:hidden;background:#efecf4}.dp-cloud-modal-card__image img{display:block;width:100%;height:auto;max-height:360px;object-fit:cover;object-position:top}.dp-cloud-modal-card__body{padding:12px}.dp-cloud-modal-card__meta{display:flex;align-items:center;justify-content:space-between;color:#7652cf;font-size:9px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}.dp-cloud-modal-card__meta b{padding:3px 5px;border-radius:999px;background:#eee9fb;font-size:8px}.dp-cloud-modal-card h3{margin:7px 0 8px;font-size:14px;line-height:1.25}.dp-cloud-modal-card__description{margin:0 0 9px;color:#6e6878;font-size:10px;line-height:1.45}.dp-cloud-modal-card details{margin:0 0 10px;padding:7px 8px;border:1px solid #e5deef;border-radius:6px;background:#faf8fe;color:#625970;font-size:9px;line-height:1.4}.dp-cloud-modal-card summary{cursor:pointer;color:#5d3bb4;font-weight:800}.dp-cloud-modal-card ol{margin:6px 0;padding-left:16px}.dp-cloud-modal-card details a{display:block;margin-top:5px;color:#5d3bb4;font-weight:700}.dp-cloud-modal-card button{width:100%;min-height:31px;font-size:11px}.dp-cloud-modal-card button.is-added{background:#19764d}.dp-cloud-modal-state{padding:70px 30px;color:#716a7c;text-align:center}.dp-cloud-modal-state.is-error{color:#9e3030}@media(max-width:1050px){.dp-cloud-modal__header{align-items:flex-start;flex-direction:column}.dp-cloud-modal__header-actions{justify-content:flex-start}.dp-cloud-modal__grid{columns:3 210px}}@media(max-width:700px){.dp-cloud-modal__grid{columns:2 190px}.dp-cloud-modal input{width:100%}}
    .dp-cloud-modal{max-height:calc(100dvh - 114px);overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable}
  `;

  const libraryRequest = async (action, values = {}) => {
    const config = window.diviPowersDesignLibrary || {};
    if (!config.ajaxUrl || !config.nonce) {
      throw new Error(__('The 5D Powers for Divi cloud connection is unavailable in this builder window.', '5d-powers-for-divi'));
    }
    const body = new URLSearchParams({ action, nonce: config.nonce, ...values });
    const response = await window.fetch(config.ajaxUrl, {
      method: 'POST', credentials: 'same-origin', body,
    });
    const json = await response.json();
    if (!response.ok || !json?.success) {
      throw new Error(json?.data?.message || __('The cloud library request failed.', '5d-powers-for-divi'));
    }
    return json.data || {};
  };

  const makeCloudLibraryTab = (type, label) => function DiviPowersCloudLibrary() {
    const [catalog, setCatalog] = element.useState({ items: [], collections: [] });
    const [query, setQuery] = element.useState('');
    const [state, setState] = element.useState('loading');
    const [busy, setBusy] = element.useState('');
    const [message, setMessage] = element.useState('');

    const load = () => {
      setState('loading');
      libraryRequest('divi_powers_builder_design_catalog')
        .then((data) => { setCatalog(data); setState('ready'); })
        .catch((error) => { setMessage(error.message); setState('error'); });
    };

    element.useEffect(load, []);
    const typeItems = (catalog.items || []).filter((item) => item.type === type);
    const visibleItems = typeItems.filter((item) => !query || item.search.includes(query.toLowerCase()));
    const typeIds = new Set(typeItems.map((item) => item.id));
    const collections = (catalog.collections || []).filter((collection) =>
      collection.assetIds.some((id) => typeIds.has(id))
    );

		const useDesign = async (item, design) => {
      if (!design?.content || !data) {
        throw new Error(__('Divi could not prepare this design for the current canvas.', '5d-powers-for-divi'));
      }
      const replaceLayout = item.type === 'layout';
			if (replaceLayout && (!window.DiviPowersDialog || !await window.DiviPowersDialog.confirm(sprintf(
				/* translators: %s: design title. */
				__('Use “%s”? This replaces the current page layout. You can undo the change in Divi.', '5d-powers-for-divi'),
				item.title
			)))) {
        return false;
      }
      const editPost = data.dispatch('divi/edit-post');
      if (!editPost?.importContent) {
        throw new Error(__('Divi’s page importer is not available in this builder window.', '5d-powers-for-divi'));
      }
      editPost.importContent({
        content: design.content,
        importOptionsValues: {
          removeGlobalScope: 'off',
          replaceLayout: replaceLayout ? 'on' : 'off',
          importBackUp: 'off',
          importToCloud: 'off',
          includeGlobalPresets: 'off',
          importToNewCanvas: 'off',
        },
        presetIdsToReplace: {},
        defaultImportedModulePresetIds: {},
        defaultImportedGroupPresetIds: {},
      });
      data.dispatch('divi/modal-library').close({ name: 'divi/load-layout' });
      return true;
    };

    const install = async (values, key, itemToUse = null) => {
      setBusy(key); setMessage('');
      try {
        const result = await libraryRequest('divi_powers_builder_install_design', values);
        const installedIds = new Set(result.ids || []);
        setCatalog((current) => ({
          ...current,
          items: current.items.map((item) => installedIds.has(item.id)
            ? { ...item, installed: true, outdated: false }
            : item),
        }));
        if (itemToUse && result.design) {
					await useDesign(itemToUse, result.design);
        } else {
          setMessage(sprintf(
            /* translators: 1: number of designs added, 2: number of designs updated. */
            __('%1$d added, %2$d updated in your native Divi Library.', '5d-powers-for-divi'),
            result.installed || 0,
            result.updated || 0
          ));
        }
      } catch (error) {
        setMessage(error.message);
      } finally {
        setBusy('');
      }
    };

    if (state === 'loading') {
      return element.createElement('div', { className: 'dp-cloud-modal-state' }, __('Loading 5D Powers for Divi Cloud…', '5d-powers-for-divi'));
    }
    if (state === 'error') {
      return element.createElement('div', { className: 'dp-cloud-modal-state is-error' },
        element.createElement('p', null, message),
        element.createElement('button', { type: 'button', onClick: load }, __('Try again', '5d-powers-for-divi'))
      );
    }

    return element.createElement('div', { className: 'dp-cloud-modal' },
      element.createElement('style', { dangerouslySetInnerHTML: { __html: cloudLibraryStyles } }),
      element.createElement('header', { className: 'dp-cloud-modal__header' },
        element.createElement('div', null,
          element.createElement('span', null, __('5D POWERS FOR DIVI CLOUD', '5d-powers-for-divi')),
          element.createElement('h2', null, label),
          element.createElement('p', null, sprintf(
            /* translators: %d: number of available designs. */
            _n(
              '%d design — preview first, add only what you want.',
              '%d designs — preview first, add only what you want.',
              typeItems.length,
              '5d-powers-for-divi'
            ),
            typeItems.length
          ))
        ),
        element.createElement('div', { className: 'dp-cloud-modal__header-actions' },
          element.createElement('input', {
            type: 'search', value: query,
            placeholder: sprintf(
              /* translators: %s: design type, such as pages or sections. */
              __('Search %s…', '5d-powers-for-divi'),
              label.toLocaleLowerCase()
            ),
            onChange: (event) => setQuery(event.target.value),
          }),
          element.createElement('button', {
            type: 'button', disabled: Boolean(busy),
            onClick: () => install({ type }, `type:${type}`),
          }, busy === `type:${type}`
            ? __('Adding…', '5d-powers-for-divi')
            : sprintf(
              /* translators: %s: design type, such as Pages or Sections. */
			  __('Add all %s', '5d-powers-for-divi'),
              label
            )),
          element.createElement('button', {
            type: 'button', className: 'is-secondary', disabled: Boolean(busy),
            onClick: () => install({ all: '1' }, 'all'),
		  }, busy === 'all' ? __('Adding…', '5d-powers-for-divi') : __('Add entire library', '5d-powers-for-divi'))
        )
      ),
      message && element.createElement('div', { className: 'dp-cloud-modal__notice' }, message),
      collections.length > 0 && element.createElement('section', { className: 'dp-cloud-modal__collections' },
        element.createElement('strong', null, __('Collections', '5d-powers-for-divi')),
        collections.map((collection) => element.createElement('button', {
          key: collection.id, type: 'button', disabled: Boolean(busy) || !collection.accessible,
          onClick: () => install({ collection: collection.id }, `collection:${collection.id}`),
        }, busy === `collection:${collection.id}`
          ? __('Adding…', '5d-powers-for-divi')
          : sprintf(
            /* translators: %s: collection title. */
            __('Add %s', '5d-powers-for-divi'),
            collection.title
          )))
      ),
      element.createElement('div', { className: 'dp-cloud-modal__grid' },
        visibleItems.map((item) => element.createElement('article', { className: `dp-cloud-modal-card${item.accessible ? '' : ' is-locked'}`, key: item.id },
          element.createElement('a', { className: 'dp-cloud-modal-card__image', href: item.fullPreview || item.preview, target: '_blank', rel: 'noopener' },
            item.preview
              ? element.createElement('img', {
                src: item.preview,
                alt: sprintf(
                  /* translators: %s: design title. */
                  __('Preview of %s', '5d-powers-for-divi'),
                  item.title
                ),
                loading: 'lazy',
              })
              : element.createElement('span', null, item.title)
          ),
          element.createElement('div', { className: 'dp-cloud-modal-card__body' },
            element.createElement('div', { className: 'dp-cloud-modal-card__meta' },
              element.createElement('span', null, item.category),
              element.createElement('b', null, item.edition)
            ),
            element.createElement('h3', null, item.title),
            element.createElement('p', { className: 'dp-cloud-modal-card__description' }, item.description || ''),
            ((item.setup || []).length || (item.setupActions || []).length)
              ? element.createElement('details', null,
                element.createElement('summary', null, __('Setup & testing', '5d-powers-for-divi')),
                (item.setup || []).length
                  ? element.createElement('ol', null, item.setup.map((step, index) => element.createElement('li', { key: index }, step)))
                  : null,
                (item.setupActions || []).map((action) => element.createElement('a', {
                  key: action.url, href: action.url, target: '_blank', rel: 'noopener',
                }, sprintf(
                  /* translators: %s: setup action label. */
                  __('%s →', '5d-powers-for-divi'),
                  action.label
                )))
              )
              : null,
            element.createElement('button', {
              type: 'button', disabled: Boolean(busy) || !item.accessible || !item.installable,
              className: item.installed && !item.outdated ? 'is-added' : '',
              onClick: () => install({ asset: item.id }, item.id, item),
            }, busy === item.id
              ? __('Preparing…', '5d-powers-for-divi')
              : (!item.accessible
                ? __('Requires Pro', '5d-powers-for-divi')
                : item.outdated
                  ? __('Update & Use', '5d-powers-for-divi')
                  : item.installed
                    ? (item.type === 'layout'
                      ? __('Use This Page', '5d-powers-for-divi')
                      : __('Use on Page', '5d-powers-for-divi'))
                    : __('Add & Use', '5d-powers-for-divi')))
          )
        ))
      ),
      visibleItems.length === 0 && element.createElement(
        'div',
        { className: 'dp-cloud-modal-state' },
        __('No designs match that search.', '5d-powers-for-divi')
      )
    );
  };

  /**
   * Surface managed Divi Powers masters through Divi 5's own library UI.
   * The context tabs deliberately use Divi's native insertion pipeline so
   * undo, history, responsive data, presets, and element placement remain
   * owned by Divi instead of a parallel page-writing implementation.
   */
  const registerDesignLibraryTabs = () => {
    const library = window.divi?.modalLibrary;
    const register = library?.addLoadLayoutModalTab;

    if ('function' !== typeof register || window.__diviPowersLibraryTabsRegistered) {
      return false;
    }

    const tabs = [
	  { id: 'divi-powers-pages', label: __('5D Powers for Divi Pages', '5d-powers-for-divi'), component: makeCloudLibraryTab('layout', __('Pages', '5d-powers-for-divi')), priority: 34 },
	  { id: 'divi-powers-sections', label: __('5D Powers for Divi Sections', '5d-powers-for-divi'), component: makeCloudLibraryTab('section', __('Sections', '5d-powers-for-divi')), priority: 35 },
	  { id: 'divi-powers-rows', label: __('5D Powers for Divi Rows', '5d-powers-for-divi'), component: makeCloudLibraryTab('row', __('Rows', '5d-powers-for-divi')), priority: 36 },
	  { id: 'divi-powers-modules', label: __('5D Powers for Divi Modules', '5d-powers-for-divi'), component: makeCloudLibraryTab('module', __('Modules', '5d-powers-for-divi')), priority: 37 },
    ];

    const registered = tabs.map((tab) => register(tab)).some(Boolean);
    if (registered) {
      window.__diviPowersLibraryTabsRegistered = true;
    }

    return registered;
  };

  if (!registerDesignLibraryTabs()) {
    let libraryAttempts = 0;
    const libraryTimer = window.setInterval(() => {
      libraryAttempts += 1;
      if (registerDesignLibraryTabs() || libraryAttempts >= 40) {
        window.clearInterval(libraryTimer);
      }
    }, 250);
  }

  const ensureBuilderStyles = () => {
    const styleText = `
      .divi-powers-dismissible { position: relative; }
      .divi-powers-dismiss-button {
        appearance: none; position: absolute; z-index: 999; top: 12px;
        display: inline-flex; align-items: center; justify-content: center;
        width: 36px; height: 36px; margin: 0; padding: 0; border: 0;
        border-radius: 999px; background: rgba(0,0,0,.72); color: #fff;
        font: 700 25px/1 Arial,sans-serif; cursor: default;
        box-shadow: 0 6px 18px rgba(0,0,0,.2);
      }
      .divi-powers-dismiss-button--top-right { right: 12px; }
      .divi-powers-dismiss-button--top-left { left: 12px; }
      .divi-powers-dismissible--builder-fallback::after {
        content: '×'; position: absolute; z-index: 999; top: 12px; right: 12px;
        display: inline-flex; align-items: center; justify-content: center;
        width: 36px; height: 36px; border-radius: 999px;
        background: rgba(0,0,0,.72); color: #fff;
        font: 700 25px/1 Arial,sans-serif; pointer-events: none;
        box-shadow: 0 6px 18px rgba(0,0,0,.2);
      }
      .divi-powers-dismissible--builder-fallback:has(> .divi-powers-dismiss-button)::after { content: none !important; }
      .divi-powers-dismissible--builder-fallback--top-left::after {
        left: 12px; right: auto;
      }
      .dp-cloud-modal { height: 100%; overflow: auto; padding: 26px; box-sizing: border-box; background: #f7f7fa; color: #242232; }
      .dp-cloud-modal { max-height: calc(100dvh - 114px); overflow-y: auto; overscroll-behavior: contain; scrollbar-gutter: stable; }
      .dp-cloud-modal__header { position: sticky; top: -26px; z-index: 5; display: flex; align-items: center; justify-content: space-between; gap: 24px; margin: -26px -26px 18px; padding: 20px 26px; border-bottom: 1px solid #e3dfeb; background: rgba(255,255,255,.97); box-shadow: 0 6px 20px rgba(26,19,47,.05); }
      .dp-cloud-modal__header span { color: #6840cf; font-size: 9px; font-weight: 800; letter-spacing: .14em; }
      .dp-cloud-modal__header h2 { margin: 3px 0; font-size: 23px; }
      .dp-cloud-modal__header p { margin: 0; color: #726c7d; font-size: 12px; }
      .dp-cloud-modal__header-actions { display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
      .dp-cloud-modal input { width: 210px; height: 36px; padding: 0 11px; border: 1px solid #d8d3e3; border-radius: 7px; }
      .dp-cloud-modal button { min-height: 34px; padding: 0 12px; border: 0; border-radius: 6px; background: #6d3df5; color: #fff; font-weight: 700; cursor: pointer; }
      .dp-cloud-modal button.is-secondary { background: #242035; }
      .dp-cloud-modal button:disabled { cursor: default; opacity: .58; }
      .dp-cloud-modal__notice { margin: 0 0 16px; padding: 11px 13px; border-radius: 8px; background: #eaf8f0; color: #176b44; font-size: 12px; }
      .dp-cloud-modal__collections { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 0 0 18px; }
      .dp-cloud-modal__collections>strong { margin-right: 4px; font-size: 12px; }
      .dp-cloud-modal__collections button { min-height: 29px; padding: 0 10px; border: 1px solid #d9d1eb; background: #fff; color: #5d3bb4; font-size: 11px; }
      .dp-cloud-modal__grid { columns: 4 225px; column-gap: 14px; }
      .dp-cloud-modal-card { display: inline-block; width: 100%; margin: 0 0 14px; overflow: hidden; break-inside: avoid; border: 1px solid #e0dce8; border-radius: 10px; background: #fff; box-shadow: 0 5px 16px rgba(27,20,48,.055); }
      .dp-cloud-modal-card__image { display: block; min-height: 120px; overflow: hidden; background: #efecf4; }
      .dp-cloud-modal-card__image img { display: block; width: 100%; height: auto; max-height: 360px; object-fit: cover; object-position: top; }
      .dp-cloud-modal-card__body { padding: 12px; }
      .dp-cloud-modal-card__meta { display: flex; align-items: center; justify-content: space-between; color: #7652cf; font-size: 9px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
      .dp-cloud-modal-card__meta b { padding: 3px 5px; border-radius: 999px; background: #eee9fb; font-size: 8px; }
      .dp-cloud-modal-card h3 { margin: 7px 0 11px; font-size: 14px; line-height: 1.25; }
      .dp-cloud-modal-card button { width: 100%; min-height: 31px; font-size: 11px; }
      .dp-cloud-modal-card button.is-added { background: #19764d; }
      .dp-cloud-modal-state { padding: 70px 30px; color: #716a7c; text-align: center; }
      .dp-cloud-modal-state.is-error { color: #9e3030; }
      @media (max-width: 1050px) { .dp-cloud-modal__header { align-items: flex-start; flex-direction: column; } .dp-cloud-modal__header-actions { justify-content: flex-start; } .dp-cloud-modal__grid { columns: 3 210px; } }
      @media (max-width: 700px) { .dp-cloud-modal__grid { columns: 2 190px; } .dp-cloud-modal input { width: 100%; } }
    `;
    const documents = [document];
    try {
      if (window.top?.document && window.top.document !== document) {
        documents.push(window.top.document);
      }
    } catch (error) {
      // Divi normally uses same-origin builder windows; keep the app styles if it does not.
    }
    documents.forEach((targetDocument) => {
      if (targetDocument.getElementById('divi-powers-builder-styles')) {
        return;
      }
      const style = targetDocument.createElement('style');
      style.id = 'divi-powers-builder-styles';
      style.textContent = styleText;
      targetDocument.head.appendChild(style);
    });
  };

  ensureBuilderStyles();

  // IMPORTANT: All current Powers remain inside the single proven
  // diviPowersDismissible attribute used by v0.1.2. Registering a second global
  // object attribute caused Divi's style compiler to become unstable.
  const getValue = (attrs) => {
    const value = attrs?.diviPowersDismissible?.innerContent?.desktop?.value;
    return value && 'object' === typeof value ? value : {};
  };

  const isDismissible = (attrs) => 'on' === (getValue(attrs).enabled || 'off');
  const hasPowerId = (attrs) => Boolean(String(getValue(attrs).triggerPowerId || '').trim());
  const hasClickAction = (attrs) => ['toggle', 'show', 'hide'].includes(
    getValue(attrs).triggerClickAction || 'none'
  );
  const modalPresentationModes = ['modal', 'drawer-left', 'drawer-right', 'bottom-sheet'];
  const floatingPresentationModes = ['tooltip', 'popover'];
  const presentationMode = (attrs) => getValue(attrs).modalPresentation || 'none';
  const hasModalPresentation = (attrs) => modalPresentationModes.includes(presentationMode(attrs));
  const hasFloatingPresentation = (attrs) => floatingPresentationModes.includes(presentationMode(attrs));
  const hasPresentation = (attrs) => hasModalPresentation(attrs) || hasFloatingPresentation(attrs);
  const isPopover = (attrs) => 'popover' === presentationMode(attrs);
  const isNormalTarget = (attrs) => hasPowerId(attrs) && !hasPresentation(attrs);
  const scrollsToTarget = (attrs) => isNormalTarget(attrs)
    && 'on' === (getValue(attrs).triggerScrollOnShow || 'off');
  const showsModalCloseButton = (attrs) => hasModalPresentation(attrs)
    && 'off' !== (getValue(attrs).modalShowCloseButton || 'on');
  const showsFloatingCloseButton = (attrs) => isPopover(attrs)
    && 'off' !== (getValue(attrs).floatingShowCloseButton || 'on');
  const isContentSwitcherEnabled = (attrs) => 'on' === (getValue(attrs).contentToggleEnabled || 'off');
  const isMotion3dEnabled = (attrs) => 'on' === (getValue(attrs).motion3dEnabled || 'off');
  const motion3dRole = (attrs) => getValue(attrs).motion3dRole || 'scene';
  const isMotion3dScene = (attrs) => isMotion3dEnabled(attrs) && 'scene' === motion3dRole(attrs);
  const isMotion3dLayer = (attrs) => isMotion3dEnabled(attrs) && 'layer' === motion3dRole(attrs);
  const usesAdvancedMotion3d = (attrs) => isMotion3dScene(attrs)
    && 'on' === (getValue(attrs).motion3dAdvanced || 'off');
  const motion3dPresetUsesGlare = (attrs) => ['interactive-card', 'product-spotlight'].includes(
    getValue(attrs).motion3dPreset || 'gentle-hero'
  );
  const motion3dUsesGlare = (attrs) => usesAdvancedMotion3d(attrs)
    && ('on' === getValue(attrs).motion3dGlare
      || (!['on', 'off'].includes(getValue(attrs).motion3dGlare) && motion3dPresetUsesGlare(attrs)));
  const contentSwitcherMode = (attrs) => getValue(attrs).contentSwitcherMode || 'toggle';
  const isContentToggle = (attrs) => isContentSwitcherEnabled(attrs) && 'toggle' === contentSwitcherMode(attrs);
  const isContentGroup = (attrs) => isContentSwitcherEnabled(attrs) && 'group' === contentSwitcherMode(attrs);
  const isScrollNavigation = (attrs) => isContentSwitcherEnabled(attrs) && 'scroll' === contentSwitcherMode(attrs);
  const contentGroupAction = (attrs) => getValue(attrs).contentGroupAction || 'activate';
  const contentGroupActivatesPanel = (attrs) => isContentGroup(attrs) && 'activate' === contentGroupAction(attrs);
  const contentGroupShowsProgress = (attrs) => isContentGroup(attrs) && 'on' === (getValue(attrs).contentGroupProgress || 'off');
  const scrollNavAction = (attrs) => getValue(attrs).scrollNavAction || 'activate';
  const scrollNavActivatesTarget = (attrs) => isScrollNavigation(attrs) && 'activate' === scrollNavAction(attrs);
  const scrollNavUsesCustomOffset = (attrs) => isScrollNavigation(attrs) && 'custom' === (getValue(attrs).scrollNavActiveMode || 'top');
  const scrollNavUsesVisibility = (attrs) => isScrollNavigation(attrs) && 'visible' === (getValue(attrs).scrollNavActiveMode || 'top');
  const scrollNavShowsProgress = (attrs) => isScrollNavigation(attrs) && 'none' !== (getValue(attrs).scrollNavProgress || 'none');
  const usesContentActiveStyle = (attrs) => isContentSwitcherEnabled(attrs)
    && 'on' === (getValue(attrs).contentActiveStyleEnabled || 'off');
  const isAutomaticTrigger = (attrs) => hasPowerId(attrs)
    && 'on' === (getValue(attrs).autoTriggerEnabled || 'off');
  const automaticTriggerEvent = (attrs) => getValue(attrs).autoTriggerEvent || 'load';
  const isAutomaticEvent = (attrs, ...events) => isAutomaticTrigger(attrs)
    && events.includes(automaticTriggerEvent(attrs));
  const automaticFrequencyUsesDays = (attrs) => isAutomaticTrigger(attrs)
    && 'days' === (getValue(attrs).autoTriggerFrequency || 'page');
  const isMediaScroller = (attrs) => 'on' === (getValue(attrs).mediaScrollerEnabled || 'off');
  const isEmailOptin = (attrs) => Boolean(attrs?.module?.advanced?.emailService);
  const usesMailchimpTags = (attrs) => isEmailOptin(attrs)
    && 'on' === (getValue(attrs).mailchimpTagsEnabled || 'off');
  const mailchimpAudienceCatalog = window.DiviPowersMailchimpTagsConfig?.audiences || {};
  const selectedEmailAccount = (attrs) => String(
    attrs?.module?.advanced?.emailService?.desktop?.value?.account || ''
  ).trim();
  const selectedMailchimpAudience = (attrs) => mailchimpAudienceCatalog[selectedEmailAccount(attrs)] || null;

  const getMailchimpTagFields = () => {
    const fields = {};
    Object.entries(mailchimpAudienceCatalog).forEach(([audienceKey, audience], audienceIndex) => {
      const options = { '': { label: __('— Select a tag —', '5d-powers-for-divi') } };
      (audience?.tags || []).forEach((tag) => {
        const name = String(tag?.name || '').trim();
        if (name) options[name] = { label: name };
      });

      for (let slot = 1; slot <= 5; slot += 1) {
        fields[`mailchimpTag${slot}Audience${audienceIndex}`] = {
          attrName: 'diviPowersDismissible.innerContent',
          subName: `mailchimpTag${slot}`,
          label: slot === 1
            ? __('Choose Mailchimp Tags', '5d-powers-for-divi')
            : sprintf(
              /* translators: %d: tag field number. */
              __('Additional Tag %d', '5d-powers-for-divi'),
              slot
            ),
          description: slot === 1
            ? sprintf(
              /* translators: %s: Mailchimp audience name. */
              __('Available tags from %s. Choose up to five tags; blank slots are ignored.', '5d-powers-for-divi'),
              audience?.listName || __('the selected Mailchimp audience', '5d-powers-for-divi')
            )
            : __('Optional additional tag from the same Mailchimp audience.', '5d-powers-for-divi'),
          groupSlug: 'diviPowers',
          priority: 990 + slot,
          render: true,
          visible: ({ attrs }) => usesMailchimpTags(attrs) && selectedEmailAccount(attrs) === audienceKey,
          features: fieldFeatures,
          component: { type: 'field', name: 'divi/select', props: { options } },
        };
      }
    });
    return fields;
  };

  const normalizePosition = (position) => (
    ['top-left', 'top-right'].includes(position) ? position : 'top-right'
  );

  const fieldFeatures = {
    hover: false,
    sticky: false,
    responsive: false,
    preset: 'content',
  };

  const isTextModule = (name) => name === 'divi/text';
  const textAccentField = (subName, label, type, priority, props = {}) => ({
    attrName: 'diviPowersDismissible.innerContent', subName, label, priority,
    groupSlug: 'dpAccents', render: false, features: { ...fieldFeatures, responsive: true },
    component: { type: 'field', name: 'divi/' + type, props },
  });

  const accentPlacement = {
    behind: { label: __('Behind text', '5d-powers-for-divi') },
    front: { label: __('In front of text', '5d-powers-for-divi') },
  };

  const accentRange = (defaultValue, min, max, unit, step = 1) => ({
    defaultValue: `${defaultValue}${unit}`, defaultUnit: unit, allowedUnits: [unit],
    min, max, minLimit: min, maxLimit: max, step,
  });

  const dividerShapes = window.diviPowersDividerShapes || [];
  const dividerShapeOptions = {
    none: { label: __('None', '5d-powers-for-divi') },
    ...Object.fromEntries(dividerShapes.map((shape) => [
      shape,
      { label: shape.replace(/-/g, ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) },
    ])),
  };

  const dividerFields = () => {
    if (!dividerShapes.length) return {};
    const fields = {};
    for (const [edge, edgeLabel] of [
      ['Top', __('Top divider', '5d-powers-for-divi')],
      ['Bottom', __('Bottom divider', '5d-powers-for-divi')],
    ]) {
      const prefix = 'divider' + edge;
      const shapeName = prefix + 'Shape';
      const visible = ({ attrs }) => dividerShapes.includes(getValue(attrs)[shapeName]);
      const base = edge === 'Top' ? 1300 : 1360;
      const add = (suffix, label, name, props, priority, condition, description) => {
        const subName = prefix + suffix;
        fields[subName] = {
          attrName: 'diviPowersDismissible.innerContent', subName, label, description,
          groupSlug: 'diviPowers', priority: base + priority, render: true, features: fieldFeatures,
          ...(condition ? { visible: condition } : {}),
          component: { type: 'field', name: 'divi/' + name, props },
        };
      };
      add('Shape', edgeLabel, 'select', { options: dividerShapeOptions, defaultValue: 'none' }, 0);
      add('Color', __('Color', '5d-powers-for-divi'), 'color-picker', { defaultValue: '#999999' }, 10, visible);
      add('Width', __('Width', '5d-powers-for-divi'), 'text', { placeholder: '100%' }, 20, visible);
      add('Height', __('Height', '5d-powers-for-divi'), 'text', { placeholder: __('Shape default', '5d-powers-for-divi') }, 30, visible);
      add('Offset', __('Offset', '5d-powers-for-divi'), 'text', { placeholder: '0px' }, 40, visible,
        __('Positive values move the divider outward. Negative values overlap the element.', '5d-powers-for-divi'));
      add('Flip', __('Flip', '5d-powers-for-divi'), 'select', { options: {
        none: { label: __('None', '5d-powers-for-divi') },
        x: { label: __('Horizontal', '5d-powers-for-divi') },
        y: { label: __('Vertical', '5d-powers-for-divi') },
        xy: { label: __('Horizontal and Vertical', '5d-powers-for-divi') },
      }, defaultValue: 'none' }, 50, visible);
    }
    return fields;
  };

  const getAttributeDefinition = (moduleName) => ({
    type: 'object',
    settings: {
      innerContent: {
        groupType: 'group-items',
        items: {
          ...dividerFields(),
          enabled: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'enabled',
            label: __('Dismissible Element', '5d-powers-for-divi'),
            description: __('Turn this on to add a close button to the selected Divi element. The element can also remember the visitor’s dismissal using the options below.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 10,
            render: true,
            features: fieldFeatures,
            // Keep the root default deliberately minimal. Every other option
            // has a runtime fallback, so Divi never replaces an existing shared
            // Power object merely to populate modal defaults.
            defaultAttr: {
              desktop: {
                value: {
                  enabled: 'off',
                },
              },
            },
            component: { type: 'field', name: 'divi/toggle' },
          },
          persistence: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'persistence',
            label: __('Remember Dismissal', '5d-powers-for-divi'),
            description: __('Choose how long 5D Powers for Divi remembers the dismissal. Page View resets on refresh, Browser Session resets when the session ends, Number of Days uses the duration below, and Browser Data keeps it hidden until site storage is cleared.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 20,
            render: true,
            visible: ({ attrs }) => isDismissible(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/select',
              props: {
                options: {
                  page: { label: __('This Page View Only', '5d-powers-for-divi') },
                  session: { label: __('Browser Session', '5d-powers-for-divi') },
                  days: { label: __('Number of Days', '5d-powers-for-divi') },
                  forever: { label: __('Until Browser Data Is Cleared', '5d-powers-for-divi') },
                },
              },
            },
          },
          sharedDismissalId: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'sharedDismissalId',
            label: __('Shared Dismissal ID', '5d-powers-for-divi'),
            description: __('Leave blank to remember this notice per page. To share dismissal across pages in this browser, use the same ID and duration on each copy. Use letters, numbers, hyphens or underscores (up to 80 characters).', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 25, render: true,
            visible: ({ attrs }) => isDismissible(attrs) && getValue(attrs).persistence !== 'page',
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: 'spring-sale' } },
          },
          days: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'days',
            label: __('Remember For Days', '5d-powers-for-divi'),
            description: __('Enter how many days the dismissed element should stay hidden. This field is used only when Remember Dismissal is set to Number of Days. Allowed range: 1–3650.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 30,
            render: true,
            visible: ({ attrs }) => isDismissible(attrs)
              && 'days' === (getValue(attrs).persistence || 'session'),
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '7' } },
          },
          position: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'position',
            label: __('Close Button Position', '5d-powers-for-divi'),
            description: __('Choose whether the dismiss button is placed in the top-left or top-right corner of this element.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 40,
            render: true,
            visible: ({ attrs }) => isDismissible(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/select',
              props: {
                options: {
                  'top-right': { label: __('Top Right', '5d-powers-for-divi') },
                  'top-left': { label: __('Top Left', '5d-powers-for-divi') },
                },
              },
            },
          },
          label: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'label',
            label: __('Accessible Button Label', '5d-powers-for-divi'),
            description: __('Enter a clear label for assistive technology, such as “Dismiss announcement.” This text is not shown visually.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 50,
            render: true,
            visible: ({ attrs }) => isDismissible(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/text',
              props: { placeholder: __('Dismiss this element', '5d-powers-for-divi') },
            },
          },
          dismissResetEnabled: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'dismissResetEnabled',
            label: __('Reset Dismissed Elements', '5d-powers-for-divi'),
            description: __('Turn this element into a reset control. Activating it clears every 5D Powers for Divi dismissal remembered in this browser and immediately restores dismissed elements on the current page.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 60,
            render: true,
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          triggerPowerId: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'triggerPowerId',
            label: __('Power ID', '5d-powers-for-divi'),
            description: __('Give this element a unique Power ID so another element can control it. Use lowercase words and hyphens, such as pricing-details. Enter the same ID in a trigger’s Target Power ID field; do not include # or a period.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 100,
            render: true,
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/text',
              props: { placeholder: 'pricing-details' },
            },
          },
          triggerStartHidden: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'triggerStartHidden',
            label: __('Start Hidden', '5d-powers-for-divi'),
            description: __('Hide a normal target on the published frontend until a trigger opens it. Presentation modes such as modals and drawers always begin closed automatically, so this option is mainly for regular collapsible content. The element remains visible while editing in the Visual Builder.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 110,
            render: true,
            visible: ({ attrs }) => hasPowerId(attrs),
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          triggerTransition: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'triggerTransition',
            label: __('Target Transition', '5d-powers-for-divi'),
            description: __('Choose the reveal effect for a normal hidden target. Presentation modes such as modals and drawers use the separate Presentation Animation setting instead.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 120,
            render: true,
            visible: ({ attrs }) => hasPowerId(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/select',
              props: {
                options: {
                  none: { label: __('None', '5d-powers-for-divi') },
                  fade: { label: __('Fade', '5d-powers-for-divi') },
                  'fade-slide': { label: __('Fade + Slide', '5d-powers-for-divi') },
                },
              },
            },
          },
          triggerScrollOnShow: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'triggerScrollOnShow',
            label: __('Scroll to Target After Show', '5d-powers-for-divi'),
            description: __('Scroll the page to this target whenever a trigger reveals it. This applies only when Presentation Mode is None; modals, drawers, and bottom sheets manage their own viewport position.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 125,
            render: true,
            visible: ({ attrs }) => isNormalTarget(attrs),
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          triggerScrollBehavior: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'triggerScrollBehavior',
            label: __('Scroll Behavior', '5d-powers-for-divi'),
            description: __('Choose Smooth to animate the page to the revealed target, or Instant to jump there immediately. Visitors who prefer reduced motion always receive an instant scroll.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 126,
            render: true,
            visible: ({ attrs }) => scrollsToTarget(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/select',
              props: {
                options: {
                  smooth: { label: __('Smooth', '5d-powers-for-divi') },
                  instant: { label: __('Instant', '5d-powers-for-divi') },
                },
              },
            },
          },
          triggerScrollOffset: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'triggerScrollOffset',
            label: __('Scroll Offset (px)', '5d-powers-for-divi'),
            description: __('Reserve space above the target after scrolling, which is useful for sticky headers. Enter a whole number from 0 to 2000; for example, use 80 for an 80px fixed header.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 127,
            render: true,
            visible: ({ attrs }) => scrollsToTarget(attrs),
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '0' } },
          },
          triggerClickAction: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'triggerClickAction',
            label: __('Trigger Action', '5d-powers-for-divi'),
            description: __('Choose how this element controls its target. Hover and focus events show floating targets while the interaction is active; touch devices use click-to-toggle.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 130,
            render: true,
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/select',
              props: {
                options: {
                  none: { label: __('No Action', '5d-powers-for-divi') },
                  toggle: { label: __('Toggle Target', '5d-powers-for-divi') },
                  show: { label: __('Show Target', '5d-powers-for-divi') },
                  hide: { label: __('Hide Target', '5d-powers-for-divi') },
                },
              },
            },
          },
          triggerEvent: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'triggerEvent',
            label: __('Trigger Event', '5d-powers-for-divi'),
            description: __('Choose Click, Hover + Keyboard Focus, Hover Only, or Keyboard Focus Only. Hover-based triggers automatically use click-to-toggle on touch devices.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 135,
            render: true,
            visible: ({ attrs }) => hasClickAction(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/select',
              props: {
                options: {
                  click: { label: __('Click', '5d-powers-for-divi') },
                  'hover-focus': { label: __('Hover + Keyboard Focus', '5d-powers-for-divi') },
                  hover: { label: __('Hover Only', '5d-powers-for-divi') },
                  focus: { label: __('Keyboard Focus Only', '5d-powers-for-divi') },
                },
              },
            },
          },
          triggerTargetPowerId: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'triggerTargetPowerId',
            label: __('Target Power ID', '5d-powers-for-divi'),
            description: __('Enter the exact Power ID assigned to the target element. For example, a trigger using contact-panel controls a target whose Power ID is also contact-panel.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 140,
            render: true,
            visible: ({ attrs }) => hasClickAction(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/text',
              props: { placeholder: 'pricing-details' },
            },
          },
          modalPresentation: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'modalPresentation',
            label: __('Presentation Mode', '5d-powers-for-divi'),
            description: __('Choose inline content, modal, drawer, bottom sheet, anchored tooltip, or interactive popover. Tooltip and Popover targets track the trigger and automatically reposition near viewport edges.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 200,
            render: true,
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/select',
              props: {
                options: {
                  none: { label: __('None', '5d-powers-for-divi') },
                  modal: { label: __('Modal', '5d-powers-for-divi') },
                  'drawer-left': { label: __('Left Drawer', '5d-powers-for-divi') },
                  'drawer-right': { label: __('Right Drawer', '5d-powers-for-divi') },
                  'bottom-sheet': { label: __('Bottom Sheet', '5d-powers-for-divi') },
                  tooltip: { label: __('Tooltip', '5d-powers-for-divi') },
                  popover: { label: __('Popover', '5d-powers-for-divi') },
                },
              },
            },
          },
          modalShowBackdrop: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'modalShowBackdrop',
            label: __('Show Backdrop', '5d-powers-for-divi'),
            description: __('Show a full-screen overlay behind the presentation. This helps visually separate a modal, drawer, or bottom sheet from the page beneath it.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 210,
            render: true,
            visible: ({ attrs }) => hasModalPresentation(attrs),
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          modalCloseBackdrop: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'modalCloseBackdrop',
            label: __('Close on Backdrop Click', '5d-powers-for-divi'),
            description: __('Allow visitors to close the presentation by clicking its backdrop. This option is available only when Show Backdrop is enabled.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 220,
            render: true,
            visible: ({ attrs }) => hasModalPresentation(attrs)
              && 'off' !== (getValue(attrs).modalShowBackdrop || 'on'),
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          modalCloseEscape: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'modalCloseEscape',
            label: __('Close on Escape', '5d-powers-for-divi'),
            description: __('Allow visitors to close the presentation by pressing the Escape key. Keeping this enabled is recommended for accessible dialogs.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 230,
            render: true,
            visible: ({ attrs }) => hasModalPresentation(attrs),
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          modalShowCloseButton: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'modalShowCloseButton',
            label: __('Show Close Button', '5d-powers-for-divi'),
            description: __('Add a visible close button inside the modal, drawer, or bottom sheet. This provides a clear way to exit even when backdrop closing is disabled.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 240,
            render: true,
            visible: ({ attrs }) => hasModalPresentation(attrs),
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          modalClosePosition: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'modalClosePosition',
            label: __('Presentation Close Button Position', '5d-powers-for-divi'),
            description: __('Choose whether the presentation’s close button appears in its top-left or top-right corner.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 250,
            render: true,
            visible: ({ attrs }) => showsModalCloseButton(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/select',
              props: {
                options: {
                  'top-right': { label: __('Top Right', '5d-powers-for-divi') },
                  'top-left': { label: __('Top Left', '5d-powers-for-divi') },
                },
              },
            },
          },
          modalDialogLabel: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'modalDialogLabel',
            label: __('Dialog Label', '5d-powers-for-divi'),
            description: __('Enter a short accessible name that describes the presentation, such as “Contact form,” “Site menu,” or “Shopping cart.” This becomes the dialog’s aria-label.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 260,
            render: true,
            visible: ({ attrs }) => hasModalPresentation(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/text',
              props: { placeholder: __('Contact form', '5d-powers-for-divi') },
            },
          },
          modalCloseLabel: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'modalCloseLabel',
            label: __('Close Button Label', '5d-powers-for-divi'),
            description: __('Enter the assistive label for the close button, such as “Close contact form” or “Close menu.” This text is not shown visually.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 270,
            render: true,
            visible: ({ attrs }) => showsModalCloseButton(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/text',
              props: { placeholder: __('Close dialog', '5d-powers-for-divi') },
            },
          },
          modalLockScroll: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'modalLockScroll',
            label: __('Lock Page Scroll', '5d-powers-for-divi'),
            description: __('Prevent the background page from scrolling while this presentation is open. This is recommended for modals, drawers, and bottom sheets.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 280,
            render: true,
            visible: ({ attrs }) => hasModalPresentation(attrs),
            features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          modalAnimation: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'modalAnimation',
            label: __('Presentation Animation', '5d-powers-for-divi'),
            description: __('Choose the opening and closing motion. Contextual Motion scales a modal and slides drawers or bottom sheets from their selected edge. Fade uses opacity only; None removes motion.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers',
            priority: 290,
            render: true,
            visible: ({ attrs }) => hasModalPresentation(attrs),
            features: fieldFeatures,
            component: {
              type: 'field',
              name: 'divi/select',
              props: {
                options: {
                  none: { label: __('None', '5d-powers-for-divi') },
                  fade: { label: __('Fade', '5d-powers-for-divi') },
                  'fade-scale': { label: __('Contextual Motion', '5d-powers-for-divi') },
                },
              },
            },
          },
          floatingPlacement: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingPlacement',
            label: __('Tooltip / Popover Placement', '5d-powers-for-divi'),
            description: __('Choose Auto for edge-aware placement, or prefer Top, Bottom, Left, or Right. 5D Powers for Divi flips when the preferred side does not fit.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 291, render: true,
            visible: ({ attrs }) => hasFloatingPresentation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { defaultValue: 'scene', options: {
              auto: { label: __('Auto', '5d-powers-for-divi') }, top: { label: __('Top', '5d-powers-for-divi') }, bottom: { label: __('Bottom', '5d-powers-for-divi') },
              left: { label: __('Left', '5d-powers-for-divi') }, right: { label: __('Right', '5d-powers-for-divi') },
            } } },
          },
          floatingAlignment: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingAlignment',
            label: __('Tooltip / Popover Alignment', '5d-powers-for-divi'),
            description: __('Align the floating target to the start, center, or end of its trigger.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 292, render: true,
            visible: ({ attrs }) => hasFloatingPresentation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { defaultValue: 'layered', options: {
              start: { label: __('Start', '5d-powers-for-divi') }, center: { label: __('Center', '5d-powers-for-divi') }, end: { label: __('End', '5d-powers-for-divi') },
            } } },
          },
          floatingOffset: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingOffset',
            label: __('Anchor Spacing (px)', '5d-powers-for-divi'), description: __('Set 0–100 pixels between the trigger and target.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 293, render: true,
            visible: ({ attrs }) => hasFloatingPresentation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '12' } },
          },
          floatingShowArrow: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingShowArrow',
            label: __('Show Pointer Arrow', '5d-powers-for-divi'), description: __('Display a pointer connecting the floating target to its trigger.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 294, render: true,
            visible: ({ attrs }) => hasFloatingPresentation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          floatingOpenDelay: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingOpenDelay',
            label: __('Open Delay (ms)', '5d-powers-for-divi'), description: __('Wait 0–5000 milliseconds before opening.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 295, render: true,
            visible: ({ attrs }) => hasFloatingPresentation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '120' } },
          },
          floatingCloseDelay: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingCloseDelay',
            label: __('Close Delay (ms)', '5d-powers-for-divi'), description: __('Wait 0–5000 milliseconds before closing after hover or focus leaves.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 296, render: true,
            visible: ({ attrs }) => hasFloatingPresentation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '160' } },
          },
          floatingHoverContent: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingHoverContent',
            label: __('Keep Open While Hovering Content', '5d-powers-for-divi'),
            description: __('Keep the target open while pointer or keyboard focus is inside it. Recommended for interactive popovers.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 297, render: true,
            visible: ({ attrs }) => hasFloatingPresentation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          floatingCloseOutside: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingCloseOutside',
            label: __('Close on Outside Click', '5d-powers-for-divi'), description: __('Close when the visitor clicks elsewhere on the page.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 298, render: true,
            visible: ({ attrs }) => hasFloatingPresentation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          floatingCloseEscape: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingCloseEscape',
            label: __('Close on Escape', '5d-powers-for-divi'), description: __('Allow the Escape key to close the floating presentation.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 299, render: true,
            visible: ({ attrs }) => hasFloatingPresentation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          floatingShowCloseButton: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingShowCloseButton',
            label: __('Show Popover Close Button', '5d-powers-for-divi'), description: __('Add a visible close button to interactive popovers.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 2991, render: true,
            visible: ({ attrs }) => isPopover(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          floatingLabel: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingLabel',
            label: __('Popover Label', '5d-powers-for-divi'), description: __('Enter an accessible name for the interactive popover.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 2992, render: true,
            visible: ({ attrs }) => isPopover(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Pricing details', '5d-powers-for-divi') } },
          },
          floatingCloseLabel: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingCloseLabel',
            label: __('Popover Close Button Label', '5d-powers-for-divi'), description: __('Enter the assistive label for the close button.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 2993, render: true,
            visible: ({ attrs }) => showsFloatingCloseButton(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Close popover', '5d-powers-for-divi') } },
          },
          floatingMaxWidth: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'floatingMaxWidth',
            label: __('Maximum Width (px)', '5d-powers-for-divi'), description: __('Limit the floating target width from 160–1200 pixels.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 2994, render: true,
            visible: ({ attrs }) => hasFloatingPresentation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '320' } },
          },
          autoTriggerEnabled: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'autoTriggerEnabled',
            label: __('Automatic Trigger', '5d-powers-for-divi'),
            description: __('Automatically activate this target from a page or visitor event. The element must have a Power ID. Normal targets reveal inline; presentation targets open as modals, drawers, bottom sheets, tooltips, or popovers.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 300, render: true,
            visible: ({ attrs }) => hasPowerId(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          autoTriggerEvent: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerEvent',
            label: __('Automatic Trigger Event', '5d-powers-for-divi'),
            description: __('Choose the page or visitor event that activates this target. Viewport and passing events watch another Power ID.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 310, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              smart: { label: __('Smart Display Rules', '5d-powers-for-divi') }, load: { label: __('On Page Load', '5d-powers-for-divi') }, delay: { label: __('After a Delay', '5d-powers-for-divi') },
              scroll: { label: __('At a Scroll Percentage', '5d-powers-for-divi') },
              viewport: { label: __('When a Power ID Enters the Viewport', '5d-powers-for-divi') },
              pass: { label: __('After Passing a Power ID', '5d-powers-for-divi') },
              inactivity: { label: __('After Visitor Inactivity', '5d-powers-for-divi') },
              exit: { label: __('Desktop Exit Intent', '5d-powers-for-divi') },
              hash: { label: __('When URL Hash Matches', '5d-powers-for-divi') },
              custom: { label: __('Custom JavaScript Event', '5d-powers-for-divi') },
            } } },
          },
          autoTriggerAction: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerAction',
            label: __('Automatic Action', '5d-powers-for-divi'),
            description: __('Show is recommended for automatic reveals. Toggle and Hide support advanced flows.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 320, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              show: { label: __('Show This Target', '5d-powers-for-divi') }, toggle: { label: __('Toggle This Target', '5d-powers-for-divi') }, hide: { label: __('Hide This Target', '5d-powers-for-divi') },
            } } },
          },
          autoTriggerDelay: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerDelay',
            label: __('Delay (seconds)', '5d-powers-for-divi'), description: __('Wait 0–3600 seconds after the page is ready.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 330, render: true,
            visible: ({ attrs }) => isAutomaticEvent(attrs, 'delay', 'smart'), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '3' } },
          },
          autoTriggerScrollPercent: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerScrollPercent',
            label: __('Scroll Percentage', '5d-powers-for-divi'), description: __('Activate at 1–100% of the page’s available scroll distance.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 340, render: true,
            visible: ({ attrs }) => isAutomaticEvent(attrs, 'scroll', 'smart'), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '50' } },
          },
          autoTriggerWatchPowerId: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerWatchPowerId',
            label: __('Watch Power ID', '5d-powers-for-divi'),
            description: __('Enter the Power ID that should enter the viewport or be passed before this target activates.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 350, render: true,
            visible: ({ attrs }) => isAutomaticEvent(attrs, 'viewport', 'pass'), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: 'pricing-section' } },
          },
          autoTriggerInactivity: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerInactivity',
            label: __('Inactivity Time (seconds)', '5d-powers-for-divi'), description: __('Activate after 1–3600 seconds without pointer, keyboard, touch, or scroll activity.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 360, render: true,
            visible: ({ attrs }) => isAutomaticEvent(attrs, 'inactivity'), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '10' } },
          },
          autoTriggerHash: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerHash',
            label: __('URL Hash', '5d-powers-for-divi'), description: __('Enter the hash without #. Leave blank to use this target’s Power ID.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 370, render: true,
            visible: ({ attrs }) => isAutomaticEvent(attrs, 'hash'), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: 'special-offer' } },
          },
          autoTriggerCustomEvent: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerCustomEvent',
            label: __('Custom Event Name', '5d-powers-for-divi'),
            description: __('Listen for a CustomEvent dispatched on document, such as open-special-offer.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 380, render: true,
            visible: ({ attrs }) => isAutomaticEvent(attrs, 'custom'), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: 'open-special-offer' } },
          },
          autoTriggerFrequency: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerFrequency',
            label: __('Trigger Frequency', '5d-powers-for-divi'), description: __('Choose how often this automatic target may activate for the same visitor.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 390, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              page: { label: __('Every Page View', '5d-powers-for-divi') }, session: { label: __('Once Per Browser Session', '5d-powers-for-divi') },
              days: { label: __('Once Every Number of Days', '5d-powers-for-divi') }, forever: { label: __('Once Until Browser Data Is Cleared', '5d-powers-for-divi') },
            } } },
          },
          autoTriggerDays: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerDays',
            label: __('Frequency in Days', '5d-powers-for-divi'), description: __('Wait 1–3650 days before this automatic trigger can activate again.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 391, render: true,
            visible: ({ attrs }) => automaticFrequencyUsesDays(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '7' } },
          },
          autoTriggerMaxDisplays: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerMaxDisplays',
            label: __('Maximum Activations', '5d-powers-for-divi'), description: __('Optional browser lifetime cap. Use 0 for unlimited or 1–1000.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 392, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '0' } },
          },
          autoTriggerDevices: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoTriggerDevices',
            label: __('Automatic Trigger Devices', '5d-powers-for-divi'),
            description: __('Restrict only the automatic event by viewport size. Normal click triggers remain available.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 393, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              all: { label: __('All Devices', '5d-powers-for-divi') }, desktop: { label: __('Desktop Only', '5d-powers-for-divi') }, tablet: { label: __('Tablet Only', '5d-powers-for-divi') },
              phone: { label: __('Phone Only', '5d-powers-for-divi') }, 'desktop-tablet': { label: __('Desktop + Tablet', '5d-powers-for-divi') },
              'tablet-phone': { label: __('Tablet + Phone', '5d-powers-for-divi') },
            } } },
          },
          autoRuleDesktop: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleDesktop',
            label: __('Desktop Rule', '5d-powers-for-divi'), description: __('Choose how time and scroll work together on desktop.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 394, render: true,
            visible: ({ attrs }) => isAutomaticEvent(attrs, 'smart'), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: { delay: { label: __('Delay only', '5d-powers-for-divi') }, scroll: { label: __('Scroll only', '5d-powers-for-divi') }, both: { label: __('Delay AND scroll', '5d-powers-for-divi') }, either: { label: __('Delay OR scroll', '5d-powers-for-divi') }, never: { label: __('Off', '5d-powers-for-divi') } } } },
          },
          autoRuleMobile: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleMobile',
            label: __('Phone and Tablet Rule', '5d-powers-for-divi'), description: __('Touch devices use this rule. Exit intent is desktop only.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 395, render: true,
            visible: ({ attrs }) => isAutomaticEvent(attrs, 'smart'), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: { delay: { label: __('Delay only', '5d-powers-for-divi') }, scroll: { label: __('Scroll only', '5d-powers-for-divi') }, both: { label: __('Delay AND scroll', '5d-powers-for-divi') }, either: { label: __('Delay OR scroll', '5d-powers-for-divi') }, never: { label: __('Off', '5d-powers-for-divi') } } } },
          },
          autoRuleExit: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleExit',
            label: __('Also Show on Desktop Exit Intent', '5d-powers-for-divi'), description: __('Open when the pointer leaves through the top after the minimum time.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 396, render: true,
            visible: ({ attrs }) => isAutomaticEvent(attrs, 'smart'), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          autoRuleExitDelay: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleExitDelay',
            label: __('Minimum Seconds Before Exit Intent', '5d-powers-for-divi'), description: __('Enter 0 to 3600 seconds.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 397, render: true,
            visible: ({ attrs }) => isAutomaticEvent(attrs, 'smart') && 'on' === getValue(attrs).autoRuleExit, features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '15' } },
          },
          autoRuleRemember: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleRemember',
            label: __('Remember Popup Dismissal', '5d-powers-for-divi'), description: __('Pause automatic prompts when this Power ID closes, including after a manual opening.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 398, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          autoRuleScope: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleScope',
            label: __('Dismissal Scope', '5d-powers-for-divi'), description: __('Match this Power ID across pages in the same browser.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 399, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs) && 'on' === getValue(attrs).autoRuleRemember, features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: { page: { label: __('Current Page', '5d-powers-for-divi') }, site: { label: __('Entire Website', '5d-powers-for-divi') } } } },
          },
          autoRuleDuration: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleDuration',
            label: __('Remember For', '5d-powers-for-divi'), description: __('Choose how long to pause automatic prompts after closing.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 400, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs) && 'on' === getValue(attrs).autoRuleRemember, features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: { session: { label: __('Browser Session', '5d-powers-for-divi') }, days: { label: __('Number of Days', '5d-powers-for-divi') }, forever: { label: __('Until Browser Data Is Cleared', '5d-powers-for-divi') } } } },
          },
          autoRuleDays: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleDays',
            label: __('Dismissal Duration in Days', '5d-powers-for-divi'), description: __('Enter 1 to 3650 days.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 401, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs) && 'on' === getValue(attrs).autoRuleRemember && 'days' === getValue(attrs).autoRuleDuration, features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '7' } },
          },
          autoRuleManual: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleManual',
            label: __('Allow Manual Reopening', '5d-powers-for-divi'), description: __('Let a visitor reopen a dismissed popup from its trigger.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 402, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs) && 'on' === getValue(attrs).autoRuleRemember, features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: { yes: { label: __('Yes', '5d-powers-for-divi') }, no: { label: __('No', '5d-powers-for-divi') } } } },
          },
          autoRuleSignup: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleSignup',
            label: __('Stop Showing After Signup', '5d-powers-for-divi'), description: __('Hide this target and its triggers across the site after a Divi Email Optin success in this browser.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 403, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          autoRuleCommerce: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'autoRuleCommerce',
            label: __('Hide on Cart, Checkout and Account Pages', '5d-powers-for-divi'), description: __('Skip the target and its triggers on WooCommerce shopping and account screens.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 404, render: true,
            visible: ({ attrs }) => isAutomaticTrigger(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          contentToggleEnabled: {
            attrName: 'diviPowersDismissible.innerContent',
            subName: 'contentToggleEnabled',
            label: __('Content Switcher', '5d-powers-for-divi'),
            description: __('Turn this element into an A/B toggle, a multi-panel group control, or active scroll navigation.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 400, render: true, features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          contentSwitcherMode: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentSwitcherMode',
            label: __('Content Switcher Mode', '5d-powers-for-divi'),
            description: __('Use A/B Toggle for two states, Content Group for coordinated panels, or Scroll Navigation for one-page navigation and reading progress.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 405, render: true,
            visible: ({ attrs }) => isContentSwitcherEnabled(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              toggle: { label: __('A/B Toggle', '5d-powers-for-divi') }, group: { label: __('Content Group', '5d-powers-for-divi') }, scroll: { label: __('Scroll Navigation', '5d-powers-for-divi') },
            } } },
          },
          contentToggleTargetA: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentToggleTargetA',
            label: __('Content A Power ID', '5d-powers-for-divi'), description: __('Enter the first normal target Power ID.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 410, render: true,
            visible: ({ attrs }) => isContentToggle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: 'monthly-pricing' } },
          },
          contentToggleTargetB: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentToggleTargetB',
            label: __('Content B Power ID', '5d-powers-for-divi'), description: __('Enter the second normal target Power ID.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 420, render: true,
            visible: ({ attrs }) => isContentToggle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: 'annual-pricing' } },
          },
          contentToggleDefault: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentToggleDefault',
            label: __('Default Active Content', '5d-powers-for-divi'), description: __('Choose the initial A/B state.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 430, render: true,
            visible: ({ attrs }) => isContentToggle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              a: { label: __('Content A', '5d-powers-for-divi') }, b: { label: __('Content B', '5d-powers-for-divi') },
            } } },
          },
          contentToggleTransition: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentToggleTransition',
            label: __('Toggle Transition', '5d-powers-for-divi'), description: __('Choose the reveal effect for the active A/B target.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 440, render: true,
            visible: ({ attrs }) => isContentToggle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              none: { label: __('None', '5d-powers-for-divi') }, fade: { label: __('Fade', '5d-powers-for-divi') }, 'fade-slide': { label: __('Fade + Slide', '5d-powers-for-divi') },
            } } },
          },
          contentToggleRemember: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentToggleRemember',
            label: __('Remember Selection', '5d-powers-for-divi'), description: __('Choose how long the selected A/B state is remembered.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 450, render: true,
            visible: ({ attrs }) => isContentToggle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              page: { label: __('This Page View Only', '5d-powers-for-divi') }, session: { label: __('Browser Session', '5d-powers-for-divi') },
              forever: { label: __('Until Browser Data Is Cleared', '5d-powers-for-divi') },
            } } },
          },
          contentToggleActiveState: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentToggleActiveState',
            label: __('Active Trigger State', '5d-powers-for-divi'), description: __('Choose which side applies aria-pressed=true and is-active.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 460, render: true,
            visible: ({ attrs }) => isContentToggle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              a: { label: __('Content A', '5d-powers-for-divi') }, b: { label: __('Content B', '5d-powers-for-divi') },
            } } },
          },
          contentToggleLabelA: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentToggleLabelA',
            label: __('Label While Showing Content A', '5d-powers-for-divi'), description: __('Optional changing control label for state A.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 470, render: true,
            visible: ({ attrs }) => isContentToggle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Show annual pricing', '5d-powers-for-divi') } },
          },
          contentToggleLabelB: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentToggleLabelB',
            label: __('Label While Showing Content B', '5d-powers-for-divi'), description: __('Optional changing control label for state B.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 480, render: true,
            visible: ({ attrs }) => isContentToggle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Show monthly pricing', '5d-powers-for-divi') } },
          },
          contentGroupId: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupId',
            label: __('Content Group ID', '5d-powers-for-divi'), description: __('Use the same group ID on every navigation control in this experience.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 490, render: true,
            visible: ({ attrs }) => isContentGroup(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: 'product-tabs' } },
          },
          contentGroupAction: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupAction',
            label: __('Content Group Action', '5d-powers-for-divi'), description: __('Activate a panel directly, or move to the previous or next panel.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 500, render: true,
            visible: ({ attrs }) => isContentGroup(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              activate: { label: __('Activate Panel', '5d-powers-for-divi') }, previous: { label: __('Previous Panel', '5d-powers-for-divi') }, next: { label: __('Next Panel', '5d-powers-for-divi') },
            } } },
          },
          contentGroupTargetPowerId: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupTargetPowerId',
            label: __('Panel Power ID', '5d-powers-for-divi'), description: __('Enter the normal Power ID of the panel this control activates.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 510, render: true,
            visible: ({ attrs }) => contentGroupActivatesPanel(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: 'features-panel' } },
          },
          contentGroupDefault: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupDefault',
            label: __('Set as Default Panel', '5d-powers-for-divi'), description: __('Use this panel when no remembered or URL-hash selection exists.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 520, render: true,
            visible: ({ attrs }) => contentGroupActivatesPanel(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          contentGroupTransition: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupTransition',
            label: __('Group Transition', '5d-powers-for-divi'), description: __('Choose the reveal effect for newly active panels.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 530, render: true,
            visible: ({ attrs }) => isContentGroup(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              none: { label: __('None', '5d-powers-for-divi') }, fade: { label: __('Fade', '5d-powers-for-divi') }, 'fade-slide': { label: __('Fade + Slide', '5d-powers-for-divi') },
            } } },
          },
          contentGroupRemember: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupRemember',
            label: __('Remember Active Panel', '5d-powers-for-divi'), description: __('Choose how long this group remembers the active panel.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 540, render: true,
            visible: ({ attrs }) => isContentGroup(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              page: { label: __('This Page View Only', '5d-powers-for-divi') }, session: { label: __('Browser Session', '5d-powers-for-divi') },
              forever: { label: __('Until Browser Data Is Cleared', '5d-powers-for-divi') },
            } } },
          },
          contentGroupHash: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupHash',
            label: __('Sync URL Hash', '5d-powers-for-divi'), description: __('Open matching panel hashes and update the URL when selection changes.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 550, render: true,
            visible: ({ attrs }) => isContentGroup(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          contentGroupFocusPanel: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupFocusPanel',
            label: __('Focus Active Panel', '5d-powers-for-divi'), description: __('Move keyboard focus into the newly activated panel.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 560, render: true,
            visible: ({ attrs }) => isContentGroup(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          contentGroupLoop: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupLoop',
            label: __('Loop Previous / Next Navigation', '5d-powers-for-divi'), description: __('Wrap navigation from the last panel to the first and back.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 570, render: true,
            visible: ({ attrs }) => isContentGroup(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          contentGroupProgress: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupProgress',
            label: __('Show Progress Indicator', '5d-powers-for-divi'), description: __('Insert a live progress label before the group panels.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 580, render: true,
            visible: ({ attrs }) => isContentGroup(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          contentGroupProgressLabel: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentGroupProgressLabel',
            label: __('Progress Label Template', '5d-powers-for-divi'), description: __('Use {current}, {total}, and {label}.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 590, render: true,
            visible: ({ attrs }) => contentGroupShowsProgress(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Step {current} of {total}: {label}', '5d-powers-for-divi') } },
          },
          scrollNavGroupId: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavGroupId',
            label: __('Scroll Navigation Group ID', '5d-powers-for-divi'), description: __('Use the same group ID on every control that tracks this ordered set of page sections.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 600, render: true,
            visible: ({ attrs }) => isScrollNavigation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: 'page-sections' } },
          },
          scrollNavAction: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavAction',
            label: __('Scroll Navigation Action', '5d-powers-for-divi'), description: __('Scroll directly to a section, or move to the previous or next section.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 610, render: true,
            visible: ({ attrs }) => isScrollNavigation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              activate: { label: __('Go to Section', '5d-powers-for-divi') }, previous: { label: __('Previous Section', '5d-powers-for-divi') }, next: { label: __('Next Section', '5d-powers-for-divi') },
            } } },
          },
          scrollNavTargetPowerId: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavTargetPowerId',
            label: __('Section Power ID', '5d-powers-for-divi'), description: __('Enter the Power ID of the visible Section, Row, Column, or Module.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 620, render: true,
            visible: ({ attrs }) => scrollNavActivatesTarget(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: 'features-section' } },
          },
          scrollNavBehavior: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavBehavior',
            label: __('Scroll Behavior', '5d-powers-for-divi'), description: __('Smoothly animate or instantly jump to the destination.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 630, render: true,
            visible: ({ attrs }) => isScrollNavigation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              smooth: { label: __('Smooth', '5d-powers-for-divi') }, instant: { label: __('Instant', '5d-powers-for-divi') },
            } } },
          },
          scrollNavOffset: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavOffset',
            label: __('Scroll Offset (px)', '5d-powers-for-divi'), description: __('Reserve 0–2000px above the destination for fixed or sticky headers.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 640, render: true,
            visible: ({ attrs }) => isScrollNavigation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '80' } },
          },
          scrollNavActiveMode: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavActiveMode',
            label: __('Active Section Detection', '5d-powers-for-divi'), description: __('Choose how scrolling determines the active navigation item.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 650, render: true,
            visible: ({ attrs }) => isScrollNavigation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              top: { label: __('Crosses Top / Header Offset', '5d-powers-for-divi') }, center: { label: __('Contains Viewport Center', '5d-powers-for-divi') },
              visible: { label: __('Greatest Visible Percentage', '5d-powers-for-divi') }, custom: { label: __('Custom Activation Line', '5d-powers-for-divi') },
            } } },
          },
          scrollNavActiveOffset: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavActiveOffset',
            label: __('Activation Offset (px)', '5d-powers-for-divi'), description: __('Distance from the viewport top for the custom activation line.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 660, render: true,
            visible: ({ attrs }) => scrollNavUsesCustomOffset(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '120' } },
          },
          scrollNavVisibilityPercent: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavVisibilityPercent',
            label: __('Visible Percentage', '5d-powers-for-divi'), description: __('Preferred visible threshold from 1–100% for percentage detection.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 670, render: true,
            visible: ({ attrs }) => scrollNavUsesVisibility(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '50' } },
          },
          scrollNavHash: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavHash',
            label: __('Update URL Hash', '5d-powers-for-divi'), description: __('Keep the URL hash synchronized with the active section.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 680, render: true,
            visible: ({ attrs }) => isScrollNavigation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          scrollNavOpenHash: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavOpenHash',
            label: __('Open Section from URL Hash', '5d-powers-for-divi'), description: __('Scroll to matching Power IDs on page load and hash changes.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 690, render: true,
            visible: ({ attrs }) => isScrollNavigation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          scrollNavProgress: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavProgress',
            label: __('Reading Progress', '5d-powers-for-divi'), description: __('Insert progress text, a bar, or both before the first navigation control.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 700, render: true,
            visible: ({ attrs }) => isScrollNavigation(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              none: { label: __('None', '5d-powers-for-divi') }, text: { label: __('Progress Text', '5d-powers-for-divi') }, bar: { label: __('Progress Bar', '5d-powers-for-divi') }, both: { label: __('Text + Bar', '5d-powers-for-divi') },
            } } },
          },
          scrollNavProgressLabel: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'scrollNavProgressLabel',
            label: __('Reading Progress Label', '5d-powers-for-divi'), description: __('Use {current}, {total}, and {label}.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 710, render: true,
            visible: ({ attrs }) => scrollNavShowsProgress(attrs) && ['text', 'both'].includes(getValue(attrs).scrollNavProgress || 'none'), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Section {current} of {total}: {label}', '5d-powers-for-divi') } },
          },
          contentActiveStyleEnabled: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentActiveStyleEnabled',
            label: __('Active State Styling', '5d-powers-for-divi'),
            description: __('Override the normal Divi preset only while this control is active. Inactive styling remains controlled by Divi.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 720, render: true,
            visible: ({ attrs }) => isContentSwitcherEnabled(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          contentActiveTextColor: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentActiveTextColor',
            label: __('Active Text Color', '5d-powers-for-divi'), description: __('Any CSS color value. Example: #ffffff or var(--brand-light).', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 730, render: true,
            visible: ({ attrs }) => usesContentActiveStyle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '#ffffff' } },
          },
          contentActiveBackground: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentActiveBackground',
            label: __('Active Background', '5d-powers-for-divi'), description: __('A CSS color or gradient used while active.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 740, render: true,
            visible: ({ attrs }) => usesContentActiveStyle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '#8d5cff' } },
          },
          contentActiveBorderColor: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentActiveBorderColor',
            label: __('Active Border Color', '5d-powers-for-divi'), description: __('A CSS color used for the active border.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 750, render: true,
            visible: ({ attrs }) => usesContentActiveStyle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '#8d5cff' } },
          },
          contentActiveBorderWidth: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentActiveBorderWidth',
            label: __('Active Border Width (px)', '5d-powers-for-divi'), description: __('Allowed range: 0–20 pixels.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 760, render: true,
            visible: ({ attrs }) => usesContentActiveStyle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '1' } },
          },
          contentActiveBorderRadius: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentActiveBorderRadius',
            label: __('Active Border Radius (px)', '5d-powers-for-divi'), description: __('Allowed range: 0–200 pixels.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 770, render: true,
            visible: ({ attrs }) => usesContentActiveStyle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '12' } },
          },
          contentActiveBoxShadow: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentActiveBoxShadow',
            label: __('Active Box Shadow', '5d-powers-for-divi'), description: __('Enter a CSS box-shadow value, or none.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 780, render: true,
            visible: ({ attrs }) => usesContentActiveStyle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '0 8px 22px rgba(141, 92, 255, 0.32)' } },
          },
          contentActiveFontWeight: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentActiveFontWeight',
            label: __('Active Font Weight', '5d-powers-for-divi'), description: __('Choose the font weight used while active.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 790, render: true,
            visible: ({ attrs }) => usesContentActiveStyle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              inherit: { label: __('Keep Divi Value', '5d-powers-for-divi') }, '400': { label: '400' }, '500': { label: '500' },
              '600': { label: '600' }, '700': { label: '700' }, '800': { label: '800' }, '900': { label: '900' },
            } } },
          },
          contentActiveTransform: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentActiveTransform',
            label: __('Active Motion', '5d-powers-for-divi'), description: __('Optionally lift or scale the active control.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 800, render: true,
            visible: ({ attrs }) => usesContentActiveStyle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              none: { label: __('None', '5d-powers-for-divi') }, lift: { label: __('Lift Up', '5d-powers-for-divi') }, scale: { label: __('Scale Up', '5d-powers-for-divi') },
              'lift-scale': { label: __('Lift + Scale', '5d-powers-for-divi') },
            } } },
          },
          contentActiveTransition: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'contentActiveTransition',
            label: __('Active Transition Duration (ms)', '5d-powers-for-divi'), description: __('Allowed range: 0–2000 milliseconds.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 810, render: true,
            visible: ({ attrs }) => usesContentActiveStyle(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '180' } },
          },
          motion3dEnabled: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dEnabled',
            label: __('3D Motion', '5d-powers-for-divi'),
            description: __('Add pointer-responsive motion to this native Divi element. Reduced-motion and touch visitors automatically receive the static design.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 820, render: true, features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          motion3dRole: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dRole',
            label: __('3D Motion Role', '5d-powers-for-divi'),
            description: __('Use Scene for the moving container. Use Layer on child elements inside a Layered Depth scene.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 830, render: true,
            visible: ({ attrs }) => isMotion3dEnabled(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { defaultValue: 'scene', options: {
              scene: { label: __('3D Scene', '5d-powers-for-divi') }, layer: { label: __('3D Layer', '5d-powers-for-divi') },
            } } },
          },
          motion3dPreset: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dPreset',
            label: __('3D Style', '5d-powers-for-divi'),
            description: __('Choose a balanced starting style. Gentle Hero is the recommended default for interactive sections.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 840, render: true,
            visible: ({ attrs }) => isMotion3dScene(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { defaultValue: 'gentle-hero', options: {
              'gentle-hero': { label: __('Gentle Hero (Recommended)', '5d-powers-for-divi') },
              'interactive-card': { label: __('Interactive Card', '5d-powers-for-divi') },
              'product-spotlight': { label: __('Product Spotlight', '5d-powers-for-divi') },
              'ambient-viewport': { label: __('Ambient Viewport', '5d-powers-for-divi') },
            } } },
          },
          motion3dAdvanced: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dAdvanced',
            label: __('Advanced Customization', '5d-powers-for-divi'),
            description: __('Reveal the technical controls and override the selected style.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 845, render: true,
            visible: ({ attrs }) => isMotion3dScene(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle', props: { defaultValue: 'off' } },
          },
          motion3dMode: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dMode',
            label: __('Motion Mode', '5d-powers-for-divi'),
            description: __('Choose local tilt, whole-viewport response, or local tilt with independently raised child layers.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 850, render: true,
            visible: ({ attrs }) => usesAdvancedMotion3d(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { defaultValue: 'preset', options: {
              preset: { label: __('Use Selected Style', '5d-powers-for-divi') }, surface: { label: __('Surface Tilt', '5d-powers-for-divi') }, viewport: { label: __('Viewport Follow', '5d-powers-for-divi') }, layered: { label: __('Layered Depth', '5d-powers-for-divi') },
            } } },
          },
          motion3dTarget: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dTarget',
            label: __('Moving Target', '5d-powers-for-divi'),
            description: __('Keep this element stationary as the pointer driver and move its first direct child. This is recommended for clickable hero content.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 851, render: true,
            visible: ({ attrs }) => usesAdvancedMotion3d(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { defaultValue: 'preset', options: {
              preset: { label: __('Use Selected Style', '5d-powers-for-divi') },
              'first-child': { label: __('First Child (Recommended)', '5d-powers-for-divi') },
              self: { label: __('This Element (Legacy)', '5d-powers-for-divi') },
            } } },
          },
          motion3dMaxX: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dMaxX',
            label: __('Maximum X Tilt (deg)', '5d-powers-for-divi'), description: __('Allowed range: 0–30 degrees.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 860, render: true,
            visible: ({ attrs }) => usesAdvancedMotion3d(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Use selected style', '5d-powers-for-divi') } },
          },
          motion3dMaxY: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dMaxY',
            label: __('Maximum Y Tilt (deg)', '5d-powers-for-divi'), description: __('Allowed range: 0–30 degrees.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 861, render: true,
            visible: ({ attrs }) => usesAdvancedMotion3d(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Use selected style', '5d-powers-for-divi') } },
          },
          motion3dPerspective: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dPerspective',
            label: __('Perspective (px)', '5d-powers-for-divi'), description: __('Allowed range: 300–2400. Lower values are more dramatic.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 862, render: true,
            visible: ({ attrs }) => usesAdvancedMotion3d(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Use selected style', '5d-powers-for-divi') } },
          },
          motion3dSmoothing: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dSmoothing',
            label: __('Smoothing (ms)', '5d-powers-for-divi'), description: __('Allowed range: 0–1000. The default 220 gives layered hero elements a polished response.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 863, render: true,
            visible: ({ attrs }) => usesAdvancedMotion3d(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Use selected style', '5d-powers-for-divi') } },
          },
          motion3dReverse: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dReverse',
            label: __('Reverse Direction', '5d-powers-for-divi'), description: __('Invert the tilt response.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 864, render: true,
            visible: ({ attrs }) => usesAdvancedMotion3d(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { defaultValue: 'preset', options: {
              preset: { label: __('Use Selected Style', '5d-powers-for-divi') }, on: { label: __('On', '5d-powers-for-divi') }, off: { label: __('Off', '5d-powers-for-divi') },
            } } },
          },
          motion3dScale: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dScale',
            label: __('Active Scale', '5d-powers-for-divi'), description: __('Allowed range: 1–1.2. The default 1 keeps interactive elements stable.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 865, render: true,
            visible: ({ attrs }) => usesAdvancedMotion3d(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Use selected style', '5d-powers-for-divi') } },
          },
          motion3dGlare: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dGlare',
            label: __('Glare Highlight', '5d-powers-for-divi'), description: __('Add a subtle pointer-tracking light reflection.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 866, render: true,
            visible: ({ attrs }) => usesAdvancedMotion3d(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { defaultValue: 'preset', options: {
              preset: { label: __('Use Selected Style', '5d-powers-for-divi') }, on: { label: __('On', '5d-powers-for-divi') }, off: { label: __('Off', '5d-powers-for-divi') },
            } } },
          },
          motion3dGlareMax: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dGlareMax',
            label: __('Maximum Glare Opacity', '5d-powers-for-divi'), description: __('Allowed range: 0–0.6. Try 0.12 for a restrained highlight.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 867, render: true,
            visible: ({ attrs }) => motion3dUsesGlare(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Use selected style', '5d-powers-for-divi') } },
          },
          motion3dDepth: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dDepth',
            label: __('Layer Depth (px)', '5d-powers-for-divi'), description: __('Allowed range: -300–300 pixels.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 868, render: true,
            visible: ({ attrs }) => isMotion3dLayer(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { defaultValue: '60', placeholder: '60' } },
          },
          motion3dReset: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'motion3dReset',
            label: __('Reset When Pointer Leaves', '5d-powers-for-divi'), description: __('Return the scene to its resting position.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 869, render: true,
            visible: ({ attrs }) => usesAdvancedMotion3d(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { defaultValue: 'preset', options: {
              preset: { label: __('Use Selected Style', '5d-powers-for-divi') }, on: { label: __('On', '5d-powers-for-divi') }, off: { label: __('Off', '5d-powers-for-divi') },
            } } },
          },
          mediaScrollerEnabled: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'mediaScrollerEnabled',
            label: __('Logo & Image Scroller', '5d-powers-for-divi'), description: __('Continuously scroll the direct child Rows, Columns, or Modules inside this element. Design the items normally with Divi.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 900, render: true, features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          mediaScrollerDirection: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'mediaScrollerDirection',
            label: __('Scroll Direction', '5d-powers-for-divi'), description: __('Choose the continuous movement direction.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 910, render: true,
            visible: ({ attrs }) => isMediaScroller(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              left: { label: __('Move Left', '5d-powers-for-divi') }, right: { label: __('Move Right', '5d-powers-for-divi') },
            } } },
          },
          mediaScrollerDuration: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'mediaScrollerDuration',
            label: __('Loop Duration (seconds)', '5d-powers-for-divi'), description: __('Allowed range: 5–300. Higher values move more slowly.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 920, render: true,
            visible: ({ attrs }) => isMediaScroller(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '30' } },
          },
          mediaScrollerGap: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'mediaScrollerGap',
            label: __('Item Gap (px)', '5d-powers-for-divi'), description: __('Allowed range: 0–240 pixels.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 930, render: true,
            visible: ({ attrs }) => isMediaScroller(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: '24' } },
          },
          mediaScrollerPauseHover: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'mediaScrollerPauseHover',
            label: __('Pause on Hover', '5d-powers-for-divi'), description: __('Pause while the pointer is over the scroller.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 940, render: true,
            visible: ({ attrs }) => isMediaScroller(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          mediaScrollerPauseFocus: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'mediaScrollerPauseFocus',
            label: __('Pause for Keyboard Focus', '5d-powers-for-divi'), description: __('Pause when a link or control inside receives keyboard focus.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 950, render: true,
            visible: ({ attrs }) => isMediaScroller(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          mediaScrollerReducedMotion: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'mediaScrollerReducedMotion',
            label: __('Reduced Motion Experience', '5d-powers-for-divi'), description: __('Replace automatic motion with a static row or manual horizontal scrolling.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 960, render: true,
            visible: ({ attrs }) => isMediaScroller(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/select', props: { options: {
              static: { label: __('Static Row', '5d-powers-for-divi') }, manual: { label: __('Manual Horizontal Scroll', '5d-powers-for-divi') },
            } } },
          },
          mediaScrollerLabel: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'mediaScrollerLabel',
            label: __('Accessible Region Label', '5d-powers-for-divi'), description: __('Example: Customer logos or Featured testimonials.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 970, render: true,
            visible: ({ attrs }) => isMediaScroller(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Customer logos', '5d-powers-for-divi') } },
          },
          mailchimpTagsEnabled: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'mailchimpTagsEnabled',
            label: __('Mailchimp Tags', '5d-powers-for-divi'), description: __('For this native Email Optin, apply Mailchimp tags after Divi subscribes or updates the contact. The selected Email Account must be a Mailchimp account.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 980, render: true,
            visible: ({ attrs }) => isEmailOptin(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/toggle' },
          },
          ...getMailchimpTagFields(),
          ...(isTextModule(moduleName) ? {
            gradient: textAccentField('gradient', __('Text Gradient', '5d-powers-for-divi'), 'common-css-gradient', 1110, { hasPreview: true }),
            accentUnderlineStyle: textAccentField('accentUnderlineStyle', __('Underline Style', '5d-powers-for-divi'), 'select', 1120, { options: {
              brush: { label: __('Brush Swash', '5d-powers-for-divi') },
              swoosh: { label: __('Sweeping Tail', '5d-powers-for-divi') },
              double: { label: __('Offset Double', '5d-powers-for-divi') },
              wave: { label: __('Wavy', '5d-powers-for-divi') },
              zigzag: { label: __('Zigzag', '5d-powers-for-divi') },
              dashed: { label: __('Paint Dashes', '5d-powers-for-divi') },
              block: { label: __('Solid Band', '5d-powers-for-divi') },
            } }),
            accentUnderlineColor: textAccentField('accentUnderlineColor', __('Underline Color', '5d-powers-for-divi'), 'color-picker', 1130, { defaultValue: '#a500ff' }),
            accentUnderlineSize: textAccentField('accentUnderlineSize', __('Underline Thickness (px)', '5d-powers-for-divi'), 'range', 1140, accentRange(4, 1, 120, 'px')),
            accentUnderlineOffset: textAccentField('accentUnderlineOffset', __('Underline Offset (px)', '5d-powers-for-divi'), 'range', 1150, accentRange(0, -16, 16, 'px')),
            accentMarkerStyle: textAccentField('accentMarkerStyle', __('Marker Style', '5d-powers-for-divi'), 'select', 1160, { options: {
              brush: { label: __('Brush', '5d-powers-for-divi') },
              clean: { label: __('Straight', '5d-powers-for-divi') },
              'dry-brush': { label: __('Dry Brush', '5d-powers-for-divi') },
              'double-pass': { label: __('Double Pass', '5d-powers-for-divi') },
            } }),
            accentMarkerColor: textAccentField('accentMarkerColor', __('Marker Color', '5d-powers-for-divi'), 'color-picker', 1170, { defaultValue: '#ffd54a' }),
            accentMarkerOpacity: textAccentField('accentMarkerOpacity', __('Marker Opacity (%)', '5d-powers-for-divi'), 'range', 1180, accentRange(55, 0, 100, '%')),
            accentMarkerHeight: textAccentField('accentMarkerHeight', __('Marker Height (%)', '5d-powers-for-divi'), 'range', 1190, accentRange(65, 5, 100, '%')),
            accentMarkerOffset: textAccentField('accentMarkerOffset', __('Marker Vertical Position (%)', '5d-powers-for-divi'), 'range', 1200, accentRange(10, 0, 100, '%')),
            accentOutlineColor: textAccentField('accentOutlineColor', __('Outline Color', '5d-powers-for-divi'), 'color-picker', 1210, { defaultValue: '#a500ff' }),
            accentOutlineWidth: textAccentField('accentOutlineWidth', __('Outline Width (px)', '5d-powers-for-divi'), 'range', 1220, accentRange(1, 0.25, 8, 'px', 0.25)),
            accentCircleColor: textAccentField('accentCircleColor', __('Circle Color', '5d-powers-for-divi'), 'color-picker', 1230, { defaultValue: '#ff4c70' }),
            accentCircleWidth: textAccentField('accentCircleWidth', __('Circle Stroke Weight', '5d-powers-for-divi'), 'range', 1240, accentRange(2, 0.5, 5, 'px', 0.5)),
            accentCirclePadding: textAccentField('accentCirclePadding', __('Circle Padding (px)', '5d-powers-for-divi'), 'range', 1250, accentRange(4, 0, 16, 'px')),
            accentOutlineTransparent: textAccentField('accentOutlineTransparent', __('Outline Transparent Fill', '5d-powers-for-divi'), 'toggle', 1225),
            accentUnderlineRotate: textAccentField('accentUnderlineRotate', __('Underline Rotation', '5d-powers-for-divi'), 'range', 1151, accentRange(0, -25, 25, 'deg')),
            accentUnderlineScale: textAccentField('accentUnderlineScale', __('Underline Scale', '5d-powers-for-divi'), 'range', 1152, accentRange(100, 65, 145, '%')),
            accentUnderlinePlacement: textAccentField('accentUnderlinePlacement', __('Layer Position', '5d-powers-for-divi'), 'select', 1153, { options: accentPlacement, defaultValue: 'front' }),
            accentMarkerRotate: textAccentField('accentMarkerRotate', __('Marker Rotation', '5d-powers-for-divi'), 'range', 1201, accentRange(0, -25, 25, 'deg')),
            accentMarkerScale: textAccentField('accentMarkerScale', __('Marker Scale', '5d-powers-for-divi'), 'range', 1202, accentRange(100, 65, 145, '%')),
            accentMarkerPlacement: textAccentField('accentMarkerPlacement', __('Layer Position', '5d-powers-for-divi'), 'select', 1203, { options: accentPlacement, defaultValue: 'behind' }),
            accentCircleRotate: textAccentField('accentCircleRotate', __('Circle Rotation', '5d-powers-for-divi'), 'range', 1251, accentRange(0, -25, 25, 'deg')),
            accentCircleScale: textAccentField('accentCircleScale', __('Circle Scale', '5d-powers-for-divi'), 'range', 1252, accentRange(150, 65, 200, '%')),
            accentCirclePlacement: textAccentField('accentCirclePlacement', __('Layer Position', '5d-powers-for-divi'), 'select', 1253, { options: accentPlacement, defaultValue: 'front' }),
          } : {}),
          mailchimpTags: {
            attrName: 'diviPowersDismissible.innerContent', subName: 'mailchimpTags',
            label: __('Manual Tags (Advanced)', '5d-powers-for-divi'), description: __('Optional fallback for a brand-new tag that is not yet in the dropdown, or for an older beta.35 module. Separate multiple tag names or numeric Mailchimp embed IDs with commas.', '5d-powers-for-divi'),
            groupSlug: 'diviPowers', priority: 1060, render: true,
            visible: ({ attrs }) => usesMailchimpTags(attrs), features: fieldFeatures,
            component: { type: 'field', name: 'divi/text', props: { placeholder: __('Only if the tag is not listed above', '5d-powers-for-divi') } },
          },
        },
      },
    },
  });

  const getCustomSettingsFields = (moduleName) => {
    const definition = getAttributeDefinition(moduleName);
    return definition?.settings?.innerContent?.items || {};
  };

  const getDiviPowersGroup = (existingGroup = {}, includeFields = false, moduleName) => {
    const existingComponent = existingGroup?.component || {};
    const existingProps = existingComponent?.props || {};

    return {
      ...existingGroup,
      panel: 'advanced',
      priority: 95,
      groupName: 'diviPowers',
      multiElements: true,
      component: {
        ...existingComponent,
        name: 'divi/composite',
        props: {
          ...existingProps,
          groupLabel: __('5D Powers for Divi', '5d-powers-for-divi'),
          collapsible: true,
          initialOpen: false,
          ...(includeFields
            ? {
                fields: {
                  ...(existingProps.fields || {}),
                  ...Object.fromEntries(Object.entries(getCustomSettingsFields(moduleName)).filter(([, field]) => field.groupSlug === 'diviPowers')),
                },
              }
            : {}),
        },
      },
    };
  };

  hooks.addFilter('diviPowers.textAccentFields', namespace, () => Object.fromEntries(
    Object.entries(getCustomSettingsFields('divi/text')).filter(([, field]) => field.groupSlug === 'dpAccents')
  ));

  const withDiviPowersGroup = (groups) => ({
    ...(groups || {}),
    diviPowers: getDiviPowersGroup(groups?.diviPowers, false),
  });

  const withDiviPowersCustomSettingsGroup = (groups, context) => ({
    ...(groups || {}),
    diviPowers: getDiviPowersGroup(groups?.diviPowers, true, context?.moduleName),
  });

  const withDiviPowersAttribute = (attributes, module) => ({
    ...(attributes || {}),
    diviPowersDismissible: getAttributeDefinition(module?.name),
  });

  hooks.addFilter('divi.moduleLibrary.moduleSettings.groups', namespace, withDiviPowersGroup);
  hooks.addFilter('divi.moduleGroups.groups', namespace, withDiviPowersCustomSettingsGroup);
  hooks.addFilter('divi.moduleLibrary.moduleAttributes', namespace, withDiviPowersAttribute);

  specialModuleHooks.forEach((moduleHook) => {
    hooks.addFilter(
      `divi.moduleLibrary.moduleSettings.groups.${moduleHook}`,
      `${namespace}-${moduleHook}-groups`,
      withDiviPowersGroup
    );
    hooks.addFilter(
      `divi.moduleLibrary.moduleAttributes.${moduleHook}`,
      `${namespace}-${moduleHook}-attributes`,
      withDiviPowersAttribute
    );
  });

  function textAccentConfig(settings) {
    const config = Object.fromEntries(Object.entries(settings).filter(
      ([key, value]) => key !== 'accentTabs' && /^accent[A-Z]/.test(key) && ['string', 'number'].includes(typeof value)
    ));
    if (settings.gradient || settings.textAccentsEnabled !== 'on') {
      const gradient = typeof settings.gradient === 'string' || Array.isArray(settings.gradient)
        ? { stops: settings.gradient } : settings.gradient;
      const styleLibrary = window.divi?.styleLibrary;
      const normalized = { direction: '180deg', directionRadial: 'center', length: '100%', type: 'linear',
        ...styleLibrary?.backgroundDefaultAttr?.gradient, ...gradient };
      if (Array.isArray(gradient?.stops)) {
        normalized.stops = gradient.stops.map((stop) => ({
          ...stop, position: String(stop.position).trim().replace(/[a-z%]+$/i, ''),
        }));
      }
      config.accentTextGradient = !gradient || gradient.enabled === 'off' ? ''
        : styleLibrary?.gradientBackgroundStyleDeclaration?.(normalized) || '';
    }
    return config;
  }

  const renderDividerPreview = (wrapper, params) => {
    if (!dividerShapes.length || !wrapper?.props) return wrapper;
    const settings = getValue(params?.attrs);
    const config = {};
    for (const edge of ['top', 'bottom']) {
      const prefix = 'divider' + edge[0].toUpperCase() + edge.slice(1);
      if (!dividerShapes.includes(settings[prefix + 'Shape'])) continue;
      config[edge] = Object.fromEntries(['Shape', 'Color', 'Width', 'Height', 'Offset', 'Flip'].map(
        (key) => [key.toLowerCase(), settings[prefix + key]]
      ));
    }
    if (!Object.keys(config).length) return wrapper;
    const marker = { 'data-dp-dividers': JSON.stringify(config) };
    return element.cloneElement(wrapper, typeof wrapper.type === 'string'
      ? marker
      : { htmlAttrs: { ...wrapper.props.htmlAttrs, ...marker } });
  };

  hooks.addFilter('divi.module.wrapper.render', `${namespace}-custom-dividers`, renderDividerPreview);
  specialModuleHooks.forEach((moduleHook) => {
    hooks.addFilter(`divi.module.wrapper.render.${moduleHook}`, `${namespace}-custom-dividers`, renderDividerPreview);
  });

  hooks.addFilter('divi.module.wrapper.render', `${namespace}-text-accents`, (wrapper, params) => {
    if (window.diviPowersTextAccents !== true
        || !wrapper?.props || !(isTextModule(params?.name)
          || /(?:^|\s)et_pb_text(?:\s|$)/.test(wrapper.props.classname || wrapper.props.className || ''))) return wrapper;

    const settings = getValue(params.attrs);
    const config = textAccentConfig(settings);
    const responsive = params.attrs?.diviPowersDismissible?.innerContent;
    ['tablet', 'phone'].forEach((device) => {
      const overrides = responsive?.[device]?.value;
      if (!overrides || typeof overrides !== 'object') return;
      const inherited = device === 'phone' ? responsive.tablet?.value : {};
      config[device] = textAccentConfig({ ...settings, ...inherited, ...overrides });
    });
    const marker = { 'data-dp-text-accents': JSON.stringify(config) };
    // Divi wraps the DOM element in a component that forwards htmlAttrs.
    // A top-level data prop on that component never reaches the canvas.
    return element.cloneElement(wrapper, typeof wrapper.type === 'string'
      ? marker
      : { htmlAttrs: { ...wrapper.props.htmlAttrs, ...marker } });
  });

  // Keep the exact v0.1.2 Dismissible preview. Trigger & Target does not modify
  // the builder canvas at all.
  const renderDismissiblePreview = (moduleWrapper, params) => {
    const attrs = params?.attrs || {};

    if (
      !isDismissible(attrs)
      || !moduleWrapper?.props
      || '1' === moduleWrapper.props['data-divi-powers-dismissible']
    ) {
      return moduleWrapper;
    }

    const value = getValue(attrs);
    const position = normalizePosition(value.position || 'top-right');
    const label = value.label || __('Dismiss this element', '5d-powers-for-divi');
    const children = element.Children.toArray(moduleWrapper.props.children);

    const previewButton = element.createElement(
      'button',
      {
        key: 'divi-powers-dismiss-preview',
        type: 'button',
        className: `divi-powers-dismiss-button divi-powers-dismiss-button--${position}`,
        'aria-label': label,
        title: __('Dismiss button preview — disabled while editing', '5d-powers-for-divi'),
        onClick: (event) => {
          event.preventDefault();
          event.stopPropagation();
        },
      },
      element.createElement('span', { 'aria-hidden': true }, '×')
    );

    const rawClassName = moduleWrapper.props.className;
    const currentClassName = (Array.isArray(rawClassName) ? rawClassName.join(' ') : String(rawClassName || ''))
      .replace(/\bdivi-powers-dismissible--builder-fallback(?:--top-left)?\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    return element.cloneElement(
      moduleWrapper,
      {
        className: `${currentClassName} divi-powers-dismissible divi-powers-dismissible--builder`.trim(),
        'data-divi-powers-dismissible': '1',
      },
      [...children, previewButton]
    );
  };

  hooks.addFilter('divi.module.wrapper.render', namespace, renderDismissiblePreview);

  specialModuleHooks.forEach((moduleHook) => {
    hooks.addFilter(
      `divi.module.wrapper.render.${moduleHook}`,
      `${namespace}-${moduleHook}-wrapper`,
      renderDismissiblePreview
    );
  });

  const motion3dPresets = {
    'gentle-hero': { mode: 'layered', target: 'first-child', maxX: 3, maxY: 5, perspective: 1400, smoothing: 220, reverse: 'on', scale: 1, glare: 'off', glareMax: 0.10, reset: 'on' },
    'interactive-card': { mode: 'surface', target: 'first-child', maxX: 7, maxY: 9, perspective: 900, smoothing: 140, reverse: 'on', scale: 1.02, glare: 'on', glareMax: 0.18, reset: 'on' },
    'product-spotlight': { mode: 'layered', target: 'first-child', maxX: 5, maxY: 8, perspective: 1100, smoothing: 180, reverse: 'on', scale: 1.01, glare: 'on', glareMax: 0.12, reset: 'on' },
    'ambient-viewport': { mode: 'viewport', target: 'first-child', maxX: 2, maxY: 4, perspective: 1600, smoothing: 300, reverse: 'on', scale: 1, glare: 'off', glareMax: 0.10, reset: 'on' },
  };
  const motion3dLegacyKeys = [
    'motion3dMode', 'motion3dTarget', 'motion3dMaxX', 'motion3dMaxY',
    'motion3dPerspective', 'motion3dSmoothing', 'motion3dReverse',
    'motion3dScale', 'motion3dGlare', 'motion3dGlareMax', 'motion3dReset',
  ];
  const motion3dNumber = (value, fallback, min, max) => {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
  };
  const getMotion3dPreviewConfig = (attrs) => {
    const value = getValue(attrs);
    const role = 'layer' === value.motion3dRole ? 'layer' : 'scene';
    const preset = motion3dPresets[value.motion3dPreset] ? value.motion3dPreset : 'gentle-hero';
    const defaults = motion3dPresets[preset];
    const legacyAdvanced = !value.motion3dPreset
      && motion3dLegacyKeys.some((key) => Object.prototype.hasOwnProperty.call(value, key));
    const advanced = 'on' === value.motion3dAdvanced
      || (!Object.prototype.hasOwnProperty.call(value, 'motion3dAdvanced') && legacyAdvanced);
    const hasOverride = (key) => advanced
      && Object.prototype.hasOwnProperty.call(value, key)
      && '' !== String(value[key]).trim()
      && 'preset' !== value[key];
    const choice = (key, allowed, fallback) => hasOverride(key) && allowed.includes(value[key])
      ? value[key]
      : fallback;

    return {
      role,
      preset,
      mode: choice('motion3dMode', ['surface', 'viewport', 'layered'], defaults.mode),
      target: choice('motion3dTarget', ['first-child', 'self'], defaults.target),
      maxX: motion3dNumber(hasOverride('motion3dMaxX') ? value.motion3dMaxX : null, defaults.maxX, 0, 30),
      maxY: motion3dNumber(hasOverride('motion3dMaxY') ? value.motion3dMaxY : null, defaults.maxY, 0, 30),
      perspective: motion3dNumber(hasOverride('motion3dPerspective') ? value.motion3dPerspective : null, defaults.perspective, 300, 2400),
      smoothing: motion3dNumber(hasOverride('motion3dSmoothing') ? value.motion3dSmoothing : null, defaults.smoothing, 0, 1000),
      reverse: choice('motion3dReverse', ['on', 'off'], defaults.reverse),
      scale: motion3dNumber(hasOverride('motion3dScale') ? value.motion3dScale : null, defaults.scale, 1, 1.2),
      glare: choice('motion3dGlare', ['on', 'off'], defaults.glare),
      glareMax: motion3dNumber(hasOverride('motion3dGlareMax') ? value.motion3dGlareMax : null, defaults.glareMax, 0, 0.6),
      depth: motion3dNumber(value.motion3dDepth, 60, -300, 300),
      reset: choice('motion3dReset', ['on', 'off'], defaults.reset),
    };
  };

  const getMotion3dPreviewDocuments = () => {
    const documents = new Set([document]);
    for (const candidate of [window.parent, window.top]) {
      try {
        if (candidate?.document) documents.add(candidate.document);
      } catch (error) {
        // Cross-origin windows are intentionally ignored.
      }
    }
    [...documents].forEach((candidateDocument) => {
      candidateDocument.querySelectorAll('iframe').forEach((frame) => {
        try {
          if (frame.contentDocument) documents.add(frame.contentDocument);
        } catch (error) {
          // Cross-origin frames are intentionally ignored.
        }
      });
    });
    return documents;
  };

  const getMotion3dPreviewWindows = () => {
    const windows = new Set();
    getMotion3dPreviewDocuments().forEach((candidateDocument) => {
      if (candidateDocument.defaultView) windows.add(candidateDocument.defaultView);
    });
    return windows;
  };

  /**
   * Divi's edit overlay and its rendered canvas can live in different nested
   * windows. Convert a pointer position from the window that received it into
   * the coordinate space used by the scene's document.
   */
  const translateMotion3dPointer = (sourceWindow, targetWindow, clientX, clientY) => {
    if (!sourceWindow || !targetWindow || sourceWindow === targetWindow) {
      return { x: clientX, y: clientY };
    }

    try {
      const sourcePoints = new Map();
      let currentWindow = sourceWindow;
      let x = clientX;
      let y = clientY;
      sourcePoints.set(currentWindow, { x, y });

      while (currentWindow.parent && currentWindow.parent !== currentWindow) {
        const frame = currentWindow.frameElement;
        if (!frame) break;
        const rect = frame.getBoundingClientRect();
        const width = currentWindow.innerWidth || rect.width || 1;
        const height = currentWindow.innerHeight || rect.height || 1;
        x = rect.left + (x * rect.width / width);
        y = rect.top + (y * rect.height / height);
        currentWindow = currentWindow.parent;
        sourcePoints.set(currentWindow, { x, y });
      }

      const targetChain = [];
      currentWindow = targetWindow;
      while (!sourcePoints.has(currentWindow)) {
        const frame = currentWindow.frameElement;
        if (!frame || !currentWindow.parent || currentWindow.parent === currentWindow) return null;
        targetChain.push(currentWindow);
        currentWindow = currentWindow.parent;
      }

      ({ x, y } = sourcePoints.get(currentWindow));
      targetChain.reverse().forEach((childWindow) => {
        const frame = childWindow.frameElement;
        const rect = frame.getBoundingClientRect();
        x = (x - rect.left) * ((childWindow.innerWidth || rect.width || 1) / (rect.width || 1));
        y = (y - rect.top) * ((childWindow.innerHeight || rect.height || 1) / (rect.height || 1));
      });

      return { x, y };
    } catch (error) {
      return null;
    }
  };

  const restoreStyleProperty = (node, property, snapshot) => {
    if (snapshot.value) {
      node.style.setProperty(property, snapshot.value, snapshot.priority);
    } else {
      node.style.removeProperty(property);
    }
  };

  const snapshotStyleProperty = (node, property) => ({
    value: node.style.getPropertyValue(property),
    priority: node.style.getPropertyPriority(property),
  });

  const motion3dPreviewInstances = new Map();
  const motion3dPreviewSceneSelector = '[data-divi-powers-motion-3d="scene"]';
  const motion3dPreviewLayerSelector = '[data-divi-powers-motion-3d="layer"]';
  const motion3dPreviewSelector = '[data-divi-powers-motion-preview-bound="1"][data-divi-powers-motion-3d="scene"]';
  const isAmbiguousMotion3dPreviewTarget = (scene, target) => target !== scene
    && ['scene', 'layer'].includes(target.getAttribute('data-divi-powers-motion-3d'));
  const createMotion3dPreviewStyles = (node) => ({ node, native: new Map(), applied: new Map() });
  const setMotion3dPreviewStyle = (record, property, value, priority = 'important') => {
    if (!record.native.has(property)) record.native.set(property, snapshotStyleProperty(record.node, property));
    const previous = record.applied.get(property);
    if (previous?.input === value && previous.inputPriority === priority) {
      if (
        record.node.style.getPropertyValue(property) !== previous.value
        || record.node.style.getPropertyPriority(property) !== previous.priority
      ) restoreStyleProperty(record.node, property, previous);
      return;
    }
    record.node.style.setProperty(property, value, priority);
    record.applied.set(property, { ...snapshotStyleProperty(record.node, property), input: value, inputPriority: priority });
  };
  const restoreMotion3dPreviewStyles = (record) => {
    record.native.forEach((snapshot, property) => restoreStyleProperty(record.node, property, snapshot));
  };
  const getMotion3dDomConfig = (scene) => ({
    mode: scene.dataset.diviPowersMotionMode || 'layered',
    target: scene.dataset.diviPowersMotionTarget || 'first-child',
    maxX: motion3dNumber(scene.dataset.diviPowersMotionMaxX, 3, 0, 30),
    maxY: motion3dNumber(scene.dataset.diviPowersMotionMaxY, 5, 0, 30),
    perspective: motion3dNumber(scene.dataset.diviPowersMotionPerspective, 1400, 300, 2400),
    smoothing: motion3dNumber(scene.dataset.diviPowersMotionSmoothing, 220, 0, 1000),
    reverse: scene.dataset.diviPowersMotionReverse || 'on',
    scale: motion3dNumber(scene.dataset.diviPowersMotionScale, 1, 1, 1.2),
    reset: scene.dataset.diviPowersMotionReset || 'on',
    glare: 'on' === scene.dataset.diviPowersMotionGlare,
    glareMax: motion3dNumber(scene.dataset.diviPowersMotionGlareMax, 0.1, 0, 0.6),
  });
  const getMotion3dDomSignature = (scene) => [
    scene.dataset.diviPowersMotionMode,
    scene.dataset.diviPowersMotionTarget,
    scene.dataset.diviPowersMotionMaxX,
    scene.dataset.diviPowersMotionMaxY,
    scene.dataset.diviPowersMotionPerspective,
    scene.dataset.diviPowersMotionSmoothing,
    scene.dataset.diviPowersMotionReverse,
    scene.dataset.diviPowersMotionScale,
    scene.dataset.diviPowersMotionReset,
    scene.dataset.diviPowersMotionGlare,
    scene.dataset.diviPowersMotionGlareMax,
  ].join('|');

  const releaseMotion3dPreview = (scene) => {
    const instance = motion3dPreviewInstances.get(scene);
    if (!instance) return;
    instance.pointerListeners.forEach(({ sourceWindow, listener }) => {
      sourceWindow.removeEventListener('pointermove', listener);
    });
    instance.ownerWindow.removeEventListener('blur', instance.reset);
    instance.reduceMotion.removeEventListener('change', instance.onPreferenceChange);
    instance.cleanupPreviewExtras();
    delete scene.dataset.diviPowersMotionPreviewActive;
    restoreStyleProperty(scene, 'perspective', instance.styles.scenePerspective);
    restoreStyleProperty(scene, 'transform-style', instance.styles.sceneTransformStyle);
    restoreStyleProperty(instance.target, 'transform', instance.styles.targetTransform);
    restoreStyleProperty(instance.target, 'transform-style', instance.styles.targetTransformStyle);
    restoreStyleProperty(instance.target, 'transition', instance.styles.targetTransition);
    restoreStyleProperty(instance.target, 'will-change', instance.styles.targetWillChange);
    if (instance.positionOwned) restoreStyleProperty(instance.target, 'position', instance.styles.targetPosition);
    motion3dPreviewInstances.delete(scene);
  };

  const bindMotion3dPreview = (scene) => {
    const signature = getMotion3dDomSignature(scene);
    const current = motion3dPreviewInstances.get(scene);
    const config = getMotion3dDomConfig(scene);
    const children = Array.from(scene.children).filter((child) =>
      !['SCRIPT', 'STYLE', 'TEMPLATE'].includes(child.tagName)
      && !child.classList.contains('divi-powers-motion-3d-glare')
      && !child.classList.contains('et-vb-ui')
    );
    const target = 'self' === config.target
      ? scene
      : (children.find((child) => child.matches('.et_pb_row, [class*="et_pb_row"]')) || children[0] || scene);
    // One node cannot be both the driver and an independently owned Scene/Layer.
    // The supported first-child arrangement uses an ordinary moving container.
    if (isAmbiguousMotion3dPreviewTarget(scene, target)) {
      if (current) releaseMotion3dPreview(scene);
      return;
    }
    if (
      current?.signature === signature
      && current.target === target
      && current.target.isConnected
      && (current.target === scene || scene.contains(current.target))
    ) {
      current.repairPreviewStyles();
      return;
    }
    if (current) releaseMotion3dPreview(scene);

    const ownerWindow = scene.ownerDocument.defaultView || window;
    const reduceMotion = ownerWindow.matchMedia('(prefers-reduced-motion: reduce)');
    const styles = {
      scenePerspective: snapshotStyleProperty(scene, 'perspective'),
      sceneTransformStyle: snapshotStyleProperty(scene, 'transform-style'),
      targetTransform: snapshotStyleProperty(target, 'transform'),
      targetTransformStyle: snapshotStyleProperty(target, 'transform-style'),
      targetTransition: snapshotStyleProperty(target, 'transition'),
      targetWillChange: snapshotStyleProperty(target, 'will-change'),
      targetPosition: snapshotStyleProperty(target, 'position'),
    };
    const computedTargetStyle = ownerWindow.getComputedStyle(target);
    const computedTransform = computedTargetStyle.transform;
    const baseTransform = computedTransform && 'none' !== computedTransform ? computedTransform : 'translateZ(0)';
    const reverse = 'off' === config.reverse ? 1 : -1;
    let pointerInside = false;
    let glarePoint = { x: 0, y: 0 };

    scene.style.setProperty('perspective', `${config.perspective}px`, 'important');
    scene.style.setProperty('transform-style', 'preserve-3d', 'important');
    target.style.setProperty('transform-style', 'preserve-3d', 'important');
    target.style.setProperty('will-change', 'transform');
    target.style.setProperty('transition', `transform ${Math.max(40, Math.min(500, config.smoothing))}ms cubic-bezier(.2,.8,.2,1)`, 'important');
    const positionOwned = config.glare && (!computedTargetStyle.position || 'static' === computedTargetStyle.position);
    if (positionOwned) target.style.setProperty('position', 'relative', 'important');

    const layers = new Map();
    const ownsLayer = (layer) => 'layered' === config.mode
      && layer.getAttribute('data-divi-powers-motion-3d') === 'layer'
      && layer.closest(motion3dPreviewSceneSelector) === scene;
    const pruneLayers = () => {
      layers.forEach((record, layer) => {
        if (!layer.isConnected || !ownsLayer(layer)) {
          restoreMotion3dPreviewStyles(record.styles);
          layers.delete(layer);
        }
      });
    };
    const syncLayers = () => {
      pruneLayers();
      if ('layered' !== config.mode) return;
      scene.querySelectorAll(motion3dPreviewLayerSelector).forEach((layer) => {
        if (!ownsLayer(layer)) return;
        let record = layers.get(layer);
        if (!record) {
          // Exclude any pre-existing frontend class's default depth from the base.
          const hadClass = layer.classList.contains('divi-powers-motion-3d-layer');
          if (hadClass) layer.classList.remove('divi-powers-motion-3d-layer');
          let nativeTransform;
          try { nativeTransform = ownerWindow.getComputedStyle(layer).transform; }
          finally { if (hadClass) layer.classList.add('divi-powers-motion-3d-layer'); }
          record = { styles: createMotion3dPreviewStyles(layer), base: nativeTransform && 'none' !== nativeTransform ? nativeTransform : 'translateZ(0)' };
          layers.set(layer, record);
        }
        const depth = motion3dNumber(layer.dataset.diviPowersMotionDepth, 60, -300, 300);
        setMotion3dPreviewStyle(record.styles, 'transform', reduceMotion.matches ? record.base : `${record.base} translateZ(${depth}px)`);
        setMotion3dPreviewStyle(record.styles, 'transform-style', 'preserve-3d');
        setMotion3dPreviewStyle(record.styles, 'will-change', reduceMotion.matches ? 'auto' : 'transform', '');
      });
    };

    let glareRecord = null;
    const releaseGlare = () => {
      if (!glareRecord) return;
      if (glareRecord.generated) glareRecord.node.remove();
      else {
        restoreMotion3dPreviewStyles(glareRecord.styles);
        if (null === glareRecord.ariaHidden) glareRecord.node.removeAttribute('aria-hidden');
        else glareRecord.node.setAttribute('aria-hidden', glareRecord.ariaHidden);
      }
      glareRecord = null;
    };
    const syncGlare = () => {
      if (!config.glare) return;
      if (glareRecord && glareRecord.node.parentElement !== target) releaseGlare();
      if (!glareRecord) {
        let node = Array.from(target.children).find((child) => child.classList.contains('divi-powers-motion-3d-glare'));
        const generated = !node || '1' === node.dataset.diviPowersMotionPreviewGlare;
        if (!node) {
          node = scene.ownerDocument.createElement('span');
          node.className = 'divi-powers-motion-3d-glare';
          target.appendChild(node);
        }
        glareRecord = { node, generated, styles: createMotion3dPreviewStyles(node), ariaHidden: node.getAttribute('aria-hidden') };
      }
      const { node, styles: glareStyles, generated } = glareRecord;
      if (generated) {
        if (!node.classList.contains('divi-powers-motion-3d-glare')) node.classList.add('divi-powers-motion-3d-glare');
        if ('1' !== node.dataset.diviPowersMotionPreviewGlare) node.dataset.diviPowersMotionPreviewGlare = '1';
        if ('1' !== node.dataset.diviPowersMotionGenerated) node.dataset.diviPowersMotionGenerated = '1';
        Array.from(target.children).forEach((child) => {
          if (child !== node && '1' === child.dataset.diviPowersMotionPreviewGlare) child.remove();
        });
      }
      if ('true' !== node.getAttribute('aria-hidden')) node.setAttribute('aria-hidden', 'true');
      Object.entries({
        position: 'absolute', inset: '0px', 'z-index': '999', display: reduceMotion.matches ? 'none' : 'block',
        'pointer-events': 'none', 'border-radius': 'inherit', opacity: 'var(--dp-motion-glare-opacity, 0)',
        background: 'radial-gradient(circle at var(--dp-motion-glare-x, 50%) var(--dp-motion-glare-y, 50%), rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.14) 26%, transparent 62%)',
        'mix-blend-mode': 'screen', transition: 'opacity 100ms linear',
        '--dp-motion-glare-x': `${(glarePoint.x + 1) * 50}%`,
        '--dp-motion-glare-y': `${(glarePoint.y + 1) * 50}%`,
        '--dp-motion-glare-opacity': String(reduceMotion.matches ? 0 : Math.min(config.glareMax, Math.hypot(glarePoint.x, glarePoint.y) * config.glareMax)),
      }).forEach(([property, value]) => setMotion3dPreviewStyle(glareStyles, property, value));
    };
    const cleanupPreviewExtras = () => {
      layers.forEach((record) => restoreMotion3dPreviewStyles(record.styles));
      layers.clear();
      releaseGlare();
    };

    // React can clear imperative styles while retaining the same module node.
    // Cache normalized preview values so refresh repairs them without rebinding.
    const previewStyles = [
      [scene, 'perspective'],
      [scene, 'transform-style'],
      [target, 'transform-style'],
      [target, 'will-change'],
      [target, 'transition'],
      ...(positionOwned ? [[target, 'position']] : []),
    ].map(([node, property]) => ({ node, property, ...snapshotStyleProperty(node, property) }));
    let previewTransform = null;
    const repairPreviewStyles = () => {
      [...previewStyles, { node: target, property: 'transform', ...previewTransform }]
        .forEach(({ node, property, value, priority }) => {
          if (
            node.style.getPropertyValue(property) !== value
            || node.style.getPropertyPriority(property) !== priority
          ) {
            node.style.setProperty(property, value, priority);
          }
        });
      syncLayers();
      syncGlare();
    };

    const paint = (x, y, active = true) => {
      if (reduceMotion.matches) { x = 0; y = 0; active = false; }
      x = Math.max(-1, Math.min(1, x));
      y = Math.max(-1, Math.min(1, y));
      const perspectiveTransform = target === scene ? `perspective(${config.perspective}px) ` : '';
      const transform = `${perspectiveTransform}${baseTransform} rotateX(${y * -config.maxX * reverse}deg) rotateY(${x * config.maxY * reverse}deg) scale(${active ? config.scale : 1})`;
      target.style.setProperty('transform', transform, 'important');
      previewTransform = snapshotStyleProperty(target, 'transform');
      glarePoint = { x, y };
      syncGlare();
    };

    const onPreferenceChange = () => {
      if (reduceMotion.matches) { pointerInside = false; paint(0, 0, false); }
      else syncGlare();
      syncLayers();
    };
    const reset = () => {
      if ('off' !== config.reset && pointerInside) {
        pointerInside = false;
        paint(0, 0, false);
      }
    };
    const onPointerMove = (event, sourceWindow) => {
      if (reduceMotion.matches) return;
      const pointer = translateMotion3dPointer(
        sourceWindow,
        ownerWindow,
        event.clientX,
        event.clientY
      );
      if (!pointer) return;
      if ('viewport' === config.mode) {
        pointerInside = true;
        paint((pointer.x / ownerWindow.innerWidth) * 2 - 1, (pointer.y / ownerWindow.innerHeight) * 2 - 1);
        return;
      }
      const rect = scene.getBoundingClientRect();
      if (
        pointer.x < rect.left || pointer.x > rect.right
        || pointer.y < rect.top || pointer.y > rect.bottom
      ) {
        reset();
        return;
      }
      if (!rect.width || !rect.height) return;
      pointerInside = true;
      paint(((pointer.x - rect.left) / rect.width) * 2 - 1, ((pointer.y - rect.top) / rect.height) * 2 - 1);
    };

    const pointerListeners = [];
    getMotion3dPreviewWindows().forEach((sourceWindow) => {
      const listener = (event) => onPointerMove(event, sourceWindow);
      sourceWindow.addEventListener('pointermove', listener, { passive: true });
      pointerListeners.push({ sourceWindow, listener });
    });
    ownerWindow.addEventListener('blur', reset);
    reduceMotion.addEventListener('change', onPreferenceChange);
    scene.dataset.diviPowersMotionPreviewActive = '1';
    syncLayers();
    paint(0, 0, false);
    motion3dPreviewInstances.set(scene, { signature, target, ownerWindow, pointerListeners, reset, styles, repairPreviewStyles, reduceMotion, onPreferenceChange, positionOwned, pruneLayers, cleanupPreviewExtras });
  };

  const refreshMotion3dPreviews = () => {
    const activeScenes = new Set();
    getMotion3dPreviewDocuments().forEach((candidateDocument) => {
      candidateDocument.querySelectorAll(motion3dPreviewSelector).forEach((scene) => {
        activeScenes.add(scene);
      });
    });
    motion3dPreviewInstances.forEach((instance, scene) => {
      if (!scene.isConnected || !activeScenes.has(scene) || !instance.target.isConnected
        || isAmbiguousMotion3dPreviewTarget(scene, instance.target)) releaseMotion3dPreview(scene);
    });
    // Release migrated Layer ownership before a different Scene captures its base.
    motion3dPreviewInstances.forEach((instance) => instance.pruneLayers());
    activeScenes.forEach(bindMotion3dPreview);
  };

  const motion3dPreviewTimer = window.setInterval(refreshMotion3dPreviews, 250);
  window.addEventListener('beforeunload', () => {
    window.clearInterval(motion3dPreviewTimer);
    motion3dPreviewInstances.forEach((instance, scene) => releaseMotion3dPreview(scene));
  }, { once: true });
  [0, 80, 240, 600].forEach((delay) => window.setTimeout(refreshMotion3dPreviews, delay));

  /**
   * Divi 5 renders the live canvas from React elements, not through the normal
   * public PHP wrapper pipeline. Attach preview data directly to that wrapper
   * so the shared 3D runtime can initialize and refresh immediately.
   */
  const renderMotion3dPreview = (moduleWrapper, params) => {
    const attrs = params?.attrs || {};
    if (
      !isMotion3dEnabled(attrs)
      || !moduleWrapper?.props
      || '1' === moduleWrapper.props.htmlAttrs?.['data-divi-powers-motion-preview-bound']
    ) {
      return moduleWrapper;
    }

    const config = getMotion3dPreviewConfig(attrs);
    const previewProps = {
      'data-divi-powers-motion-3d': config.role,
      'data-divi-powers-motion-depth': String(config.depth),
      'data-divi-powers-motion-preview-bound': '1',
    };

    if ('scene' === config.role) {
      Object.assign(previewProps, {
        'data-divi-powers-motion-preset': config.preset,
        'data-divi-powers-motion-mode': config.mode,
        'data-divi-powers-motion-target': config.target,
        'data-divi-powers-motion-max-x': String(config.maxX),
        'data-divi-powers-motion-max-y': String(config.maxY),
        'data-divi-powers-motion-perspective': String(config.perspective),
        'data-divi-powers-motion-smoothing': String(config.smoothing),
        'data-divi-powers-motion-reverse': config.reverse,
        'data-divi-powers-motion-scale': String(config.scale),
        'data-divi-powers-motion-glare': config.glare,
        'data-divi-powers-motion-glare-max': String(config.glareMax),
        'data-divi-powers-motion-reset': config.reset,
      });
    }

    return element.cloneElement(moduleWrapper, {
      htmlAttrs: {
        ...moduleWrapper.props.htmlAttrs,
        ...previewProps,
      },
    });
  };

  hooks.addFilter(
    'divi.module.wrapper.render',
    `${namespace}-motion-3d-preview`,
    renderMotion3dPreview
  );

  specialModuleHooks.forEach((moduleHook) => {
    hooks.addFilter(
      `divi.module.wrapper.render.${moduleHook}`,
      `${namespace}-${moduleHook}-motion-3d-preview`,
      renderMotion3dPreview
    );
  });

  hooks.addFilter(
    'divi.module.classnames.value',
    namespace,
    (classNames, params) => {
      const attrs = params?.attrs || {};
      if (!isDismissible(attrs)) {
        return classNames;
      }

      const position = normalizePosition(getValue(attrs).position || 'top-right');
      const values = Array.isArray(classNames)
        ? classNames
        : String(classNames || '').split(/\s+/).filter(Boolean);

      const next = new Set(values);
      next.add('divi-powers-dismissible');
      next.add('divi-powers-dismissible--builder-fallback');

      if ('top-left' === position) {
        next.add('divi-powers-dismissible--builder-fallback--top-left');
      }

      return Array.isArray(classNames) ? Array.from(next) : Array.from(next).join(' ');
    }
  );
})();
