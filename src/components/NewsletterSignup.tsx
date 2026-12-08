'use client';

import { useState, type FormEvent } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { newsletterEnabled, subscribeToNewsletter } from '@/features/klaviyo';
import styles from './NewsletterSignup.module.css';

type SignupState =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'done' }
  | { kind: 'error'; message: string };

/**
 * The footer newsletter signup. Captures an email, opts it in to marketing, and
 * subscribes it to the Wilder World list, which triggers the welcome flow.
 *
 * It renders nothing until Klaviyo is configured (a public key and a list), so the
 * footer never shows a control that cannot work. The subscribe is an explicit opt-in
 * the visitor chose, so it runs regardless of Do Not Track, and the outcome is shown
 * inline (confirmed, or a retryable error).
 */
export function NewsletterSignup({ heading, subtext }: { heading: string; subtext?: string }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<SignupState>({ kind: 'idle' });

  if (!newsletterEnabled()) return null;

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!emailValid) {
      setState({ kind: 'error', message: 'Enter a valid email address.' });
      return;
    }
    setState({ kind: 'submitting' });
    const ok = await subscribeToNewsletter(email.trim());
    setState(ok ? { kind: 'done' } : { kind: 'error', message: 'Something went wrong. Please try again.' });
  }

  return (
    <section className={styles.newsletter} aria-label="Newsletter signup">
      <h2 className={styles.heading}>{heading}</h2>
      {subtext && <p className={styles.subtext}>{subtext}</p>}

      {state.kind === 'done' ? (
        <p className={styles.done} role="status">
          You are on the list. Watch your inbox.
        </p>
      ) : (
        <>
          <form className={styles.form} onSubmit={submit} noValidate>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-label="Email address"
              className={styles.input}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (state.kind === 'error') setState({ kind: 'idle' });
              }}
              disabled={state.kind === 'submitting'}
            />
            <button
              type="submit"
              className={`sci-btn sci-btn-primary ${styles.button}`}
              disabled={state.kind === 'submitting'}
            >
              {state.kind === 'submitting' ? (
                'Subscribing'
              ) : (
                <>
                  Subscribe <ArrowUpRight size={16} />
                </>
              )}
            </button>
          </form>

          {state.kind === 'error' && (
            <p className={styles.error} role="alert">
              {state.message}
            </p>
          )}

          <p className={styles.consent}>
            By subscribing you agree to receive marketing emails from Wilder World. You can
            unsubscribe at any time.
          </p>
        </>
      )}
    </section>
  );
}
