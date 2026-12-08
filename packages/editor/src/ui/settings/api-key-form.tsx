// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Alert, Anchor, Button, Checkbox, Group, PasswordInput, Stack } from '@mantine/core';
import { type SubmitEvent, useState } from 'react';
import { useTranslations } from 'use-intl';

import { ROUTING_PROVIDERS } from '../../routing/routing-providers';
import { useApiKey } from '../api-key-context';

/** The provider whose key this form edits. It becomes a prop when the form is generic. */
const PROVIDER = ROUTING_PROVIDERS.openRouteService;

/** The message shown after the last action, if any. */
type Status = 'saved' | 'removed' | 'saveFailed' | 'removeFailed';

/** Shows the result of the last action: failures in the error color, read out at once. */
function StatusAlert({ status, message }: { status: Status; message: string }) {
  const failed = status === 'saveFailed' || status === 'removeFailed';
  return (
    // kriek and sage are the beer theme's red and green (src/ui/theme/mantine-theme.ts).
    <Alert color={failed ? 'kriek' : 'sage'} role={failed ? 'alert' : 'status'}>
      {message}
    </Alert>
  );
}

/**
 * A form to enter, save and remove the OpenRouteService API key, with a link to get one.
 * It tells the user whether the key was saved, or that it only lasts until the tab is
 * closed because the browser blocks storage.
 */
export function ApiKeyForm() {
  const t = useTranslations('settings.apiKey');
  const apiKey = useApiKey(PROVIDER.id);
  // What the user is typing, which is only saved when they press Save.
  const [value, setValue] = useState(apiKey.key ?? '');
  const [remember, setRemember] = useState(true);
  const [status, setStatus] = useState<Status | null>(null);

  const trimmed = value.trim();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    // Stop the browser from sending the form and reloading the page.
    event.preventDefault();
    const result = apiKey.save(trimmed, remember);
    setStatus(result.ok ? 'saved' : 'saveFailed');
  }

  function handleRemove() {
    const result = apiKey.clear();
    setValue('');
    setStatus(result.ok ? 'removed' : 'removeFailed');
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack>
        <PasswordInput
          label={t('label')}
          description={t('description')}
          value={value}
          onChange={(event) => {
            setValue(event.currentTarget.value);
          }}
          autoComplete="off"
        />
        <Anchor href={PROVIDER.auth.signupUrl} target="_blank" rel="noreferrer" size="sm">
          {t('getKey')}
        </Anchor>
        <Checkbox
          label={t('remember')}
          checked={remember}
          onChange={(event) => {
            setRemember(event.currentTarget.checked);
          }}
        />
        <Group>
          <Button type="submit" disabled={trimmed === ''}>
            {t('save')}
          </Button>
          {apiKey.key !== null && (
            <Button variant="default" onClick={handleRemove}>
              {t('remove')}
            </Button>
          )}
        </Group>
        {status !== null && <StatusAlert status={status} message={t(status)} />}
      </Stack>
    </form>
  );
}
