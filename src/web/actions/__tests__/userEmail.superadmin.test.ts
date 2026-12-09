/** Exercises superadmin email confirmation through the server action and repository.
 * Only identity, rate limiting, translations and database calls are stubbed. */
import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  limit: vi.fn(),
  update: vi.fn(),
  find: vi.fn(),
}));
vi.mock('@/web/actions/superadmin/superadminAuth', () => ({
  requireSuperadmin: mocks.auth,
}));
vi.mock('@/web/actions/rateLimit', () => ({ checkRateLimit: mocks.limit }));
vi.mock('@/infrastructure/database/prisma', () => ({
  prisma: { user: { updateMany: mocks.update, findFirst: mocks.find } },
}));
vi.mock('@/web/actions/utils/translateErrorCode', () => ({
  translateErrorCode: async (code: string) => `translated:${code}`,
}));

import { setUserEmailConfirmationAction } from '../superadmin/userEmail';

const input = {
  userId: 'user-1',
  expectedEmail: 'alice@example.org',
  confirmed: true,
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.limit.mockResolvedValue(null);
  mocks.auth.mockResolvedValue({ userId: 'admin' });
  mocks.update.mockResolvedValue({ count: 1 });
});

it('confirms only the displayed address and only if it is still unconfirmed', async () => {
  expect(await setUserEmailConfirmationAction(input)).toMatchObject({
    success: true,
  });
  expect(mocks.update).toHaveBeenCalledWith({
    where: {
      id: input.userId,
      email: input.expectedEmail,
      emailConfirmedAt: null,
    },
    data: { emailConfirmedAt: expect.any(Date) },
  });
});

it('clears confirmation while keeping the email and account confirmation intact', async () => {
  expect(
    await setUserEmailConfirmationAction({ ...input, confirmed: false })
  ).toMatchObject({ success: true });
  expect(mocks.update).toHaveBeenCalledWith({
    where: {
      id: input.userId,
      email: input.expectedEmail,
      emailConfirmedAt: { not: null },
    },
    data: { emailConfirmedAt: null },
  });
});

it('reports a conflict when the reviewed address has changed or disappeared', async () => {
  mocks.update.mockResolvedValue({ count: 0 });
  mocks.find.mockResolvedValue(null);
  expect(await setUserEmailConfirmationAction(input)).toEqual({
    success: false,
    error: 'translated:domain.user.emailConfirmationConflict',
  });
  expect(mocks.update).toHaveBeenCalledTimes(1);
});

it('rejects non-superadmins before accessing the user', async () => {
  const denied = { success: false, error: 'Unauthorized' };
  mocks.auth.mockResolvedValue(denied);
  expect(await setUserEmailConfirmationAction(input)).toEqual(denied);
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.find).not.toHaveBeenCalled();
});

it('applies the rate limit before authorizing or writing', async () => {
  const limited = { success: false, error: 'Rate limited' };
  mocks.limit.mockResolvedValue(limited);
  expect(await setUserEmailConfirmationAction(input)).toEqual(limited);
  expect(mocks.auth).not.toHaveBeenCalled();
  expect(mocks.update).not.toHaveBeenCalled();
});

it.each([{ userId: 'bad id' }, { expectedEmail: '' }, { confirmed: 'false' }])(
  'rejects malformed input %j before accessing the user',
  async (invalid) => {
    // @ts-expect-error A caller can send a string instead of the typed boolean.
    const result = await setUserEmailConfirmationAction({
      ...input,
      ...invalid,
    });
    expect(result).toMatchObject({ success: false });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.find).not.toHaveBeenCalled();
  }
);

it.each([true, false])(
  'accepts a repeated request for confirmed=%s without changing the timestamp',
  async (confirmed) => {
    mocks.update.mockResolvedValue({ count: 0 });
    mocks.find.mockResolvedValue({ id: input.userId });
    expect(
      await setUserEmailConfirmationAction({ ...input, confirmed })
    ).toMatchObject({ success: true });
    expect(mocks.find).toHaveBeenCalledWith({
      where: {
        id: input.userId,
        email: input.expectedEmail,
        emailConfirmedAt: confirmed ? { not: null } : null,
      },
      select: { id: true },
    });
    expect(mocks.update).toHaveBeenCalledTimes(1);
  }
);
