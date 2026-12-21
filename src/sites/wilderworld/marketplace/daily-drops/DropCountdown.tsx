'use client';
import { useDropCountdown } from './countdown';
import styles from './drop-content.module.css';

/**
 * A slim banner counting down to the next drop's noon-Pacific go-live. Renders
 * nothing once the queue is exhausted or before it has mounted, so it never
 * shows a stale time.
 */
export function DropCountdown() {
  const { next, label } = useDropCountdown();
  if (!next) return null;
  return <aside className={styles.countdown} role="timer" aria-label={`Next drop in ${label}`}>
    <span className={styles.countdownLabel}>Next drop</span>
    <time className={styles.countdownLabel}>{label}</time>
  </aside>;
}
