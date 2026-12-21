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
  return <aside className={styles.countdown} role="timer" aria-label={`Next drop, ${next.brand} ${next.name}, in ${label}`}>
    <span className={styles.countdownLabel}>Next drop</span>
    <strong className={styles.countdownName}>{next.brand} {next.name}</strong>
    <time className={styles.countdownClock}>{label}</time>
  </aside>;
}
