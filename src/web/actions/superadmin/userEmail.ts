'use server';

/** Restricts manual email confirmation to superadmins and records who changed it.
 * Validation, rate limiting and authorization precede the address-scoped write. */
import { z } from 'zod';
import { setUserEmailConfirmation } from '@/application/auth/SetUserEmailConfirmation';
import { UserId } from '@/domain/shared/EntityIds';
import { prisma } from '@/infrastructure/database/prisma';
import { PrismaUserRepository } from '@/infrastructure/repositories/PrismaUserRepository';
import { SystemClock } from '@/infrastructure/shared/SystemEntityCreation';
import { checkRateLimit } from '@/web/actions/rateLimit';
import { translateErrorCode } from '@/web/actions/utils/translateErrorCode';
import { requireSuperadmin } from './superadminAuth';
import { isError } from './superadminAuthUtils';
import type { ActionResult } from './userPassword';

const request = z.object({
  userId: UserId,
  expectedEmail: z.string(),
  confirmed: z.boolean(),
});
const repository = new PrismaUserRepository(prisma);
const clock = new SystemClock();

export async function setUserEmailConfirmationAction(
  input: z.input<typeof request>
): Promise<ActionResult> {
  const rateLimited = await checkRateLimit();

  if (rateLimited) {
    return rateLimited;
  }

  const auth = await requireSuperadmin();

  if (isError(auth)) {
    return auth;
  }

  const parsed = request.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: await translateErrorCode('common.errors.validationFailed'),
    };
  }

  const result = await setUserEmailConfirmation(repository, clock, parsed.data);

  if (!result.success) {
    return { success: false, error: await translateErrorCode(result.error) };
  }

  if (result.value === 'changed') {
    console.log(
      `[UserEmailConfirmation] ${new Date().toISOString()} userId=${parsed.data.userId} confirmed=${parsed.data.confirmed} by superadmin=${auth.userId}`
    );
  }

  return { success: true, data: undefined };
}
