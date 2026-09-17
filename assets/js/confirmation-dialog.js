(function () {
	'use strict';

	if (window.DiviPowersDialog) {
		return;
	}

	var config = window.DiviPowersDialogConfig || {};
	var active = null;
	var lastFocus = null;
	var modal = null;
	var messageNode = null;
	var inputWrap = null;
	var input = null;
	var cancelButton = null;
	var confirmButton = null;

	function ensureStyles() {
		if (document.getElementById('divi-powers-confirmation-dialog-styles')) {
			return;
		}

		var style = document.createElement('style');
		style.id = 'divi-powers-confirmation-dialog-styles';
		style.textContent = '.dp-confirm-dialog[hidden],.dp-confirm-dialog__input[hidden]{display:none!important}.dp-confirm-dialog{position:fixed;inset:0;z-index:1000000;display:grid;place-items:center;padding:24px;box-sizing:border-box}.dp-confirm-dialog__backdrop{position:absolute;inset:0;background:rgba(19,14,35,.68);backdrop-filter:blur(3px)}.dp-confirm-dialog__card{position:relative;width:min(460px,100%);padding:24px;border:1px solid rgba(109,61,245,.2);border-radius:14px;background:#fff;color:#242232;box-shadow:0 24px 70px rgba(20,14,42,.28)}.dp-confirm-dialog__eyebrow{display:block;margin:0 0 6px;color:#6840cf;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.dp-confirm-dialog__card h2{margin:0 0 10px;color:#242232;font-size:22px;line-height:1.25}.dp-confirm-dialog__message{margin:0;color:#625d6d;font-size:14px;line-height:1.55}.dp-confirm-dialog__input{display:grid;gap:6px;margin-top:18px}.dp-confirm-dialog__input span{font-size:12px;font-weight:700}.dp-confirm-dialog__input input{box-sizing:border-box;width:100%;min-height:42px;padding:8px 10px;border:1px solid #cfc8dc;border-radius:7px;background:#fff;color:#242232}.dp-confirm-dialog__actions{display:flex;justify-content:flex-end;gap:9px;margin-top:22px}.dp-confirm-dialog__actions button{min-height:38px;padding:0 15px;border:1px solid #cfc8dc;border-radius:7px;background:#fff;color:#312b3b;font-weight:700;cursor:pointer}.dp-confirm-dialog__actions .button-primary{border-color:#6840cf;background:#6840cf;color:#fff}.dp-confirm-dialog__actions button:focus-visible,.dp-confirm-dialog__input input:focus-visible{outline:3px solid rgba(104,64,207,.35);outline-offset:2px}.dp-confirm-dialog-open{overflow:hidden}@media(max-width:520px){.dp-confirm-dialog{align-items:end;padding:12px}.dp-confirm-dialog__card{padding:21px;border-radius:14px 14px 10px 10px}.dp-confirm-dialog__actions{display:grid;grid-template-columns:1fr 1fr}.dp-confirm-dialog__actions button{width:100%}}';
		document.head.appendChild(style);
	}

	function finish(value) {
		if (!active) {
			return;
		}

		var resolve = active.resolve;
		active = null;
		modal.hidden = true;
		document.body.classList.remove('dp-confirm-dialog-open');
		if (lastFocus && typeof lastFocus.focus === 'function') {
			lastFocus.focus();
		}
		lastFocus = null;
		resolve(value);
	}

	function ensureModal() {
		if (modal) {
			return;
		}

		ensureStyles();
		modal = document.createElement('div');
		modal.className = 'dp-confirm-dialog';
		modal.hidden = true;
		modal.innerHTML = '<div class="dp-confirm-dialog__backdrop" data-dp-dialog-cancel></div><section class="dp-confirm-dialog__card" role="alertdialog" aria-modal="true" aria-labelledby="dp-confirm-dialog-title" aria-describedby="dp-confirm-dialog-message"><span class="dp-confirm-dialog__eyebrow"></span><h2 id="dp-confirm-dialog-title"></h2><p class="dp-confirm-dialog__message" id="dp-confirm-dialog-message"></p><label class="dp-confirm-dialog__input" hidden><span></span><input type="text"></label><div class="dp-confirm-dialog__actions"><button type="button" data-dp-dialog-cancel></button><button type="button" class="button-primary" data-dp-dialog-confirm></button></div></section>';
		document.body.appendChild(modal);

		modal.querySelector('.dp-confirm-dialog__eyebrow').textContent = config.eyebrow || 'Please confirm';
		modal.querySelector('#dp-confirm-dialog-title').textContent = config.title || 'Continue with this action?';
		messageNode = modal.querySelector('.dp-confirm-dialog__message');
		inputWrap = modal.querySelector('.dp-confirm-dialog__input');
		inputWrap.querySelector('span').textContent = config.inputLabel || 'New value';
		input = inputWrap.querySelector('input');
		cancelButton = modal.querySelector('.dp-confirm-dialog__actions [data-dp-dialog-cancel]');
		confirmButton = modal.querySelector('[data-dp-dialog-confirm]');

		Array.prototype.forEach.call(modal.querySelectorAll('[data-dp-dialog-cancel]'), function (button) {
			button.addEventListener('click', function () {
				finish(active && active.mode === 'prompt' ? null : false);
			});
		});
		confirmButton.addEventListener('click', function () {
			finish(active && active.mode === 'prompt' ? input.value : true);
		});
		modal.addEventListener('keydown', function (event) {
			if (event.key === 'Escape') {
				event.preventDefault();
				finish(active && active.mode === 'prompt' ? null : false);
				return;
			}
			if (event.key !== 'Tab') {
				return;
			}
			var controls = Array.prototype.filter.call(modal.querySelectorAll('button,input'), function (element) {
				return !element.hidden && !element.closest('[hidden]');
			});
			if (!controls.length) {
				return;
			}
			var first = controls[0];
			var last = controls[controls.length - 1];
			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first.focus();
			}
		});
	}

	function open(mode, message, defaultValue, options) {
		ensureModal();
		if (active) {
			finish(active.mode === 'prompt' ? null : false);
		}

		options = options || {};
		lastFocus = document.activeElement;
		messageNode.textContent = String(message || '');
		inputWrap.hidden = mode !== 'prompt';
		input.value = mode === 'prompt' ? String(defaultValue || '') : '';
		cancelButton.textContent = options.cancelLabel || config.cancelLabel || 'Cancel';
		confirmButton.textContent = options.confirmLabel || config.confirmLabel || 'Continue';
		modal.hidden = false;
		document.body.classList.add('dp-confirm-dialog-open');

		return new Promise(function (resolve) {
			active = { mode: mode, resolve: resolve };
			window.requestAnimationFrame(function () {
				(mode === 'prompt' ? input : confirmButton).focus();
				if (mode === 'prompt') {
					input.select();
				}
			});
		});
	}

	window.DiviPowersDialog = {
		confirm: function (message, options) {
			return open('confirm', message, '', options);
		},
		prompt: function (message, defaultValue, options) {
			return open('prompt', message, defaultValue, options);
		}
	};

	document.addEventListener('submit', function (event) {
		var form = event.target.closest('form[data-dp-confirm]');
		if (!form) {
			return;
		}
		if (form.dataset.dpConfirmApproved === '1') {
			delete form.dataset.dpConfirmApproved;
			return;
		}
		event.preventDefault();
		var submitter = event.submitter || null;
		window.DiviPowersDialog.confirm(form.dataset.dpConfirm).then(function (confirmed) {
			if (!confirmed) {
				return;
			}
			form.dataset.dpConfirmApproved = '1';
			if (typeof form.requestSubmit === 'function') {
				form.requestSubmit(submitter || undefined);
			} else {
				HTMLFormElement.prototype.submit.call(form);
			}
		});
	});

	document.addEventListener('click', function (event) {
		var link = event.target.closest('a[data-dp-confirm]');
		if (!link) {
			return;
		}
		event.preventDefault();
		window.DiviPowersDialog.confirm(link.dataset.dpConfirm).then(function (confirmed) {
			if (confirmed) {
				window.location.assign(link.href);
			}
		});
	});
}());
