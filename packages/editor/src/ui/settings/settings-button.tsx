// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Modal, Stack } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconSettings } from '@tabler/icons-react';
import { useTranslations } from 'use-intl';

import { ROUTING_PROVIDERS } from '../../routing/routing-providers';
import { IconAction } from '../icon-action';
import { ColorSchemeControl } from './color-scheme-control';
import { MapThemeControl } from './map-theme-control';
import { SettingsSection } from './settings-section';
import { ShortDistanceControl } from './short-distance-control';
import { ProviderCredentialsForm } from './provider-credentials-form';

/**
 * A button that opens the settings in a modal, in sections: Appearance (the app and map themes) and
 * Routing (what each routing provider needs from the user, such as an API key).
 */
export function SettingsButton() {
  const t = useTranslations('settings');
  // `opened` is the modal's state; `open` and `close` change it.
  const [opened, { open, close }] = useDisclosure(false);

  return (
    <>
      <IconAction label={t('open')} icon={IconSettings} variant="subtle" size="lg" onClick={open} />
      <Modal
        opened={opened}
        onClose={close}
        title={t('title')}
        // The title in primary, as the section titles, but bold and bigger (h3 size; they are h5).
        styles={{
          title: {
            color: 'var(--beer-primary)',
            fontWeight: 700,
            fontSize: 'var(--mantine-h3-font-size)',
          },
        }}
        closeButtonProps={{ 'aria-label': t('close') }}
      >
        <Stack gap="xl">
          <SettingsSection title={t('appearance.title')}>
            <ColorSchemeControl />
            <MapThemeControl />
          </SettingsSection>
          <SettingsSection title={t('roadbook.title')}>
            <ShortDistanceControl />
          </SettingsSection>
          <SettingsSection title={t('routing.title')}>
            {Object.values(ROUTING_PROVIDERS).map((provider) => (
              <ProviderCredentialsForm key={provider.id} provider={provider} />
            ))}
          </SettingsSection>
        </Stack>
      </Modal>
    </>
  );
}
