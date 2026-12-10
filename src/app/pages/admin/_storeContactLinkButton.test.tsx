// The "Send manager link" button on a store contact (Moose 2026-12-10,
// item 3): it emails by the contact's id, says who it went to and the PIN
// note, rests 60 seconds after a send, and shows a refusal.
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach, describe } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';

const m = vi.hoisted(() => ({ emailAdminStoreLink: vi.fn() }));
vi.mock('../../services/adminApi', () => m);

import { StoreContactLinkButton, RESEND_WAIT_MS } from './_storeContactLinkButton';

afterEach(() => { cleanup(); vi.resetAllMocks(); vi.useRealTimers(); });

const ok = (pin: 'none' | 'standard' | 'own' = 'own') =>
  ({ data: { sent: true, url: 'https://app.pairme.wine/store/total-bev', pin, first_name: 'Chuck' } });

const button = () => screen.getByRole('button', { name: /send manager link|sending/i }) as HTMLButtonElement;

describe('StoreContactLinkButton', () => {
  it('emails the contact by id and says who it went to, with the PIN note', async () => {
    m.emailAdminStoreLink.mockResolvedValue(ok('own'));
    render(<StoreContactLinkButton storeId="s1" contactId="c1" />);
    fireEvent.click(button());
    expect(await screen.findByText('Sent to Chuck by email.')).toBeTruthy();
    expect(screen.getByText(/Give it to the manager/)).toBeTruthy();
    expect(m.emailAdminStoreLink).toHaveBeenCalledWith('s1', 'c1');
    expect(screen.queryByText('1234')).toBeNull();
  });

  it('rests for 60 seconds after a send, then can send again', async () => {
    vi.useFakeTimers();
    m.emailAdminStoreLink.mockResolvedValue(ok('standard'));
    render(<StoreContactLinkButton storeId="s1" contactId="c1" />);
    await act(async () => { fireEvent.click(button()); });
    expect(button().disabled).toBe(true);
    fireEvent.click(button());
    expect(m.emailAdminStoreLink).toHaveBeenCalledTimes(1);

    await act(async () => { vi.advanceTimersByTime(RESEND_WAIT_MS - 1000); });
    expect(button().disabled).toBe(true);
    await act(async () => { vi.advanceTimersByTime(1000); });
    expect(button().disabled).toBe(false);
    await act(async () => { fireEvent.click(button()); });
    expect(m.emailAdminStoreLink).toHaveBeenCalledTimes(2);
  });

  it('shows a refusal and does not rest', async () => {
    m.emailAdminStoreLink.mockResolvedValue({ error: 'This contact has no email address.' });
    render(<StoreContactLinkButton storeId="s1" contactId="c1" />);
    fireEvent.click(button());
    expect((await screen.findByRole('alert')).textContent).toBe('This contact has no email address.');
    expect(button().disabled).toBe(false);
    expect(screen.queryByText(/Sent to/)).toBeNull();
  });
});
