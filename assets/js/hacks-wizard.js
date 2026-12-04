/* global diviPowersHacksScan, wp */
(function () {
	'use strict';

	const root = document.getElementById('dp-hacks-wizard');
	if (!root || typeof diviPowersHacksScan === 'undefined') {
		return;
	}

	const config = diviPowersHacksScan;
	const { __, _n, sprintf } = wp.i18n;
	const domain = '5d-powers-for-divi';
	const storageKey = 'divi-powers-hacks-review:' + config.scope;
	const features = config.features;
	let state = { reviews: {}, actions: {}, active: '' };
	try {
		const saved = JSON.parse(localStorage.getItem(storageKey));
		if (saved && saved.reviews) {
			state = { ...state, ...saved };
		}
	} catch {
		// The checklist still works when browser storage is unavailable.
	}

	function save() {
		try {
			localStorage.setItem(storageKey, JSON.stringify(state));
		} catch {
			// Keep the current review available in this tab.
		}
	}

	function element(tag, text, className) {
		const node = document.createElement(tag);
		node.textContent = text || '';
		if (className) {
			node.className = className;
		}
		return node;
	}

	function button(label, handler, primary = false) {
		const node = element('button', label, primary ? 'button dp-hacks-scan-button' : 'button');
		node.type = 'button';
		node.addEventListener('click', handler);
		return node;
	}

	function link(label, url, onChoose) {
		const node = element('a', label);
		const destination = new URL(url, document.baseURI);
		if (destination.protocol === 'https:' || destination.protocol === 'http:') {
			node.href = destination.href;
			node.target = '_blank';
			node.rel = 'noopener noreferrer';
			node.setAttribute('aria-label', sprintf(__('%s (opens in a new tab)', domain), label));
			if (onChoose) {
				node.addEventListener('click', onChoose);
				node.addEventListener('auxclick', event => {
					if (event.button === 1) onChoose();
				});
			}
		}
		return node;
	}

	function details(label, ...children) {
		const node = element('details', '', 'dp-hacks-evidence');
		node.append(element('summary', label), ...children);
		return node;
	}

	function locationKey(id, location) {
		return JSON.stringify([id, location.id, [...location.tokens].sort()]);
	}

	function reviewKey(id) {
		const feature = features[id];
		return JSON.stringify([
			feature.carried || false,
			feature.styleSwitch ?? null,
			[...(feature.enabled || [])].sort(),
			[...(feature.settings || [])].sort(),
			feature.import?.details || [],
			feature.locations.map(location => locationKey(id, location)).sort()
		]);
	}

	function status(id) {
		const review = state.reviews[id];
		return review?.key === reviewKey(id) ? review.status : '';
	}

	let ids = [];
	let active = '';
	let busy = false;

	function show(id, focus = true) {
		active = id;
		state.active = id;
		save();
		render(focus);
	}

	function chooseAction(id) {
		state.actions[id] = reviewKey(id);
		save();
		if (active === id) {
			root.querySelector('[data-hacks-next]').disabled = false;
		}
	}

	function setStatus(id, statusValue) {
		state.reviews[id] = { key: reviewKey(id), status: statusValue };
		show(ids.slice(ids.indexOf(id) + 1).find(next => !status(next)) || 'summary');
	}

	async function carryStyles(id, control, feedback) {
		if (busy) {
			return;
		}
		busy = true;
		const feature = features[id];
		control.disabled = true;
		feedback.textContent = __('Saving…', domain);
		try {
			const response = await fetch(config.url, {
				method: 'POST',
				credentials: 'same-origin',
				signal: AbortSignal.timeout(30000),
				body: new URLSearchParams({
					action: config.cssAction,
					nonce: config.nonce,
					pack: feature.pack,
					enable: feature.carried ? '0' : '1'
				})
			});
			const result = await response.json();
			if (!response.ok || !result.success || !Array.isArray(result.data)) {
				throw new Error('Compatibility change failed.');
			}
			ids.forEach(key => {
				const item = features[key];
				const carried = result.data.includes(item.pack);
				if (item.pack && item.carried !== carried) {
					item.carried = carried;
					delete state.reviews[key];
				}
			});
			chooseAction(id);
			render();
		} catch {
			feedback.textContent = __('Could not save the change. Try again.', domain);
			control.disabled = false;
			control.focus();
		} finally {
			busy = false;
		}
	}

	async function setLegacySwitch(id, control, feedback) {
		if (busy) {
			return;
		}
		busy = true;
		const feature = features[id];
		const enable = Boolean(feature.disabledHere);
		control.disabled = true;
		feedback.textContent = __('Saving…', domain);
		try {
			const response = await fetch(config.url, {
				method: 'POST',
				credentials: 'same-origin',
				signal: AbortSignal.timeout(30000),
				body: new URLSearchParams({
					action: config.switchAction,
					nonce: config.nonce,
					feature: id,
					enable: enable ? '1' : '0'
				})
			});
			const result = await response.json();
			if (!response.ok || !result.success || result.data?.enabled !== enable) {
				throw new Error('Legacy switch change failed.');
			}
			feature.disabledHere = !enable;
			feature.enabled = enable ? [feature.standaloneSwitch] : [];
			if (feature.styleSwitch !== undefined) {
				feature.styleSwitch = enable;
			}
			delete state.reviews[id];
			chooseAction(id);
			render();
		} catch {
			feedback.textContent = __('Could not change the legacy switch. Try again or open Divi Hacks settings.', domain);
			control.disabled = false;
			control.focus();
		} finally {
			busy = false;
		}
	}

	function evidenceLabel(feature) {
		if (feature.styleSwitch === true || feature.enabled?.length) {
			return config.legacyActive ? __('Enabled in Divi Hacks', domain) : __('Saved as enabled. Divi Hacks is inactive.', domain);
		}
		if (feature.disabledHere) {
			return __('Disabled in Divi Hacks', domain);
		}
		if (feature.styleSwitch === false) {
			return __('Off in Divi Hacks', domain);
		}
		return feature.settings?.length || feature.import ? __('Legacy settings found', domain) : '';
	}

	function locationList(id, locations, includeDetails) {
		const list = element('ul', '', 'dp-hacks-location-list');
		locations.forEach(location => {
			const item = element('li');
			item.append(element('strong', location.title));
			if (location.url && !includeDetails) {
				item.append(link(location.label, location.url, () => chooseAction(id)));
			}
			if (includeDetails) {
				if (location.step) {
					item.append(element('p', location.step));
				}
				item.append(element('code', location.tokens.join(', ')));
			}
			list.append(item);
		});
		return list;
	}

	function renderFeature(id) {
		const feature = features[id];
		const card = element('article', '', 'dp-hacks-panel dp-hacks-action-card');
		const title = element('h2', feature.title);
		title.id = 'dp-hacks-wizard-title';
		const locations = feature.locations;
		const count = locations.length;
		card.append(title);
		const evidence = evidenceLabel(feature);
		if (evidence) {
			card.append(element('p', evidence, 'dp-hacks-card-evidence'));
		}
		if (count === 1) {
			card.append(element('p', sprintf(__('Found in %s.', domain), locations[0].title)));
		} else if (count > 1) {
			const names = locations.slice(0, 2).map(location => location.title).join(', ');
			card.append(element('p', count > 2 ?
				sprintf(__('Found in %1$s and %2$d more.', domain), names, count - 2) :
				sprintf(__('Found in %s.', domain), names)));
		} else if (feature.enabled?.length || feature.styleSwitch === true || feature.settings?.length || feature.import) {
			card.append(element('p', __('No matching page or template was found.', domain)));
		}
		const actions = element('div', '', 'dp-hacks-controls dp-hacks-choices');
		const feedback = element('p', '', 'dp-hacks-action-feedback');
		feedback.setAttribute('role', 'status');
		const addLink = (label, url, primary = false) => {
			const action = link(label, url, () => chooseAction(id));
			action.className = primary ? 'button dp-hacks-scan-button' : 'button';
			actions.append(action);
		};
		if (feature.pack) {
			const label = feature.carried ? __('Undo style transfer', domain) : __('Transfer styles', domain);
			const control = button(label, () => carryStyles(id, control, feedback), !feature.carried);
			actions.append(control);
		}
		if (count === 1 && locations[0].url) {
			addLink(locations[0].label, locations[0].url, !actions.childElementCount);
		}
		let affected;
		if (count > 1) {
			affected = details(sprintf(__('Edit affected locations (%d)', domain), count), locationList(id, locations, false));
			const edit = button(sprintf(__('Edit locations (%d)', domain), count), () => {
				affected.open = true;
				affected.querySelector('summary').focus();
			}, !actions.childElementCount);
			actions.append(edit);
		}
		const replacement = feature.import?.url || feature.replacement;
		if (replacement) {
			addLink(__('Open Divi Powers settings', domain), replacement, !actions.childElementCount);
		}
		if (!count && ['P13', 'P28', 'P37', 'P40', 'P68', 'E08', 'E09', 'E10', 'E11', 'E12', 'E13', 'E16', 'E21', 'E22', 'E24'].includes(id)) {
			addLink(__('Open Theme Builder', domain), config.themeBuilderUrl, !actions.childElementCount);
		}
		if (feature.standaloneSwitch) {
			const label = feature.disabledHere ? __('Undo disable', domain) : __('Disable legacy hack', domain);
			const control = button(label, () => setLegacySwitch(id, control, feedback), !actions.childElementCount);
			actions.append(control);
		} else if (config.legacyActive && (feature.enabled?.length || feature.styleSwitch === true || feature.settings?.length)) {
			addLink(__('Open Divi Hacks settings', domain), config.legacySettingsUrl, !actions.childElementCount);
		}
		if (actions.childElementCount) {
			card.append(actions, feedback);
		}
		if (feature.carried) {
			card.append(element('p', __('Styles transferred to Divi Powers. Check the result before disabling the legacy hack.', domain)));
		} else if (feature.pack) {
			card.append(element('p', __('Transfer styles to keep the same effect with Divi Powers.', domain)));
		} else {
			card.append(element('p', feature.action.split(/\.\s/)[0].replace(/\.$/, '') + '.'));
		}
		if (affected) {
			card.append(affected);
		}
		const notes = [element('p', feature.action)];
		if (feature.import) {
			const importList = element('ul', '', 'dp-hacks-import');
			feature.import.details.forEach(line => importList.append(element('li', line)));
			notes.push(importList);
		}
		if (count) {
			notes.push(locationList(id, locations, true));
		}
		const keys = Array.from(new Set([...(feature.enabled || []), ...(feature.settings || [])]));
		if (keys.length) {
			notes.push(element('p', __('Saved setting names', domain)), element('code', keys.join(', ')));
		}
		if (feature.url) {
			const docs = element('p');
			docs.append(link(__('Original Divi Hacks instructions', domain), feature.url));
			notes.push(docs);
		}
		card.append(details(__('Instructions and scan details', domain), ...notes));
		const footer = element('div', '', 'dp-hacks-controls');
		const next = button(__('Next', domain), () => setStatus(id, 'reviewed'), true);
		next.dataset.hacksNext = '';
		next.disabled = state.actions[id] !== reviewKey(id);
		footer.append(button(__('Skip', domain), () => setStatus(id, 'later')), next);
		card.append(footer);
		return card;
	}

	function renderSummary(final) {
		const card = element('section', '', 'dp-hacks-panel');
		const title = element('h2', final ? __('Review before switching off Divi Hacks', domain) : __('Your migration checklist', domain));
		title.id = 'dp-hacks-wizard-title';
		const reviewed = ids.filter(id => status(id) === 'reviewed').length;
		card.append(title);
		if (!ids.length) {
			card.append(element('p', __('No Divi Hacks references or enabled switches were found in the scan.', domain)));
			return card;
		}
		card.append(element('p', sprintf(__('%1$d of %2$d items reviewed', domain), reviewed, ids.length)));
		if (final) {
			card.append(element('p', reviewed < ids.length ?
				__('Review the remaining items on staging before switching off Divi Hacks.', domain) :
				__('Check the site with Divi Hacks switched off on staging before making the same change on your live site.', domain)));
		}
		if (reviewed < ids.length) {
			card.append(button(reviewed ? __('Continue review', domain) : __('Start review', domain),
				() => show(ids.find(id => !status(id)) || ids.find(id => status(id) !== 'reviewed')), true));
		}
		const list = element('ul', '', 'dp-hacks-feature-list');
		ids.forEach(id => {
			const feature = features[id];
			const item = element('li');
			const stateLabel = { reviewed: __('Reviewed', domain), later: __('Skipped', domain) }[status(id)] || __('To review', domain);
			const count = feature.locations.length;
			const locationCount = count && sprintf(_n('%d location', '%d locations', count, domain), count);
			item.append(button(feature.title, () => show(id)),
				element('span', [stateLabel, evidenceLabel(feature), locationCount, feature.carried ? __('Styles transferred', domain) : ''].filter(Boolean).join(' · ')));
			list.append(item);
		});
		card.append(list);
		return card;
	}

	function render(focus = true) {
		const index = ids.indexOf(active);
		const nav = element('div', '', 'dp-hacks-controls dp-hacks-wizard-nav');
		if (active !== 'checklist' && ids.length) {
			nav.append(button(__('All detected hacks', domain), () => show('checklist')));
		}
		if (index >= 0) {
			const position = element('span', sprintf(__('Hack %1$d of %2$d', domain), index + 1, ids.length));
			nav.append(position);
			if (index > 0) {
				nav.append(button(__('Previous', domain), () => show(ids[index - 1])));
			}
		} else if (active !== 'summary' && ids.length) {
			nav.append(button(__('Review summary', domain), () => show('summary')));
		}
		root.replaceChildren(nav, index >= 0 ? renderFeature(active) : renderSummary(active === 'summary'));
		if (focus) {
			const heading = root.querySelector('h2');
			heading.tabIndex = -1;
			heading.focus();
		}
	}

	document.addEventListener('dp-hacks-scan-complete', event => {
		Object.values(features).forEach(feature => {
			feature.locations = [];
		});
		event.detail.records.forEach(record => {
			Object.entries(record.features).forEach(([id, tokens]) => {
				const feature = features[id];
				if (feature) {
					feature.locations.push({ ...record.location, tokens, step: record.steps[id] });
				}
			});
		});
		ids = Object.keys(features).filter(id => {
			const item = features[id];
			return item.locations.length || item.configured || (item.switchOnly && item.enabled?.length);
		});
		ids.sort((a, b) => features[a].title.localeCompare(features[b].title));
		active = ids.includes(state.active) || state.active === 'summary' ? state.active : 'checklist';
		render(false);
		root.hidden = false;
	});
}());
