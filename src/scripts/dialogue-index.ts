import { revealReplySection } from './dialogue';

function enableDialogueIndex(nav: HTMLElement) {
  const reading = nav.parentElement!;
  const body = reading.querySelector('.article-body')!;
  const details = nav.querySelector('details')!;
  const summary = details.querySelector('summary')!;
  const position = summary.querySelector('.index-position')!;
  const context = summary.querySelector('.index-context')!;
  const list = nav.querySelector('ol')!;
  const preview = nav.querySelector<HTMLElement>('.index-preview')!;
  const previewTitle = preview.querySelector('strong')!;
  const previewExcerpt = preview.querySelector('p')!;
  const header = document.querySelector<HTMLElement>('[data-site-header]')!;
  const wide = matchMedia(
    '(min-width: 64rem) and (any-hover: hover) and (any-pointer: fine)',
  );
  const entries = [...list.querySelectorAll('a')].map((link) => {
    const target = document.getElementById(link.dataset.target!)!;
    target.setAttribute('data-index-target', '');
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    return {
      target,
      link,
      title: link.querySelector('.index-question')!.textContent!,
    };
  });

  let active = -1;
  let headerOffset = 0;
  let scrollFrame = 0;
  let previewFrame = 0;
  let previewIndex = -1;
  let pointerY: number | undefined;
  let dismissed = false;

  function revealCurrentLink() {
    if (!details.open || active < 0 || pointerY !== undefined) return;
    const item = entries[active].link.getBoundingClientRect();
    const panel = list.getBoundingClientRect();
    if (item.top < panel.top) list.scrollTop += item.top - panel.top;
    else if (item.bottom > panel.bottom)
      list.scrollTop += item.bottom - panel.bottom;
  }

  function updatePosition() {
    scrollFrame = 0;
    const line =
      parseFloat(getComputedStyle(entries[0].target).scrollMarginBlockStart) +
      8;
    const atBottom =
      scrollY > 0 &&
      Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight;
    let current = 0;
    let finalVisible = 0;
    let fragment = -1;
    entries.forEach(({ target, link }, index) => {
      const { top, height } = target.getBoundingClientRect();
      if (!height) return;
      if (top <= line) current = index;
      finalVisible = index;
      if (atBottom && top < innerHeight && link.hash === location.hash)
        fragment = index;
    });
    // A short final section may never reach the reading line near the footer.
    if (atBottom) current = fragment > current ? fragment : finalVisible;
    if (current === active) return;

    entries[active]?.link.removeAttribute('aria-current');
    active = current;
    entries[active].link.setAttribute('aria-current', 'location');
    context.textContent = entries[active].title;
    position.textContent = `${active + 1} / ${entries.length}`;
    summary.setAttribute(
      'aria-label',
      `对话目录，第 ${active + 1} 节，共 ${entries.length} 节`,
    );
    revealCurrentLink();
  }

  function schedulePosition() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updatePosition);
  }

  function drawPreview() {
    previewFrame = 0;
    const focused = entries.findIndex(({ link }) =>
      link.matches(':focus-visible'),
    );
    if (!wide.matches || dismissed || (pointerY === undefined && focused < 0)) {
      for (const { link } of entries) link.style.removeProperty('--proximity');
      nav.removeAttribute('data-preview');
      return;
    }

    const row = entries[0].link.getBoundingClientRect();
    const cursor =
      pointerY === undefined
        ? focused
        : (pointerY - row.top) / row.height - 0.5;
    const nearest = Math.min(
      entries.length - 1,
      Math.max(0, Math.round(cursor)),
    );
    entries.forEach(({ link }, index) => {
      const strength = Math.max(0, 1 - Math.abs(index - cursor) / 2.7) ** 2;
      link.style.setProperty('--proximity', String(strength));
    });

    if (nearest !== previewIndex) {
      const { title, link } = entries[nearest];
      previewTitle.textContent = title;
      previewTitle.scrollTop = 0;
      previewExcerpt.textContent = link.dataset.excerpt ?? '';
      previewIndex = nearest;
    }
    const panel = nav.getBoundingClientRect();
    const viewport = document.documentElement.clientHeight;
    const height = preview.offsetHeight;
    const center = row.top + row.height * (nearest + 0.5);
    const top = Math.max(
      headerOffset + 12,
      Math.min(center - height / 2, viewport - height - 12),
    );
    preview.style.setProperty('--preview-y', `${top - panel.top}px`);
    nav.setAttribute('data-preview', '');
  }

  function schedulePreview() {
    if (!previewFrame) previewFrame = requestAnimationFrame(drawPreview);
  }

  function layout() {
    const { position, top } = getComputedStyle(header);
    headerOffset =
      position === 'sticky' || position === 'fixed'
        ? Math.max(0, header.offsetHeight + (parseFloat(top) || 0))
        : 0;
    reading.style.setProperty('--dialogue-header-offset', `${headerOffset}px`);
    nav.toggleAttribute('data-rail', wide.matches);
    schedulePosition();
    schedulePreview();
  }

  function clearPointer() {
    pointerY = undefined;
    schedulePreview();
    revealCurrentLink();
  }

  nav.dataset.ready = '';
  details.open = wide.matches;
  layout();
  wide.addEventListener('change', () => {
    pointerY = undefined;
    dismissed = false;
    details.open = wide.matches;
    layout();
  });
  window.addEventListener('resize', layout);
  window.addEventListener('scroll', schedulePosition, { passive: true });
  window.addEventListener('pageshow', schedulePosition);
  window.addEventListener('hashchange', schedulePosition);
  document.addEventListener('toggle', schedulePosition, true);
  const size = new ResizeObserver((observations) => {
    if (observations.some(({ target }) => target === header)) layout();
    else schedulePosition();
  });
  size.observe(header);
  size.observe(body);

  list.addEventListener('pointerenter', move);
  list.addEventListener('pointermove', move);
  function move(event: PointerEvent) {
    if (!wide.matches || event.pointerType === 'touch') return;
    pointerY = event.clientY;
    dismissed = false;
    schedulePreview();
  }
  nav.addEventListener('pointerleave', clearPointer);
  nav.addEventListener('pointercancel', clearPointer);
  list.addEventListener('scroll', schedulePreview, { passive: true });
  nav.addEventListener('focusin', () => {
    dismissed = false;
    schedulePreview();
  });
  nav.addEventListener('focusout', schedulePreview);

  details.addEventListener('toggle', revealCurrentLink);
  function dismissOutside(event: Event) {
    if (
      !wide.matches &&
      details.open &&
      !details.contains(event.target as Node)
    )
      details.open = false;
  }
  document.addEventListener('click', dismissOutside);
  document.addEventListener('focusin', dismissOutside);
  list.addEventListener('mousedown', (event) => {
    // Safari can move focus out of the compact menu before the link gets its click.
    if (!wide.matches && activatedLink(event)) event.preventDefault();
  });
  list.addEventListener('click', (event) => {
    const link = activatedLink(event);
    if (!link) return;
    revealReplySection(document.getElementById(link.dataset.target!)!);
    // WebKit needs the link to stay rendered until its default navigation runs.
    if (!wide.matches)
      requestAnimationFrame(() => {
        if (!wide.matches) details.open = false;
      });
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (wide.matches && nav.hasAttribute('data-preview')) {
      dismissed = true;
      schedulePreview();
    } else if (
      !wide.matches &&
      details.open &&
      details.contains(document.activeElement)
    ) {
      details.open = false;
      summary.focus();
    }
  });
}

const nav = document.querySelector<HTMLElement>('.dialogue-index');
if (nav) enableDialogueIndex(nav);

function activatedLink(event: MouseEvent) {
  if (
    event.button ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;
  if (event.target instanceof Element)
    return event.target.closest<HTMLAnchorElement>('a[data-target]');
}
