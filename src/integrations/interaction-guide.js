export function createInteractionGuide({ button, dialog, voiceButton, autoShow, onTheme, onOpen = () => {} }) {
  const sing = dialog.querySelector('[data-guide-sing]');
  const more = dialog.querySelector('.guide-more');
  if (voiceButton.disabled) {
    sing.hidden = true;
    dialog.querySelector('[data-guide-voice-tip]').textContent = '這個瀏覽器無法開啟麥克風。輕點聖誕樹，也可以累積祝福、點亮星光。';
  }

  function open() {
    if (dialog.open) return;
    onOpen();
    more.open = false;
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  // Consume the welcome on the first completed entrance, even on a deep link.
  function welcome() {
    if (!autoShow) return;
    autoShow = false;
    if (!dialog.ownerDocument.querySelector('dialog[open]')) open();
  }

  function choose(event) {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
      return;
    }
    const option = event.target.closest('button');
    if (!option) return;
    if (option.matches('[data-close-guide], [data-guide-explore]')) dialog.close();
    if (option === sing && !voiceButton.disabled) {
      dialog.close();
      voiceButton.focus({ preventScroll: true });
      voiceButton.click();
    }
    if (!option.hasAttribute('data-tree-theme')) return;
    onTheme(option.dataset.treeTheme);
    dialog.querySelectorAll('[data-tree-theme]').forEach(b => b.setAttribute('aria-pressed', String(b === option)));
  }

  button.addEventListener('click', open);
  dialog.addEventListener('click', choose);
  return {
    welcome,
    dispose() {
      if (dialog.open) dialog.close();
      button.removeEventListener('click', open);
      dialog.removeEventListener('click', choose);
    },
  };
}
