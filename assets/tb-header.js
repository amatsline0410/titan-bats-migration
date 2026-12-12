import { Component } from '@theme/component';
import '@theme/theme-drawer';
import { getScrollContainer, getScrollTop, getScrollEventTarget, scrollContainerMediaQuery } from '@theme/scroll-container';

/**
 * Pattern header presentation; cart state remains owned by Horizon.
 * @typedef {object} HeaderRefs
 * @property {HTMLElement} [header]
 * @property {HTMLElement} [inner]
 * @property {HTMLElement} [navigation]
 * @property {HTMLFormElement} [search]
 * @property {HTMLAnchorElement} [searchLink]
 * @property {HTMLElement} [actions]
 * @property {HTMLElement} [progress]
 * @property {HTMLButtonElement} [burger]
 * @property {HTMLDialogElement} [drawer]
 * @extends {Component<HeaderRefs>}
 */
class PatternHeader extends Component {
  #controller;
  #frame = 0;
  #overflow;
  #scrollTarget;
  #resizeObserver;
  #scrollPosition = 0;
  #expandedHeaderHeight = 0;
  /** @type {HTMLElement | null} */
  #section = null;
  /** @type {HTMLElement | null} */
  #focusedSearchControl = null;

  connectedCallback() {
    super.connectedCallback();
    this.#connect();
  }

  updatedCallback() {
    this.#disconnect();
    super.updatedCallback();
    this.#connect();
  }

  disconnectedCallback() {
    this.closeMenu();
    this.#disconnect();
    super.disconnectedCallback();
  }

  #connect() {
    this.#section = this.closest('.tb-section-header');
    this.#controller = new AbortController();
    const { signal } = this.#controller;
    this.#bindScrollTarget();
    scrollContainerMediaQuery.addEventListener('change', this.#bindScrollTarget, { signal });
    window.addEventListener('resize', this.#resize, { signal });
    this.refs.drawer?.addEventListener('close', this.#menuClosed, { signal });
    document.addEventListener('pointerdown', this.#dismissDropdowns, { signal });
    document.addEventListener('focusin', this.#dismissDropdowns, { signal });
    document.addEventListener('focusin', this.#rememberSearchFocus, { signal });
    this.addEventListener('keydown', this.#dropdownKeydown, { signal });
    this.addEventListener('toggle', this.#dropdownToggled, { capture: true, signal });
    this.addEventListener('load', this.#resize, { capture: true, signal });
    document.fonts.addEventListener('loadingdone', this.#resize, { signal });
    this.#resizeObserver = new ResizeObserver(this.#resize);
    if (this.refs.inner) this.#resizeObserver.observe(this.refs.inner);
    this.#resize();
    this.#schedule();
    this.#syncMenu();
  }

  #disconnect() {
    this.#controller?.abort();
    this.#resizeObserver?.disconnect();
    this.#scrollTarget?.removeEventListener('scroll', this.#schedule);
    this.#scrollTarget = undefined;
    this.#focusedSearchControl = null;
    this.#section?.style.removeProperty('--tb-header-expanded-height');
    this.#section = null;
    this.#expandedHeaderHeight = 0;
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#restoreOverflow();
  }

  #bindScrollTarget = () => {
    this.#scrollTarget?.removeEventListener('scroll', this.#schedule);
    this.#scrollTarget = getScrollEventTarget();
    this.#scrollPosition = getScrollTop();
    this.#scrollTarget.addEventListener('scroll', this.#schedule, { passive: true });
    this.#schedule();
  };

  #schedule = () => {
    if (!this.#frame) this.#frame = requestAnimationFrame(this.#render);
  };

  #resize = () => {
    const { inner, navigation, search, searchLink, actions } = this.refs;
    const navigationHidden = this.hasAttribute('data-nav-hidden');
    // CSS can hide the focused search control before the resize event runs.
    const active = document.activeElement === document.body ? this.#focusedSearchControl : document.activeElement;
    // Measure the single row synchronously, then restore the appropriate layout
    // before paint. Only mobile uses the drawer; larger screens keep their links.
    this.removeAttribute('data-nav-collapsed');
    this.removeAttribute('data-nav-stacked');
    this.removeAttribute('data-nav-hidden');
    const mobile = window.innerWidth <= Number(this.dataset.mobileBreakpoint);
    let stacked = !mobile && Boolean(navigation) && window.innerWidth <= Number(this.dataset.collapseBreakpoint);
    if (!mobile && !stacked && inner && navigation) {
      const items = [...inner.children].filter((item) => getComputedStyle(item).display !== 'none');
      const gap = Number.parseFloat(getComputedStyle(inner).columnGap) || 0;
      const needed = items.reduce((width, item) => width + item.getBoundingClientRect().width, 0) + gap * (items.length - 1);
      stacked = needed > inner.clientWidth;
    }
    this.toggleAttribute('data-nav-collapsed', mobile);
    this.toggleAttribute('data-nav-stacked', stacked);
    // Reserve the expanded row's space in the sticky section. Otherwise hiding
    // it changes scroll anchoring and looks like an upward scroll on the next frame.
    this.#expandedHeaderHeight = stacked ? this.refs.header?.getBoundingClientRect().height || 0 : 0;
    if (this.#expandedHeaderHeight) this.#section?.style.setProperty('--tb-header-expanded-height', `${this.#expandedHeaderHeight}px`);
    else this.#section?.style.removeProperty('--tb-header-expanded-height');
    this.toggleAttribute('data-nav-hidden', stacked && navigationHidden);
    // Keep keyboard and reading order aligned with the visible rows, using one
    // navigation instance so open disclosures and merchant block IDs stay intact.
    if (inner && navigation) {
      const before = stacked ? null : search || actions || null;
      if (navigation.nextElementSibling !== before) {
        const focused = navigation.contains(document.activeElement) ? document.activeElement : null;
        if (typeof inner.moveBefore === 'function') inner.moveBefore(navigation, before);
        else inner.insertBefore(navigation, before);
        if (focused instanceof HTMLElement && document.activeElement !== focused) focused.focus({ preventScroll: true });
      }
    }
    if (!stacked && active instanceof HTMLElement && search?.contains(active)) searchLink?.focus({ preventScroll: true });
    else if (stacked && active === searchLink) search?.querySelector('input')?.focus({ preventScroll: true });
    if (!mobile) this.closeMenu();
    for (const menu of this.querySelectorAll('details[data-tb-menu][open]')) this.#positionDropdown(menu);
    this.#schedule();
  };

  #render = () => {
    this.#frame = 0;
    const container = getScrollContainer();
    const scrollTop = getScrollTop();
    const max = Math.max(0, container.scrollHeight - container.clientHeight);
    const position = Math.max(0, Math.min(max, scrollTop));
    if (this.refs.progress) this.refs.progress.style.width = (max > 0 ? Math.min(100, Math.max(0, scrollTop / max * 100)) : 0) + '%';
    this.refs.header?.classList.toggle('is-stuck', scrollTop > Number(this.dataset.stuckOffset));
    const navigation = this.refs.navigation;
    const interacting = navigation?.contains(document.activeElement) || navigation?.querySelector('details[open]');
    const canHide = this.dataset.sticky === 'true' && this.hasAttribute('data-nav-stacked') && !interacting;
    const nearTop = position <= Math.max(Number(this.dataset.stuckOffset), this.#expandedHeaderHeight || this.refs.header?.offsetHeight || 0);
    const distance = position - this.#scrollPosition;
    if (!canHide || nearTop) {
      this.removeAttribute('data-nav-hidden');
      this.#scrollPosition = position;
    } else if (Math.abs(distance) >= 8) {
      this.toggleAttribute('data-nav-hidden', distance > 0);
      this.#scrollPosition = position;
    }
    if (this.refs.drawer?.open) this.#positionDrawer();
  };

  #positionDrawer() {
    const bottom = this.refs.header?.getBoundingClientRect().bottom ?? 0;
    this.style.setProperty('--tb-drawer-top', `${Math.max(0, bottom)}px`);
  }

  /** Opens Horizon's existing cart drawer, retaining the link fallback before upgrade. @param {MouseEvent} event */
  openCart(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const drawer = document.getElementById('cart-drawer');
    if (!drawer || typeof drawer.toggle !== 'function') return;
    event.preventDefault();
    this.closeMenu();
    drawer.toggle();
  }

  /** Toggles the native modal menu. */
  toggleMenu() {
    const { drawer } = this.refs;
    if (!drawer) return;
    if (drawer.open) {
      this.closeMenu();
    } else {
      this.#positionDrawer();
      drawer.showModal();
      this.#syncMenu();
    }
  }

  /** Closes the menu; the native dialog restores the trigger's focus. */
  closeMenu() {
    if (this.refs.drawer?.open) this.refs.drawer.close();
    this.#syncMenu();
  }

  /** @param {MouseEvent} event */
  handleMenuClick(event) {
    const target = event.composedPath()[0];
    if (target instanceof Element && target.closest('a[href]')) this.closeMenu();
  }

  /** @param {Event} event */
  #rememberSearchFocus = (event) => {
    const target = event.composedPath()[0];
    if (target instanceof Node && this.contains(target)) this.removeAttribute('data-nav-hidden');
    this.#focusedSearchControl = target instanceof HTMLElement && (target === this.refs.searchLink || this.refs.search?.contains(target)) ? target : null;
  };

  /** @param {Event} event */
  #dismissDropdowns = (event) => {
    const target = event.composedPath()[0];
    if (!(target instanceof Node)) return;
    for (const menu of this.querySelectorAll('details[data-tb-menu][open]')) {
      if (!menu.contains(target)) menu.removeAttribute('open');
    }
  };

  /** @param {KeyboardEvent} event */
  #dropdownKeydown = (event) => {
    if (event.key !== 'Escape' || !(event.target instanceof Element)) return;
    const menu = event.target.closest('details[data-tb-menu][open]');
    if (!menu || !this.contains(menu)) return;
    event.preventDefault();
    event.stopPropagation();
    menu.removeAttribute('open');
    menu.querySelector('summary')?.focus();
  };

  /** @param {Event} event */
  #dropdownToggled = (event) => {
    const current = event.target;
    if (!(current instanceof HTMLDetailsElement) || !current.matches('[data-tb-menu]') || !current.open) return;
    for (const menu of this.querySelectorAll('details[data-tb-menu][open]')) {
      if (menu !== current) menu.removeAttribute('open');
    }
    this.#positionDropdown(current);
  };

  /** Keep dropdowns inside the viewport when a second-row trigger sits near an edge. @param {Element} menu */
  #positionDropdown(menu) {
    const panel = menu.querySelector('.tb-menu__panel');
    if (!(panel instanceof HTMLElement)) return;
    panel.style.removeProperty('translate');
    if (!this.hasAttribute('data-nav-stacked')) return;
    const bounds = panel.getBoundingClientRect();
    const inset = 16;
    const offset = Math.max(inset - bounds.left, Math.min(0, document.documentElement.clientWidth - inset - bounds.right));
    if (offset) panel.style.translate = `${offset}px 0`;
  }

  #menuClosed = () => this.#syncMenu();

  #syncMenu() {
    const open = this.refs.drawer?.open ?? false;
    this.refs.burger?.setAttribute('aria-expanded', String(open));
    this.refs.burger?.setAttribute('aria-label', (open ? this.dataset.menuCloseLabel : this.dataset.menuOpenLabel) || '');
    if (open && this.#overflow === undefined) {
      this.#overflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    } else if (!open) {
      this.#restoreOverflow();
    }
  }

  #restoreOverflow() {
    if (this.#overflow === undefined) return;
    document.body.style.overflow = this.#overflow;
    this.#overflow = undefined;
  }
}

if (!customElements.get('tb-header-component')) customElements.define('tb-header-component', PatternHeader);
