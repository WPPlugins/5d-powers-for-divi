(function () {
  'use strict';

  const root = document.querySelector('.dp-library-manager');
  if (!root) return;

  const items = Array.from(root.querySelectorAll('[data-dp-library-item]'));
  const buttons = Array.from(root.querySelectorAll('[data-dp-library-filter]'));
  const groups = Array.from(root.querySelectorAll('[data-dp-library-group]'));
  const search = root.querySelector('[data-dp-library-search]');
  const empty = root.querySelector('.dp-library-empty');
  let filter = 'all';

  const refresh = () => {
    const query = String(search?.value || '').trim().toLowerCase();
    let visible = 0;
    items.forEach((item) => {
      const filterText = ` ${item.dataset.filter || ''} `;
      const matchesFilter = filter === 'all' || filterText.includes(` ${filter} `);
      const matchesSearch = !query || String(item.dataset.search || '').includes(query);
      item.hidden = !(matchesFilter && matchesSearch);
      if (!item.hidden) visible += 1;
    });
    groups.forEach((group) => {
      group.hidden = !group.querySelector('[data-dp-library-item]:not([hidden])');
    });
    if (empty) empty.hidden = visible > 0;
  };

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      filter = button.dataset.dpLibraryFilter || 'all';
      buttons.forEach((candidate) => candidate.classList.toggle('is-active', candidate === button));
      refresh();
    });
  });

  search?.addEventListener('input', refresh);
})();
