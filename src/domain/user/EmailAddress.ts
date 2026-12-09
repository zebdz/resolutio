/** Validates and normalizes addresses for account lookups and email delivery.
 * Untrusted inputs can be checked without throwing. */
import { failure, success, type Result } from '../shared/Result';
import { UserDomainCodes } from './UserDomainCodes';

// RFC 5321 caps a full address at 254 characters.
export const EMAIL_MAX_LENGTH = 254;

// Deliberately stricter than the RFC and deliberately simple: one local part,
// one "@", a dotted domain with a real TLD. Exotic-but-legal addresses are
// rejected in exchange for catching the typos that would otherwise send a
// reset code to a stranger.
export const EMAIL_REGEX = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export class EmailAddress {
  private constructor(private readonly value: string) {}

  static create(raw: string): EmailAddress {
    const result = EmailAddress.tryCreate(raw);

    if (!result.success) {
      throw new Error(result.error);
    }

    return result.value;
  }

  static tryCreate(
    raw: unknown
  ): Result<EmailAddress, typeof UserDomainCodes.EMAIL_INVALID> {
    const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : '';

    if (normalized.length > EMAIL_MAX_LENGTH || !EMAIL_REGEX.test(normalized)) {
      return failure(UserDomainCodes.EMAIL_INVALID);
    }

    return success(new EmailAddress(normalized));
  }

  getValue(): string {
    return this.value;
  }

  equals(other: EmailAddress): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
