'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Maximize, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import styles from './VibeshiftHero.module.css';

export const media = 'https://assets.wilderworldinfra.net/clothing/wokeley';
const portrait = '(max-aspect-ratio: 4/5)';
// The single on-chain edition this drop sells. Live availability (cap minus minted)
// is read from chain via the drops API; before it loads we show the full edition.
const DROP_PRODUCT_ID = 'EYWR_016';
const DROP_VARIANT_ID = 'MAT-EYWR_016-sand';
const EDITION_TOTAL = 100;

export function Edition({ product = false }: { product?: boolean }) {
  const [live, setLive] = useState<{ remaining: number; total: number } | null>(null);
  useEffect(() => {
    let active = true;
    fetch(`/api/store/drops/availability?productId=${DROP_PRODUCT_ID}&variantId=${DROP_VARIANT_ID}`)
      .then(response => (response.ok ? response.json() : null))
      .then(data => { if (active && data && typeof data.remaining === 'number') setLive({ remaining: data.remaining, total: data.total }); })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  const total = live?.total ?? EDITION_TOTAL;
  const remaining = live?.remaining ?? total;
  return <div className={product ? `${styles.stock} ${styles.purchase}` : styles.stock}
    role="group" aria-label={product ? 'Edition availability' : `${remaining} remaining out of an edition of ${total}`}
    style={{ '--left': `${remaining / total * 100}%` } as CSSProperties}>
    {product && <span className={styles.stat}>Edition <span className={styles.figure}>{total}</span></span>}
    <span className={styles.stat}>Remaining <span className={styles.figure}>
      {remaining}{!product && <span className={styles.secondary}> / {total}</span>}
    </span></span>
    <span aria-hidden className={styles.meter} />
  </div>;
}

export function Film({ controls = false, mediaBase = media, label = 'WOKELEY VIBESHIFT film' }: { controls?: boolean; mediaBase?: string; label?: string }) {
  const player = useRef<HTMLVideoElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const video = player.current!;
    const root = panel.current!;
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const layout = window.matchMedia?.(portrait);
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let visible = !controls;
    let pausedByUser = false;
    let manual = false;
    const sync = () => {
      root.dataset.paused = String(video.paused);
      root.dataset.muted = String(video.muted);
      root.querySelector('[data-play]')?.setAttribute('aria-label', video.paused ? 'Play film' : 'Pause film');
      root.querySelector('[data-sound]')?.setAttribute('aria-label', video.muted ? 'Enable sound' : 'Mute sound');
    };
    const update = () => {
      if (document.fullscreenElement === video) return;
      if (!visible || document.hidden || pausedByUser || (motion?.matches && !manual)) {
        if (!video.paused) video.pause();
      } else if (video.paused) {
        void video.play()?.catch(sync);
      }
    };
    function playPause() {
      pausedByUser = !video.paused;
      manual = !pausedByUser;
      if (pausedByUser) video.pause();
      else void video.play()?.catch(sync);
    }
    function resetLayout() {
      delete root.dataset.playing;
      video.load();
      update();
    }
    const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.15;
      update();
    }, { threshold: [0, 0.15] }) : null;
    if (controls) {
      video.controls = false;
      root.querySelector('[data-play]')!.addEventListener('click', playPause, options);
      root.querySelector('[data-sound]')!.addEventListener('click', () => { video.muted = !video.muted; }, options);
      root.querySelector('[data-expand]')!.addEventListener('click', async () => {
        const ios = video as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
        try {
          if (document.fullscreenEnabled) await video.requestFullscreen();
          else if (ios.webkitEnterFullscreen) ios.webkitEnterFullscreen();
          else video.controls = true;
        } catch { video.controls = true; }
      }, options);
      video.addEventListener('click', () => { if (!video.controls) playPause(); }, options);
      document.addEventListener('fullscreenchange', () => {
        video.controls = document.fullscreenElement === video;
      }, options);
      root.dataset.ready = 'true';
    }
    video.addEventListener('playing', () => { root.dataset.playing = 'true'; }, options);
    video.addEventListener('error', () => { delete root.dataset.playing; }, options);
    for (const event of ['pause', 'play', 'volumechange']) video.addEventListener(event, sync, options);
    document.addEventListener('visibilitychange', update, options);
    motion?.addEventListener?.('change', () => { manual = false; update(); }, options);
    layout?.addEventListener?.('change', resetLayout, options);
    sync();
    observer?.observe(root);
    if (!observer) update();
    return () => {
      controller.abort();
      observer?.disconnect();
      if (!video.paused) video.pause();
    };
  }, [controls]);

  return <div className={styles.panel} ref={panel}>
    <picture>
      <source media={portrait} srcSet={mediaBase + '/tall.webp'} />
      <img src={mediaBase + '/wide.webp'} decoding="async" alt="" loading={controls ? 'lazy' : 'eager'}
        fetchPriority={controls ? 'auto' : 'high'} />
    </picture>
    <video ref={player} muted loop playsInline preload="none" controls={controls}
      aria-label={controls ? label : undefined} aria-hidden={controls ? undefined : true}
      disablePictureInPicture={!controls} disableRemotePlayback={!controls}>
      <source media={portrait} src={mediaBase + '/tall.mp4'} type="video/mp4"/>
      <source media={portrait} src={mediaBase + '/tall.webm'} type="video/webm"/>
      <source src={mediaBase + '/wide.mp4'} type="video/mp4"/>
      <source src={mediaBase + '/wide.webm'} type="video/webm"/>
    </video>
    {controls && <div className={styles.controls}>
      <button type="button" aria-label="Play film" data-play><Play size={18}/><Pause size={18}/></button>
      <button type="button" aria-label="Enable sound" data-sound><VolumeX size={18}/><Volume2 size={18}/></button>
      <button type="button" aria-label="Fullscreen" data-expand><Maximize size={18}/></button>
    </div>}
  </div>;
}

export function VibeshiftHero() {
  return <section className={styles.hero} aria-label="Featured eyewear">
    <Link href="/wokeley" className={styles.entry} aria-label="Explore WOKELEY VIBESHIFT">
      <h1 className={styles.name}>
        <img src={media + '/wokeley.svg'} alt="WOKELEY" width="1920" height="300"/>
        <span>VIBESHIFT</span>
      </h1>
      <Film />
    </Link>
    <div className={styles.offer}>
      <Edition />
      <Link className={`sci-btn sci-btn-primary ${styles.collect}`} href="/wokeley">Collect</Link>
    </div>
  </section>;
}
