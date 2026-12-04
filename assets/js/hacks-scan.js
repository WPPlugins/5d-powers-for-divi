/* global diviPowersHacksScan */
(function () {
	'use strict';

	const panel = document.getElementById('divi-powers-hacks-progress');
	const rows = document.querySelector('#divi-powers-hacks-results tbody');
	if (!panel || !rows || typeof diviPowersHacksScan === 'undefined') {
		return;
	}

	const config = diviPowersHacksScan;
	const report = document.getElementById('dp-hacks-fallback');
	const wizard = document.getElementById('dp-hacks-wizard');
	const records = [...config.records];
	const progress = panel.querySelector('progress');
	const percent = panel.querySelector('[data-scan-percent]');
	const status = panel.querySelector('[role="status"]');
	const retry = panel.querySelector('button');
	const fallback = document.getElementById('divi-powers-hacks-next');
	const empty = document.getElementById('divi-powers-hacks-empty');
	const total = Number(panel.dataset.total);
	const through = panel.dataset.through;
	let after = Number(panel.dataset.after);
	let scanned = Number(panel.dataset.scanned);
	let matched = Number(panel.dataset.matched);
	let more = panel.dataset.more === '1';

	function format(message, ...counts) {
		return message.replace(/%(\d+)\$d/g, (_, index) => counts[index - 1].toLocaleString());
	}

	async function run() {
		retry.hidden = true;
		if (wizard) report.hidden = true;
		if (fallback) {
			fallback.hidden = true;
		}
		while (more) {
			progress.value = Math.min(scanned, total);
			if (percent) {
				percent.textContent = Math.min(99, Math.floor(100 * scanned / Math.max(1, total))) + '%';
			}
			status.textContent = format(config.progress, scanned, total, matched);
			const controller = new AbortController();
			const timeout = setTimeout(() => controller.abort(), 30000);
			try {
				const response = await fetch(config.url, {
					method: 'POST',
					credentials: 'same-origin',
					signal: controller.signal,
					body: new URLSearchParams({
						action: 'divi_powers_hacks_scan_batch',
						nonce: config.nonce,
						after: String(after),
						through: through
					})
				});
				const result = await response.json();
				const batch = result.data;
				if (!response.ok || !result.success || (batch.more && batch.after <= after)) {
					throw new Error('Scan batch failed.');
				}
				rows.insertAdjacentHTML('beforeend', batch.html);
				records.push(...batch.records);
				after = batch.after;
				scanned += batch.scanned;
				matched += batch.matched;
				more = batch.more;
			} catch {
				status.textContent = format(config.progress, scanned, total, matched) + ' ' + config.failed;
				retry.hidden = false;
				if (fallback) fallback.hidden = false;
				if (report) report.hidden = false;
				return;
			} finally {
				clearTimeout(timeout);
			}
		}

		progress.value = progress.max;
		if (percent) {
			percent.textContent = '100%';
		}
		status.textContent = format(config.complete, scanned, matched);
		if (empty) {
			empty.hidden = matched > 0;
		}
		document.dispatchEvent(new CustomEvent('dp-hacks-scan-complete', { detail: { records } }));
		if (report && wizard?.hidden) report.hidden = false;
	}

	retry.addEventListener('click', run);
	run();
}());
