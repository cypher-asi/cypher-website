export function bindDropGallery(root: HTMLElement) {
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const surface = get('[data-spin]');
  const stage = get('[data-stage]');
  const subject = get<HTMLImageElement>('[data-subject]');
  const zoom = get<HTMLDialogElement>('[data-zoom]');
  const expand = get<HTMLButtonElement>('[data-expand-view]');
  const save = get<HTMLButtonElement>('[data-save]');
  const message = get('[data-feedback]');
  const abort = new AbortController();
  const { signal } = abort;
  const key = 'wilder.preview.' + root.dataset.dropProduct;
  let frame = 0;
  let origin: { id: number; x: number; start: number } | undefined;
  const cache = new Map<number, HTMLImageElement>();
  const normalize = (n: number) => ((n % 72) + 72) % 72;
  let revision = 0;
  function request(n: number, priority: 'low' | 'high' = 'low') {
    n = normalize(n);
    let photo = cache.get(n);
    if (!photo) {
      photo = new Image();
      photo.decoding = 'async';
      photo.fetchPriority = priority;
      photo.onerror = () => cache.delete(n);
      photo.src = surface.dataset.folder + String(n).padStart(4, '0') + '.webp';
      cache.set(n, photo);
    }
    if (priority === 'high') photo.fetchPriority = priority;
    return photo;
  }
  function preload() {
    for (const offset of [1, -1, 2, -2]) request(frame + offset);
  }
  // Do not clear the visible image while the next angle is being decoded.
  function setView(n: number) {
    frame = normalize(n);
    const version = ++revision;
    const photo = request(frame, 'high');
    const paint = () => {
      if (signal.aborted || revision !== version || !photo.naturalWidth) return;
      subject.src = photo.src;
      const deg = (frame * 5 + 325) % 360;
      subject.alt = 'Sand and smoke VIBESHIFT goggles at ' + deg + ' degrees';
      surface.setAttribute('aria-valuenow', String(deg));
      surface.setAttribute('aria-valuetext', deg + ' degrees');
      preload();
    };
    if (photo.decode) void photo.decode().then(paint).catch(() => {});
    else if (photo.complete) paint();
    else photo.addEventListener('load', paint, {once: true, signal});
  }
  const step = (n: number) => setView((frame+n+72)%72);
  surface.addEventListener('pointerenter', preload, {signal});
  surface.addEventListener('focus', preload, {signal});
  surface.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    preload();
    origin = {id: event.pointerId, x: event.clientX, start: frame};
    surface.setPointerCapture(event.pointerId);
  }, {signal});
  surface.addEventListener('pointermove', event => {
    if (!origin || event.pointerId !== origin.id) return;
    const offset = Math.round((origin.x-event.clientX)*72/Math.max(280,surface.clientWidth));
    const next = ((origin.start+offset)%72+72)%72;
    if (next !== frame) setView(next);
  }, {signal});
  surface.addEventListener('lostpointercapture', () => {origin = undefined;}, {signal});
  surface.addEventListener('keydown', event => {
    if (event.key==='ArrowLeft' || event.key==='ArrowDown') step(-1);
    else if (event.key==='ArrowRight' || event.key==='ArrowUp') step(1);
    else if (event.key==='Home') setView(7);
    else if (event.key==='End') setView(6);
    else return;
    event.preventDefault();
  }, {signal});

  const anchor = stage.nextSibling;
  const parent = stage.parentElement!;
  function restore() {
    if (stage.parentElement === zoom) parent.insertBefore(stage,anchor);
    expand.title = 'Expand product view';
    expand.setAttribute('aria-label',expand.title);
  }
  expand.addEventListener('click', () => {
    if (zoom.open) {zoom.close();return;}
    zoom.append(stage);
    expand.title = 'Close expanded view';
    expand.setAttribute('aria-label',expand.title);
    zoom.showModal();
    surface.focus();
  }, {signal});
  zoom.addEventListener('close', () => {restore();expand.focus();}, {signal});

  const lightbox = root.querySelector<HTMLDialogElement>('[data-editorial-dialog]');
  if (lightbox) {
    const cards = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-editorial]'));
    const view = get('[data-editorial-photo]');
    let current = 0;
    function showCard(index: number) {
      current = (index + cards.length) % cards.length;
      const photo = cards[current].querySelector('img')!.cloneNode() as HTMLImageElement;
      photo.loading = 'eager';
      view.replaceChildren(photo);
    }
    cards.forEach((card,i) => card.addEventListener('click', () => {
      showCard(i);
      lightbox.showModal();
    }, {signal}));
    get('[data-editorial-close]').addEventListener('click', () => lightbox.close(), {signal});
    lightbox.addEventListener('click', e => { if(e.target === lightbox) lightbox.close(); }, {signal});
    lightbox.addEventListener('close', () => view.replaceChildren(), {signal});
    lightbox.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      showCard(current + (e.key === 'ArrowRight' ? 1 : -1));
    }, {signal});
    let start: Touch | undefined;
    lightbox.addEventListener('touchstart', e => {
      start = e.touches.length === 1 ? e.touches[0] : undefined;
    }, {signal});
    lightbox.addEventListener('touchend', e => {
      if (!start || e.touches.length) return;
      const dx = e.changedTouches[0].clientX - start.clientX;
      const dy = e.changedTouches[0].clientY - start.clientY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) showCard(current + (dx < 0 ? 1 : -1));
      start = undefined;
    }, {signal});
  }
  // The preview has no catalog SKU. Keep purchase intent on the availability details.
  get('[data-buy]').addEventListener('click', () => {
    const availability = get<HTMLDetailsElement>('#drop-availability');
    availability.open = true;
    get('#drop-availability summary').focus({preventScroll:true});
    availability.scrollIntoView?.({block:'nearest'});
  }, {signal});

  function mark(on: boolean) {
    save.setAttribute('aria-pressed',String(on));
    get('[data-save-label]').textContent = on ? 'Saved' : 'Save';
    save.title = on ? 'Remove from saved' : 'Save on this device';
    save.setAttribute('aria-label',save.title);
  }
  try { mark(localStorage.getItem(key)==='1'); } catch { mark(false); }
  save.addEventListener('click', () => {
    const on = save.getAttribute('aria-pressed') !== 'true';
    mark(on);
    try {
      if (on) localStorage.setItem(key,'1');
      else localStorage.removeItem(key);
      message.textContent = on ? 'Saved on this device.' : 'Removed from saved.';
    } catch {
      message.textContent = on ? 'Saved for this visit.' : 'Removed from saved.';
    }
  }, {signal});
  return () => {
    abort.abort();
    restore();
    cache.clear();
  };
}
