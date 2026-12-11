// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Anchor, Checkbox, Group, PasswordInput, Stack, Text, VisuallyHidden } from '@mantine/core';
import { IconCheck, IconExternalLink, IconTrash } from '@tabler/icons-react';
import { type SubmitEvent, useState } from 'react';
import { useTranslations } from 'use-intl';

import type { KeyCheck } from '../../routing/check-api-key';
import type { RoutingProvider } from '../../routing/routing-providers';
import { useApiKey } from '../api-key-context';
import { IconAction } from '../icon-action';
import { useKeyChecker } from '../key-checker-context';
import { type Tone, ToneAlert } from '../tone-alert';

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
  const t = useTranslations('settings.routing.credentials');
  return <Text>{t('noneNeeded', { provider: provider.name })}</Text>;
}

/** The message shown after the last action, if any. */
type Status =
  | 'saved'
  | 'savedQuotaExceeded'
  | 'savedUnchecked'
  | 'removed'
  | 'saveFailed'
  | 'removeFailed'
  | 'invalidKey';

const STATUS_TONE: Record<Status, Tone> = {
  saved: 'success',
  removed: 'success',
  savedQuotaExceeded: 'warning',
  savedUnchecked: 'warning',
  saveFailed: 'error',
  removeFailed: 'error',
  invalidKey: 'error',
};

/** The status after saving a key, for each check answer that lets it be saved. */
const SAVED_STATUS: Record<Exclude<KeyCheck, 'invalidKey'>, Status> = {
  valid: 'saved',
  quotaExceeded: 'savedQuotaExceeded',
  unchecked: 'savedUnchecked',
};

/** Shows the result of the last action in the color of its tone. Errors are read out at once. */
function StatusAlert({ status, message }: { status: Status; message: string }) {
  return <ToneAlert tone={STATUS_TONE[status]}>{message}</ToneAlert>;
}

/** Props of {@link ApiKeyFields}. */
interface ApiKeyFieldsProps extends ProviderCredentialsFormProps {
  /** Where the user gets a key. */
  readonly signupUrl: string;
}

/**
 * Fields to enter, save and remove a provider's API key, with a link to get one. Save
 * checks the key with the provider first, and does not save a key the provider rejects. It
 * saves it with a warning when its quota is used up or it could not be checked.
 * They tell the user whether the key was saved, or that it only lasts until the tab is
 * closed because the browser blocks storage.
 */
function ApiKeyFields({ provider, signupUrl }: ApiKeyFieldsProps) {
  const t = useTranslations('settings.routing.credentials');
  const apiKey = useApiKey(provider.id);
  const keyChecker = useKeyChecker();
  // What the user is typing, which is only saved when they press Save.
  const [value, setValue] = useState(apiKey.key ?? '');
  const [remember, setRemember] = useState(true);
  const [status, setStatus] = useState<Status | null>(null);
  // True while the provider is checking the key, so it is not sent twice.
  const [checking, setChecking] = useState(false);

  const trimmed = value.trim();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    // Stop the browser from sending the form and reloading the page.
    event.preventDefault();
    // Enter in the field submits the form, also when Save is disabled.
    if (trimmed === '' || checking) return;
    // React does not wait for a promise returned by an event handler, so the check runs on
    // its own and `checking` tracks it. `void` marks the promise as deliberately not awaited.
    void checkAndSave(trimmed);
  }

  async function checkAndSave(key: string) {
    setStatus(null);
    setChecking(true);
    const check = await keyChecker.check(provider.id, key);
    setChecking(false);
    if (check === 'invalidKey') {
      setStatus('invalidKey');
      return;
    }
    // `check` cannot be 'invalidKey' here, so TypeScript accepts it as a key of SAVED_STATUS.
    const result = apiKey.save(key, remember);
    setStatus(result.ok ? SAVED_STATUS[check] : 'saveFailed');
  }

  function handleRemove() {
    const result = apiKey.clear();
    setValue('');
    setStatus(result.ok ? 'removed' : 'removeFailed');
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack>
        {/* Save and Remove are small icons next to the field, so they read as the key's
            own actions, not as buttons for every setting. Aligned to the field's bottom,
            below its label and description. */}
        <Group gap="xs" align="flex-end" wrap="nowrap">
          <PasswordInput
            flex={1}
            label={t('apiKeyLabel', { provider: provider.name })}
            description={t('apiKeyDescription')}
            value={value}
            onChange={(event) => {
              setValue(event.currentTarget.value);
            }}
            autoComplete="off"
          />
          {/* `loading` shows a spinner and disables the button while the key is checked. */}
          <IconAction
            label={t('save')}
            icon={IconCheck}
            variant="filled"
            size="input-sm"
            loading={checking}
            disabledReason={trimmed === '' ? t('enterKeyFirst') : undefined}
            onClick={() => {
              void checkAndSave(trimmed);
            }}
          />
          {apiKey.key !== null && (
            <IconAction
              label={t('remove')}
              icon={IconTrash}
              variant="subtle"
              size="input-sm"
              onClick={handleRemove}
            />
          )}
        </Group>
        {/* Before the link: it changes how Save keeps the key, so it belongs with it. */}
        <Checkbox
          label={t('remember')}
          checked={remember}
          onChange={(event) => {
            setRemember(event.currentTarget.checked);
          }}
        />
        {/* The icon shows that the link leaves the app, in a new tab; the hidden text says
            so to screen readers. */}
        <Anchor href={signupUrl} target="_blank" rel="noreferrer" size="sm">
          {/* Inline, not in a flex Group: the link's underline and hand cursor reach plain
              inline content only. A space separates the icon, aligned to the text. */}
          {t('getKey')}{' '}
          <IconExternalLink size={14} aria-hidden style={{ verticalAlign: 'middle' }} />
          <VisuallyHidden>{t('opensInNewTab')}</VisuallyHidden>
        </Anchor>
        {status !== null && <StatusAlert status={status} message={t(status)} />}
      </Stack>
    </form>
  );
}
