// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Alert, Anchor, Button, Checkbox, Group, PasswordInput, Stack, Text } from '@mantine/core';
import { type SubmitEvent, useState } from 'react';
import { useTranslations } from 'use-intl';

import type { RoutingProvider } from '../../routing/routing-providers';
import { useApiKey } from '../api-key-context';

/** Props of {@link ProviderCredentialsForm}. */
export interface ProviderCredentialsFormProps {
  /** The provider whose credentials the form edits. */
  readonly provider: RoutingProvider;
}

/**
 * Lets the user enter what a routing provider needs before it can route, according to
 * its `auth`: an API key, or nothing.
 */
export function ProviderCredentialsForm({ provider }: ProviderCredentialsFormProps) {
  const { auth } = provider;
  switch (auth.type) {
    case 'none':
      return <NoCredentials provider={provider} />;
    case 'apiKey':
      return <ApiKeyFields provider={provider} signupUrl={auth.signupUrl} />;
    default: {
      // Every `auth.type` is handled above, so `auth` is `never` here. A new type that is
      // not handled makes this assignment a compile error.
      const unhandled: never = auth;
      return unhandled;
    }
  }
}

/** Says that the provider can be used without any setup. */
function NoCredentials({ provider }: ProviderCredentialsFormProps) {
  const t = useTranslations('settings.credentials');
  return <Text>{t('noneNeeded', { provider: provider.name })}</Text>;
}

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

/** Props of {@link ApiKeyFields}. */
interface ApiKeyFieldsProps extends ProviderCredentialsFormProps {
  /** Where the user gets a key. */
  readonly signupUrl: string;
}

/**
 * Fields to enter, save and remove a provider's API key, with a link to get one. They tell
 * the user whether the key was saved, or that it only lasts until the tab is closed
 * because the browser blocks storage.
 */
function ApiKeyFields({ provider, signupUrl }: ApiKeyFieldsProps) {
  const t = useTranslations('settings.credentials');
  const apiKey = useApiKey(provider.id);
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
          label={t('apiKeyLabel', { provider: provider.name })}
          description={t('apiKeyDescription')}
          value={value}
          onChange={(event) => {
            setValue(event.currentTarget.value);
          }}
          autoComplete="off"
        />
        <Anchor href={signupUrl} target="_blank" rel="noreferrer" size="sm">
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
