import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NewsletterSignup } from './NewsletterSignup';
import { newsletterEnabled, subscribeToNewsletter } from '@/features/klaviyo';

vi.mock('@/features/klaviyo', () => ({
  newsletterEnabled: vi.fn(),
  subscribeToNewsletter: vi.fn(),
}));

const enabledMock = vi.mocked(newsletterEnabled);
const subscribeMock = vi.mocked(subscribeToNewsletter);

beforeEach(() => {
  enabledMock.mockReset().mockReturnValue(true);
  subscribeMock.mockReset().mockResolvedValue(true);
});

function type(value: string) {
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value } });
}

describe('NewsletterSignup', () => {
  it('renders nothing until Klaviyo is configured', () => {
    enabledMock.mockReturnValue(false);
    const { container } = render(<NewsletterSignup heading="Join" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the heading and subtext when enabled', () => {
    render(<NewsletterSignup heading="Join the list" subtext="Updates in your inbox." />);
    expect(screen.getByRole('heading', { name: 'Join the list' })).toBeInTheDocument();
    expect(screen.getByText('Updates in your inbox.')).toBeInTheDocument();
  });

  it('rejects an invalid email without calling subscribe', () => {
    render(<NewsletterSignup heading="Join" />);
    type('not-an-email');
    fireEvent.click(screen.getByRole('button', { name: /subscribe/i }));

    expect(subscribeMock).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('valid email');
  });

  it('subscribes a valid email and confirms', async () => {
    render(<NewsletterSignup heading="Join" />);
    type('fan@example.com');
    fireEvent.click(screen.getByRole('button', { name: /subscribe/i }));

    expect(subscribeMock).toHaveBeenCalledWith('fan@example.com');
    expect(await screen.findByRole('status')).toHaveTextContent('on the list');
  });

  it('shows a retryable error when the subscribe fails', async () => {
    subscribeMock.mockResolvedValue(false);
    render(<NewsletterSignup heading="Join" />);
    type('fan@example.com');
    fireEvent.click(screen.getByRole('button', { name: /subscribe/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('went wrong');
  });
});
