'use client';

/** Lets a superadmin review the address and apply the selected confirmation state.
 * A successful change reloads the directory at its current filters and page. */
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { Button } from '@/web/components/catalyst/button';
import { setUserEmailConfirmationAction } from '@/web/actions/superadmin/userEmail';
import { ConfirmDialog } from '@/web/components/superadmin/ConfirmDialog';

export function EmailConfirmationAction({
  userId,
  name,
  email,
  confirmed,
}: {
  userId: string;
  name: string;
  email: string;
  confirmed: boolean;
}) {
  const t = useTranslations('superadmin.users');
  const common = useTranslations('common');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const label = t(confirmed ? 'unconfirmEmail' : 'confirmEmail');

  function submit() {
    startTransition(async () => {
      setError(null);

      try {
        const result = await setUserEmailConfirmationAction({
          userId,
          expectedEmail: email,
          confirmed: !confirmed,
        });

        if (!result.success) {
          setError(result.error);

          return;
        }

        setOpen(false);
        router.refresh();
      } catch {
        setError(common('errors.unexpected'));
      }
    });
  }

  return (
    <>
      <Button
        plain
        className="text-xs"
        disabled={pending}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {label}
      </Button>
      {open && (
        <ConfirmDialog
          isOpen
          onClose={() => {
            if (!pending) {
              setOpen(false);
            }
          }}
          title={label}
          description={t(
            confirmed ? 'unconfirmEmailDescription' : 'confirmEmailDescription',
            { name, email }
          )}
          confirmLabel={pending ? common('saving') : label}
          cancelLabel={t('cancel')}
          confirmColor={confirmed ? 'red' : 'brand-green'}
          onConfirm={submit}
          isLoading={pending}
          error={error}
        />
      )}
    </>
  );
}
