(function () {
	'use strict';

	var config = window.DiviPowersProductNav || {};
	var groups = Array.isArray(config.groups) ? config.groups : [];
	var dismissedOverviews = Array.isArray(config.dismissedOverviews) ? config.dismissedOverviews.slice() : [];

	function pageSlug(url) {
		try {
			return new URL(url, window.location.href).searchParams.get('page') || '';
		} catch (error) {
			return '';
		}
	}

	function closeGroup(group, restoreFocus) {
		var button = group.querySelector('.dp-product-nav__group-button');
		var menu = group.querySelector('.dp-product-nav__menu');
		if (!button || !menu) {
			return;
		}
		button.setAttribute('aria-expanded', 'false');
		menu.hidden = true;
		if (restoreFocus) {
			button.focus();
		}
	}

	function closeAll(except) {
		Array.prototype.forEach.call(document.querySelectorAll('.dp-product-nav__group'), function (group) {
			if (group !== except) {
				closeGroup(group, false);
			}
		});
	}

	function openGroup(group, focusFirst) {
		var button = group.querySelector('.dp-product-nav__group-button');
		var menu = group.querySelector('.dp-product-nav__menu');
		if (!button || !menu) {
			return;
		}
		closeAll(group);
		button.setAttribute('aria-expanded', 'true');
		menu.hidden = false;
		if (focusFirst) {
			var first = menu.querySelector('a');
			if (first) {
				first.focus();
			}
		}
	}

	function buildTopGroup(definition, linksBySlug, sequence) {
		var links = [];
		(definition.items || []).forEach(function (slug) {
			if (linksBySlug[slug]) {
				links.push(linksBySlug[slug]);
				delete linksBySlug[slug];
			}
		});
		if (!links.length) {
			return null;
		}

		var group = document.createElement('div');
		group.className = 'dp-product-nav__group';
		group.setAttribute('data-group', definition.key || 'more');

		var button = document.createElement('button');
		button.type = 'button';
		button.className = 'dp-product-nav__group-button';
		button.textContent = definition.label || definition.title || config.moreLabel || 'More';
		button.setAttribute('aria-expanded', 'false');
		button.setAttribute('aria-haspopup', 'true');

		var menu = document.createElement('div');
		menu.className = 'dp-product-nav__menu';
		menu.id = 'dp-product-nav-menu-' + sequence;
		menu.hidden = true;
		menu.setAttribute('role', 'menu');
		button.setAttribute('aria-controls', menu.id);

		if (definition.description || definition.title) {
			var intro = document.createElement('div');
			intro.className = 'dp-product-nav__menu-intro';
			intro.setAttribute('role', 'presentation');
			var icon = document.createElement('span');
			icon.setAttribute('aria-hidden', 'true');
			icon.textContent = definition.icon || '✦';
			var copy = document.createElement('span');
			var title = document.createElement('strong');
			title.textContent = definition.title || definition.label || '';
			copy.appendChild(title);
			if (definition.description) {
				var description = document.createElement('small');
				description.textContent = definition.description;
				copy.appendChild(description);
			}
			intro.appendChild(icon);
			intro.appendChild(copy);
			menu.appendChild(intro);
		}

		links.forEach(function (link) {
			link.setAttribute('role', 'menuitem');
			if (link.classList.contains('is-current')) {
				button.classList.add('is-current');
				link.setAttribute('aria-current', 'page');
			}
			menu.appendChild(link);
		});
		group.appendChild(button);
		group.appendChild(menu);

		button.addEventListener('click', function () {
			if (button.getAttribute('aria-expanded') === 'true') {
				closeGroup(group, false);
			} else {
				openGroup(group, false);
			}
		});
		button.addEventListener('keydown', function (event) {
			if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				openGroup(group, true);
			} else if (event.key === 'Escape') {
				closeGroup(group, true);
			}
		});
		menu.addEventListener('keydown', function (event) {
			var menuLinks = Array.prototype.slice.call(menu.querySelectorAll('a'));
			var current = menuLinks.indexOf(document.activeElement);
			if (!menuLinks.length) {
				return;
			}
			if (event.key === 'Escape') {
				event.preventDefault();
				closeGroup(group, true);
			} else if (event.key === 'ArrowDown') {
				event.preventDefault();
				menuLinks[(current + 1 + menuLinks.length) % menuLinks.length].focus();
			} else if (event.key === 'ArrowUp') {
				event.preventDefault();
				menuLinks[(current - 1 + menuLinks.length) % menuLinks.length].focus();
			}
		});
		return group;
	}

	function enhanceProductNavigation() {
		var nav = document.querySelector('.dp-product-nav');
		if (!nav || nav.classList.contains('dp-product-nav--grouped')) {
			return;
		}
		var source = nav.querySelector(':scope > div');
		if (!source) {
			return;
		}
		var linksBySlug = {};
		Array.prototype.forEach.call(source.querySelectorAll(':scope > a'), function (link) {
			var slug = pageSlug(link.href);
			if (slug) {
				linksBySlug[slug] = link;
			}
		});
		if (!Object.keys(linksBySlug).length) {
			return;
		}

		var container = document.createElement('div');
		container.className = 'dp-product-nav__groups';
		var dashboard = linksBySlug['divi-powers'];
		if (dashboard) {
			dashboard.classList.add('dp-product-nav__direct');
			if (dashboard.classList.contains('is-current')) {
				dashboard.setAttribute('aria-current', 'page');
			}
			container.appendChild(dashboard);
			delete linksBySlug['divi-powers'];
		}

		groups.forEach(function (definition, index) {
			var group = buildTopGroup(definition, linksBySlug, index + 1);
			if (group) {
				container.appendChild(group);
			}
		});

		var remaining = Object.keys(linksBySlug);
		if (remaining.length) {
			var more = buildTopGroup({ key: 'more', label: config.moreLabel || 'More', title: config.moreLabel || 'More', items: remaining }, linksBySlug, 'more');
			if (more) {
				container.appendChild(more);
			}
		}
		source.replaceWith(container);
		nav.classList.add('dp-product-nav--grouped');
	}

	function createMenuHeading(definition) {
		var item = document.createElement('li');
		item.className = 'dp-admin-menu__section';
		item.setAttribute('role', 'presentation');
		item.setAttribute('data-group', definition.key || 'more');
		var heading = document.createElement('span');
		heading.setAttribute('role', 'heading');
		heading.setAttribute('aria-level', '3');
		heading.textContent = definition.label || definition.title || config.moreLabel || 'More';
		item.appendChild(heading);
		return item;
	}

	function enhanceWordPressMenu() {
		var root = document.querySelector('#toplevel_page_divi-powers');
		var submenu = root ? root.querySelector('.wp-submenu') : null;
		if (!submenu || submenu.classList.contains('dp-admin-menu--grouped')) {
			return;
		}

		var children = Array.prototype.slice.call(submenu.children);
		var heads = [];
		var linksBySlug = {};
		var remaining = [];
		children.forEach(function (item) {
			var link = item.querySelector('a');
			var slug = link ? pageSlug(link.href) : '';
			if (slug && !linksBySlug[slug]) {
				linksBySlug[slug] = item;
			} else if (item.classList.contains('wp-submenu-head')) {
				heads.push(item);
			} else {
				remaining.push(item);
			}
		});

		var fragment = document.createDocumentFragment();
		heads.forEach(function (item) { fragment.appendChild(item); });
		if (linksBySlug['divi-powers']) {
			linksBySlug['divi-powers'].classList.add('dp-admin-menu__dashboard');
			fragment.appendChild(linksBySlug['divi-powers']);
			delete linksBySlug['divi-powers'];
		}

		groups.forEach(function (definition) {
			var items = [];
			(definition.items || []).forEach(function (slug) {
				if (linksBySlug[slug]) {
					items.push(linksBySlug[slug]);
					delete linksBySlug[slug];
				}
			});
			if (!items.length) {
				return;
			}
			fragment.appendChild(createMenuHeading(definition));
			items.forEach(function (item) {
				item.setAttribute('data-dp-admin-group', definition.key || 'more');
				fragment.appendChild(item);
			});
		});

		var unknown = Object.keys(linksBySlug).map(function (slug) { return linksBySlug[slug]; }).concat(remaining);
		if (unknown.length) {
			fragment.appendChild(createMenuHeading({ key: 'more', label: config.moreLabel || 'More' }));
			unknown.forEach(function (item) {
				item.setAttribute('data-dp-admin-group', 'more');
				fragment.appendChild(item);
			});
		}
		submenu.appendChild(fragment);
		submenu.classList.add('dp-admin-menu--grouped');
	}

	function adminOverviewKey(section, index) {
		var page = String(config.pageSlug || '').toLocaleLowerCase().replace(/[^a-z0-9-]/g, '-');
		if (page.indexOf('divi-powers') !== 0) {
			return '';
		}

		var identity = Array.prototype.find.call(section.classList, function (className) {
			return className === 'divi-powers-hero' || className === 'dp-edition-highlight' || className.indexOf('__hero') !== -1;
		});
		identity = String(identity || ('overview-' + (index + 1))).toLocaleLowerCase().replace(/[^a-z0-9_-]/g, '-');
		return page + '--' + identity;
	}

	function rememberOverview(key, collapsed) {
		var existing = dismissedOverviews.indexOf(key);
		if (collapsed && existing === -1) {
			dismissedOverviews.push(key);
		} else if (!collapsed && existing !== -1) {
			dismissedOverviews.splice(existing, 1);
		}
	}

	function persistOverview(key, collapsed) {
		if (!config.ajaxUrl || !config.overviewNonce || typeof window.fetch !== 'function' || typeof window.URLSearchParams !== 'function') {
			return Promise.resolve();
		}

		var body = new URLSearchParams();
		body.set('action', 'divi_powers_save_admin_overview_state');
		body.set('nonce', config.overviewNonce);
		body.set('section', key);
		body.set('collapsed', collapsed ? '1' : '0');

		return window.fetch(config.ajaxUrl, {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
			body: body.toString()
		}).then(function (response) {
			return response.json().then(function (result) {
				if (!response.ok || !result || !result.success) {
					throw new Error('Overview preference was not saved.');
				}
			});
		});
	}

	function enhanceAdminOverviews() {
		if (config.isProductPage === false) {
			return;
		}

		var selector = '.wrap > .divi-powers-hero, .wrap > .dp-edition-highlight, .wrap > [class*="__hero"]';
		Array.prototype.forEach.call(document.querySelectorAll(selector), function (section, index) {
			if (section.classList.contains('dp-admin-overview')) {
				return;
			}

			var key = adminOverviewKey(section, index);
			if (!key) {
				return;
			}

			section.classList.add('dp-admin-overview');
			section.setAttribute('data-dp-admin-overview', key);
			if (!section.id) {
				section.id = 'dp-admin-overview-' + key;
			}

			var heading = section.querySelector('h1, h2');
			var title = heading ? heading.textContent.trim() : '';
			var dismiss = document.createElement('button');
			dismiss.type = 'button';
			dismiss.className = 'dp-admin-overview__dismiss';
			dismiss.textContent = '×';
			dismiss.setAttribute('aria-label', config.hideOverviewLabel || 'Hide this overview');
			dismiss.setAttribute('title', config.hideOverviewLabel || 'Hide this overview');
			dismiss.setAttribute('aria-controls', section.id);
			section.appendChild(dismiss);

			var collapsedBar = document.createElement('div');
			collapsedBar.className = 'dp-admin-overview__collapsed';
			collapsedBar.setAttribute('data-dp-admin-overview-toggle', key);
			var collapsedLabel = document.createElement('span');
			collapsedLabel.textContent = (title ? title + ' — ' : '') + (config.overviewHiddenLabel || 'overview hidden');
			var show = document.createElement('button');
			show.type = 'button';
			show.className = 'button dp-admin-overview__show';
			show.textContent = config.showOverviewLabel || 'Show overview';
			show.setAttribute('aria-controls', section.id);
			collapsedBar.appendChild(collapsedLabel);
			collapsedBar.appendChild(show);
			section.insertAdjacentElement('afterend', collapsedBar);

			function applyState(collapsed) {
				section.hidden = collapsed;
				collapsedBar.hidden = !collapsed;
				dismiss.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
				show.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
			}

			function setSaving(saving) {
				dismiss.disabled = saving;
				show.disabled = saving;
				section.setAttribute('aria-busy', saving ? 'true' : 'false');
				collapsedBar.setAttribute('aria-busy', saving ? 'true' : 'false');
			}

			function changeState(collapsed) {
				var previous = !collapsed;
				applyState(collapsed);
				rememberOverview(key, collapsed);
				setSaving(true);
				persistOverview(key, collapsed).then(function () {
					setSaving(false);
				}).catch(function (error) {
					applyState(previous);
					rememberOverview(key, previous);
					setSaving(false);
					var visibleButton = previous ? show : dismiss;
					visibleButton.classList.add('is-save-error');
					visibleButton.setAttribute('title', config.overviewSaveErrorLabel || 'The overview preference could not be saved. Try again.');
					window.setTimeout(function () {
						visibleButton.classList.remove('is-save-error');
						visibleButton.setAttribute('title', previous ? (config.showOverviewLabel || 'Show overview') : (config.hideOverviewLabel || 'Hide this overview'));
					}, 2600);
					if (window.console && typeof window.console.warn === 'function') {
						window.console.warn('5D Powers admin overview preference was not saved.', error);
					}
				});
			}

			dismiss.addEventListener('click', function () { changeState(true); });
			show.addEventListener('click', function () { changeState(false); });
			applyState(dismissedOverviews.indexOf(key) !== -1);
		});
	}

	function featureSlug(card) {
		var input = card.querySelector('.divi-powers-switch input[type="checkbox"]');
		var match = input && input.name ? input.name.match(/\[([^\]]+)\]$/) : null;
		return match ? match[1] : '';
	}

	function countLabel(count) {
		return count + ' ' + (count === 1 ? (config.powerSingularLabel || 'power') : (config.powerPluralLabel || 'powers'));
	}

	function createFeatureGroup(definition, cardsBySlug) {
		var cards = [];
		(definition.features || []).forEach(function (slug) {
			if (cardsBySlug[slug]) {
				cards.push({ slug: slug, card: cardsBySlug[slug] });
				delete cardsBySlug[slug];
			}
		});
		if (!cards.length) {
			return null;
		}

		var section = document.createElement('section');
		section.className = 'dp-feature-library__section';
		section.setAttribute('data-feature-group', definition.key || 'more');
		var header = document.createElement('header');
		header.className = 'dp-feature-library__section-header';
		var icon = document.createElement('span');
		icon.className = 'dp-feature-library__section-icon';
		icon.setAttribute('aria-hidden', 'true');
		icon.textContent = definition.icon || '✦';
		var copy = document.createElement('div');
		var title = document.createElement('h3');
		title.textContent = definition.title || definition.label || config.moreLabel || 'More';
		copy.appendChild(title);
		if (definition.description) {
			var description = document.createElement('p');
			description.textContent = definition.description;
			copy.appendChild(description);
		}
		var count = document.createElement('span');
		count.className = 'dp-feature-library__section-count';
		count.setAttribute('data-feature-group-count', '');
		count.textContent = countLabel(cards.length);
		header.appendChild(icon);
		header.appendChild(copy);
		header.appendChild(count);
		section.appendChild(header);

		var grid = document.createElement('div');
		grid.className = 'dp-feature-library__grid';
		cards.forEach(function (entry) {
			var item = document.createElement('div');
			var input = entry.card.querySelector('.divi-powers-switch input[type="checkbox"]');
			item.className = 'dp-feature-library__item';
			item.setAttribute('data-feature-slug', entry.slug);
			item.setAttribute('data-feature-enabled', input && input.checked ? '1' : '0');
			item.setAttribute('data-feature-search', (entry.card.textContent || '').toLocaleLowerCase());
			entry.card.setAttribute('data-feature-slug', entry.slug);
			item.appendChild(entry.card);

			if (config.featureRoutes && config.featureRoutes[entry.slug]) {
				var actions = document.createElement('div');
				actions.className = 'dp-feature-library__actions';
				var link = document.createElement('a');
				link.className = 'dp-feature-library__settings-link';
				link.href = config.featureRoutes[entry.slug];
				link.textContent = config.openSettingsLabel || 'Open settings';
				var featureTitle = entry.card.querySelector('.divi-powers-feature-copy strong');
				link.setAttribute('aria-label', (config.openSettingsLabel || 'Open settings') + ': ' + (featureTitle ? featureTitle.textContent.trim() : entry.slug));
				var arrow = document.createElement('span');
				arrow.setAttribute('aria-hidden', 'true');
				arrow.textContent = '→';
				link.appendChild(arrow);
				actions.appendChild(link);
				item.appendChild(actions);
			}

			if (input) {
				input.addEventListener('change', function () {
					item.setAttribute('data-feature-enabled', input.checked ? '1' : '0');
					section.dispatchEvent(new CustomEvent('divi-powers-feature-change', { bubbles: true }));
				});
			}
			grid.appendChild(item);
		});
		section.appendChild(grid);
		return section;
	}

	function createFilterButton(label, value, pressed) {
		var button = document.createElement('button');
		button.type = 'button';
		button.className = 'dp-feature-library__filter-button';
		button.textContent = label;
		button.setAttribute('data-feature-filter', value);
		button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
		return button;
	}

	function enhanceFeatureManager() {
		var form = document.querySelector('form[data-divi-powers-autosave-form="powers"]');
		if (!form || form.classList.contains('dp-feature-library--ready')) {
			return;
		}
		var cards = Array.prototype.slice.call(form.querySelectorAll('.divi-powers-feature-card'));
		if (!cards.length) {
			return;
		}

		var cardsBySlug = {};
		cards.forEach(function (card) {
			var slug = featureSlug(card);
			if (slug) {
				cardsBySlug[slug] = card;
			}
		});

		var toolbar = document.createElement('div');
		toolbar.className = 'dp-feature-library__toolbar';
		var searchLabel = document.createElement('label');
		searchLabel.className = 'dp-feature-library__search';
		var searchIcon = document.createElement('span');
		searchIcon.setAttribute('aria-hidden', 'true');
		searchIcon.textContent = '⌕';
		var search = document.createElement('input');
		search.type = 'search';
		search.autocomplete = 'off';
		search.setAttribute('aria-label', config.searchLabel || 'Search powers');
		search.placeholder = config.searchPlaceholder || 'Search powers…';
		searchLabel.appendChild(searchIcon);
		searchLabel.appendChild(search);

		var statusFilters = document.createElement('div');
		statusFilters.className = 'dp-feature-library__status-filters';
		statusFilters.setAttribute('role', 'group');
		statusFilters.setAttribute('aria-label', config.searchLabel || 'Filter powers');
		statusFilters.appendChild(createFilterButton(config.allLabel || 'All', 'all', true));
		statusFilters.appendChild(createFilterButton(config.enabledLabel || 'Enabled', 'enabled', false));
		statusFilters.appendChild(createFilterButton(config.disabledLabel || 'Disabled', 'disabled', false));

		var summary = document.createElement('strong');
		summary.className = 'dp-feature-library__summary';
		summary.setAttribute('aria-live', 'polite');
		toolbar.appendChild(searchLabel);
		toolbar.appendChild(statusFilters);
		toolbar.appendChild(summary);

		var categoryNav = document.createElement('div');
		categoryNav.className = 'dp-feature-library__categories';
		categoryNav.setAttribute('role', 'group');
		categoryNav.setAttribute('aria-label', config.allPowersLabel || 'Power categories');
		var allCategories = createFilterButton(config.allPowersLabel || 'All powers', 'all-groups', true);
		allCategories.classList.add('dp-feature-library__category');
		categoryNav.appendChild(allCategories);

		var library = document.createElement('div');
		library.className = 'dp-feature-library';
		var sections = [];
		groups.forEach(function (definition) {
			var section = createFeatureGroup(definition, cardsBySlug);
			if (!section) {
				return;
			}
			sections.push(section);
			library.appendChild(section);
			var category = createFilterButton(definition.label || definition.title || '', definition.key || 'more', false);
			category.classList.add('dp-feature-library__category');
			category.setAttribute('data-feature-category', definition.key || 'more');
			categoryNav.appendChild(category);
		});

		var unknownSlugs = Object.keys(cardsBySlug);
		if (unknownSlugs.length) {
			var more = createFeatureGroup({ key: 'more', label: config.moreLabel || 'More', title: config.moreLabel || 'More', icon: '•••', features: unknownSlugs }, cardsBySlug);
			if (more) {
				sections.push(more);
				library.appendChild(more);
				var moreCategory = createFilterButton(config.moreLabel || 'More', 'more', false);
				moreCategory.classList.add('dp-feature-library__category');
				moreCategory.setAttribute('data-feature-category', 'more');
				categoryNav.appendChild(moreCategory);
			}
		}

		var empty = document.createElement('div');
		empty.className = 'dp-feature-library__empty';
		empty.hidden = true;
		empty.textContent = config.noResultsLabel || 'No powers match those filters.';
		library.appendChild(empty);

		var activeStatus = 'all';
		var useCompactMobileView = window.matchMedia && window.matchMedia('(max-width: 782px)').matches && sections.length;
		var activeGroup = useCompactMobileView ? sections[0].getAttribute('data-feature-group') : 'all-groups';
		if (useCompactMobileView) {
			allCategories.setAttribute('aria-pressed', 'false');
			var initialCategory = categoryNav.querySelector('[data-feature-category="' + activeGroup + '"]');
			if (initialCategory) {
				initialCategory.setAttribute('aria-pressed', 'true');
			}
		}
		function applyFilters() {
			var query = search.value.trim().toLocaleLowerCase();
			var total = 0;
			var shown = 0;
			var enabled = 0;
			sections.forEach(function (section) {
				var groupKey = section.getAttribute('data-feature-group');
				var visibleInGroup = 0;
				var groupEnabled = 0;
				Array.prototype.forEach.call(section.querySelectorAll('.dp-feature-library__item'), function (item) {
					var isEnabled = item.getAttribute('data-feature-enabled') === '1';
					var matchesStatus = activeStatus === 'all' || (activeStatus === 'enabled' && isEnabled) || (activeStatus === 'disabled' && !isEnabled);
					var matchesSearch = !query || (item.getAttribute('data-feature-search') || '').indexOf(query) !== -1;
					var matchesGroup = activeGroup === 'all-groups' || activeGroup === groupKey;
					var visible = matchesStatus && matchesSearch && matchesGroup;
					total += 1;
					if (isEnabled) {
						enabled += 1;
						groupEnabled += 1;
					}
					item.hidden = !visible;
					if (visible) {
						shown += 1;
						visibleInGroup += 1;
					}
				});
				section.hidden = visibleInGroup === 0;
				var count = section.querySelector('[data-feature-group-count]');
				if (count) {
					var groupTotal = section.querySelectorAll('.dp-feature-library__item').length;
					count.textContent = groupEnabled + ' / ' + groupTotal + ' ' + (config.enabledLabel || 'enabled').toLocaleLowerCase();
				}
			});
			empty.hidden = shown !== 0;
			summary.textContent = shown === total
				? enabled + ' / ' + total + ' ' + (config.enabledLabel || 'enabled').toLocaleLowerCase()
				: shown + ' / ' + countLabel(total);
		}

		statusFilters.addEventListener('click', function (event) {
			var button = event.target.closest('[data-feature-filter]');
			if (!button) {
				return;
			}
			activeStatus = button.getAttribute('data-feature-filter');
			Array.prototype.forEach.call(statusFilters.querySelectorAll('[data-feature-filter]'), function (candidate) {
				candidate.setAttribute('aria-pressed', candidate === button ? 'true' : 'false');
			});
			applyFilters();
		});
		categoryNav.addEventListener('click', function (event) {
			var button = event.target.closest('[data-feature-filter]');
			if (!button) {
				return;
			}
			activeGroup = button.getAttribute('data-feature-filter');
			Array.prototype.forEach.call(categoryNav.querySelectorAll('[data-feature-filter]'), function (candidate) {
				candidate.setAttribute('aria-pressed', candidate === button ? 'true' : 'false');
			});
			applyFilters();
		});
		search.addEventListener('input', applyFilters);
		toolbar.addEventListener('change', function (event) { event.stopPropagation(); });
		toolbar.addEventListener('input', function (event) { event.stopPropagation(); });
		library.addEventListener('divi-powers-feature-change', applyFilters);

		var header = form.querySelector('.divi-powers-panel-header');
		if (header) {
			header.insertAdjacentElement('afterend', toolbar);
			toolbar.insertAdjacentElement('afterend', categoryNav);
			categoryNav.insertAdjacentElement('afterend', library);
		} else {
			form.insertBefore(library, form.firstChild);
			form.insertBefore(categoryNav, library);
			form.insertBefore(toolbar, categoryNav);
		}
		form.classList.add('dp-feature-library--ready');
		if (form.parentElement) {
			form.parentElement.classList.add('dp-feature-library-layout');
		}
		applyFilters();
	}

	function safelyEnhance(enhancement) {
		try {
			enhancement();
		} catch (error) {
			if (window.console && typeof window.console.error === 'function') {
				window.console.error('5D Powers admin navigation could not finish an enhancement.', error);
			}
		}
	}

	function init() {
		try {
			safelyEnhance(enhanceWordPressMenu);
			if (config.isProductPage !== false) {
				safelyEnhance(enhanceAdminOverviews);
				safelyEnhance(enhanceProductNavigation);
				safelyEnhance(enhanceFeatureManager);
			}

			document.addEventListener('click', function (event) {
				if (!event.target.closest('.dp-product-nav__group')) {
					closeAll(null);
				}
			});
			document.addEventListener('keydown', function (event) {
				if (event.key === 'Escape') {
					closeAll(null);
				}
			});
		} finally {
			// PHP marks the initial admin response as pending so the browser never
			// paints the ungrouped menus. Reveal only after the synchronous DOM
			// reorganization is complete, even if one optional enhancement fails.
			if (document.body) {
				document.body.classList.remove('dp-admin-navigation-pending');
				document.body.classList.add('dp-admin-navigation-ready');
			}
		}
	}

	// WordPress prints this file in the footer, after both the sidebar and page
	// markup exist. Run in that same parser turn instead of waiting for the later
	// DOMContentLoaded event, which previously allowed a flat-menu paint.
	if (document.body) {
		init();
	} else if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init, { once: true });
	} else {
		init();
	}
}());
