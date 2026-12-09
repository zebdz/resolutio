/** Applies an administrator's decision to the address they reviewed.
 * The store checks the address at write time and preserves the timestamp on retries. */
import type { Clock } from '@/application/shared/EntityCreation';
import type { UserId } from '@/domain/shared/EntityIds';
import type { Result } from '@/domain/shared/Result';
import { EmailAddress } from '@/domain/user/EmailAddress';
import type { UserDomainCodes } from '@/domain/user/UserDomainCodes';
import type { UserEmail } from '@/domain/user/UserEmail';

type ConfirmationChange = 'changed' | 'unchanged';
type ConfirmationConflict = typeof UserDomainCodes.EMAIL_CONFIRMATION_CONFLICT;
export type PresentUserEmail = Exclude<UserEmail, { kind: 'absent' }>;

export interface EmailConfirmationStore {
  setEmailConfirmation(
    userId: UserId,
    email: PresentUserEmail
  ): Promise<Result<ConfirmationChange, ConfirmationConflict>>;
}

export async function setUserEmailConfirmation(
  store: EmailConfirmationStore,
  clock: Clock,
  input: { userId: UserId; expectedEmail: string; confirmed: boolean }
): Promise<
  Result<
    ConfirmationChange,
    ConfirmationConflict | typeof UserDomainCodes.EMAIL_INVALID
  >
> {
  const address = EmailAddress.tryCreate(input.expectedEmail);

  if (!address.success) {
    return address;
  }

  return store.setEmailConfirmation(
    input.userId,
    input.confirmed
      ? { kind: 'confirmed', address: address.value, confirmedAt: clock.now() }
      : { kind: 'unconfirmed', address: address.value }
  );
}
