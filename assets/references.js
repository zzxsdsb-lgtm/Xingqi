/* The reference reader is a separate native modal; the story keeps its state. */
(() => {
  'use strict';
  const dialog = document.querySelector('#referencesDialog');
  const openButton = document.querySelector('#referencesOpen');
  const closeButton = document.querySelector('#referencesClose');
  const scroller = document.querySelector('#referencesScroll');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let closeTimer = 0;
  let returnFocus = null;
  let closing = false;

  function notifyVisibility() {
    document.dispatchEvent(new Event('xingqi:references-visibility'));
  }

  function openReferences(event) {
    event.stopPropagation();
    if (dialog.open) return;
    clearTimeout(closeTimer);
    closing = false;
    returnFocus = document.activeElement;
    document.querySelector('#glyphFloat').classList.remove('visible');
    scroller.scrollTop = 0;
    dialog.showModal();
    openButton.setAttribute('aria-expanded', 'true');
    notifyVisibility();
    scroller.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (dialog.open && !closing) dialog.classList.add('is-visible');
    });
  }

  function closeReferences(event) {
    event?.preventDefault();
    event?.stopPropagation();
    if (!dialog.open || closing) return;
    closing = true;
    dialog.classList.remove('is-visible');
    const finish = () => {
      if (dialog.open) dialog.close();
    };
    if (reducedMotion.matches) finish();
    else closeTimer = setTimeout(finish, 250);
  }

  openButton.addEventListener('click', openReferences);
  closeButton.addEventListener('click', closeReferences);
  dialog.addEventListener('cancel', closeReferences);
  dialog.addEventListener('close', () => {
    clearTimeout(closeTimer);
    closing = false;
    dialog.classList.remove('is-visible');
    openButton.setAttribute('aria-expanded', 'false');
    // The native modal and story input guards keep the underlying position.
    // Do not restore stale pixels: the story may have reflowed after a resize.
    notifyVisibility();
    if (returnFocus?.isConnected && !returnFocus.closest('[inert],[hidden]')) {
      returnFocus.focus({ preventScroll: true });
    }
  });

  // Home/End and arrows scroll the document without reaching the story shortcuts.
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      scroller.scrollTop = event.key === 'Home' ? 0 : scroller.scrollHeight;
    }
  });
  for (const eventName of ['wheel', 'pointerdown', 'pointerup', 'click', 'touchstart', 'touchmove']) {
    dialog.addEventListener(eventName, event => event.stopPropagation(), { passive: true });
  }
})();
