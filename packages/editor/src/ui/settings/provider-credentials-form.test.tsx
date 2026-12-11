// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FakeApiKeyStorage } from '../../test/fake-api-key-storage';
import { FakeKeyChecker } from '../../test/fake-key-checker';
import { renderWithProviders } from '../../test/render';
import { type RoutingProvider, ROUTING_PROVIDERS } from '../../routing/routing-providers';
import { ProviderCredentialsForm } from './provider-credentials-form';

const ORS = ROUTING_PROVIDERS.openRouteService;

/** The key input, found by its label. */
const keyInput = () => screen.getByLabelText<HTMLInputElement>('OpenRouteService API key');
const saveButton = () => screen.getByRole('button', { name: 'Save' });

/** A storage that the browser blocks, holding `key`. */
function blockedStorage(key?: string): FakeApiKeyStorage {
  const storage = new FakeApiKeyStorage(key === undefined ? {} : { openRouteService: key });
  storage.blocked = true;
  return storage;
}

describe('ProviderCredentialsForm with an API key provider', () => {
  it('starts empty, with Save disabled and no Remove, when there is no key', () => {
    renderWithProviders(<ProviderCredentialsForm provider={ORS} />);

    expect(keyInput().value).toBe('');
    expect(saveButton()).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
  });

  it('starts with the saved key, and Remove', () => {
    renderWithProviders(<ProviderCredentialsForm provider={ORS} />, {
      apiKeyStorage: new FakeApiKeyStorage({ openRouteService: 'saved-key' }),
    });

    expect(keyInput().value).toBe('saved-key');
    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument();
  });

  it("links to the provider's sign-up page in a new tab, and says so", () => {
    renderWithProviders(<ProviderCredentialsForm provider={ORS} />);

    // Its name also says, for screen readers, that it opens a new tab.
    const link = screen.getByRole('link', { name: 'Get a key (opens in a new tab)' });
    expect(link).toHaveAttribute('href', ORS.auth.signupUrl);
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('shows Remember on this device before the link to get a key', () => {
    renderWithProviders(<ProviderCredentialsForm provider={ORS} />);

    const remember = screen.getByRole('checkbox', { name: 'Remember on this device' });
    const link = screen.getByRole('link', { name: /Get a key/ });
    // compareDocumentPosition tells where one element is in the page relative to another.
    expect(remember.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('keeps Save disabled when the key is only spaces, and says why', async () => {
    renderWithProviders(<ProviderCredentialsForm provider={ORS} />);

    fireEvent.change(keyInput(), { target: { value: '   ' } });

    expect(saveButton()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.focus(saveButton());
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Enter a key first');
  });

  it('does not check or save when Enter is pressed with no key', () => {
    const { keyChecker } = renderWithProviders(<ProviderCredentialsForm provider={ORS} />);

    fireEvent.change(keyInput(), { target: { value: '   ' } });
    fireEvent.submit(keyInput());

    expect(keyChecker.checked).toEqual([]);
  });

  it('saves the key when Enter is pressed in the field', async () => {
    const { apiKeyStorage } = renderWithProviders(<ProviderCredentialsForm provider={ORS} />);

    fireEvent.change(keyInput(), { target: { value: 'new-key' } });
    fireEvent.submit(keyInput());

    expect(await screen.findByRole('status')).toHaveTextContent('Key saved.');
    expect(apiKeyStorage.keys.get('openRouteService')).toBe('new-key');
  });

  it('checks the trimmed key, then saves it on this device and says so', async () => {
    const { apiKeyStorage, keyChecker } = renderWithProviders(
      <ProviderCredentialsForm provider={ORS} />,
    );

    fireEvent.change(keyInput(), { target: { value: '  new-key  ' } });
    fireEvent.click(saveButton());

    // Saving waits for the check, so the test waits for the message.
    expect(await screen.findByRole('status')).toHaveTextContent('Key saved.');
    expect(keyChecker.checked).toEqual([{ providerId: 'openRouteService', apiKey: 'new-key' }]);
    expect(apiKeyStorage.keys.get('openRouteService')).toBe('new-key');
    expect(apiKeyStorage.remember).toBe(true);
  });

  it('disables Save while the key is being checked', async () => {
    renderWithProviders(<ProviderCredentialsForm provider={ORS} />);

    fireEvent.change(keyInput(), { target: { value: 'new-key' } });
    fireEvent.click(saveButton());

    // The fake answers in a promise, so right after the click the check is still running.
    expect(saveButton()).toBeDisabled();
    await screen.findByRole('status');
    expect(saveButton()).toBeEnabled();
  });

  it('does not save a key the provider rejects, and says so', async () => {
    const keyChecker = new FakeKeyChecker();
    keyChecker.result = 'invalidKey';
    const { apiKeyStorage } = renderWithProviders(<ProviderCredentialsForm provider={ORS} />, {
      keyChecker,
    });

    fireEvent.change(keyInput(), { target: { value: 'wrong-key' } });
    fireEvent.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('The provider rejected this key');
    expect(apiKeyStorage.keys.get('openRouteService')).toBeUndefined();
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
  });

  it('saves the key with a warning when its quota is used up', async () => {
    const keyChecker = new FakeKeyChecker();
    keyChecker.result = 'quotaExceeded';
    const { apiKeyStorage } = renderWithProviders(<ProviderCredentialsForm provider={ORS} />, {
      keyChecker,
    });

    fireEvent.change(keyInput(), { target: { value: 'new-key' } });
    fireEvent.click(saveButton());

    expect(await screen.findByRole('status')).toHaveTextContent('request limit has been reached');
    expect(apiKeyStorage.keys.get('openRouteService')).toBe('new-key');
  });

  it('saves the key with a warning when it could not be checked', async () => {
    const keyChecker = new FakeKeyChecker();
    keyChecker.result = 'unchecked';
    const { apiKeyStorage } = renderWithProviders(<ProviderCredentialsForm provider={ORS} />, {
      keyChecker,
    });

    fireEvent.change(keyInput(), { target: { value: 'new-key' } });
    fireEvent.click(saveButton());

    expect(await screen.findByRole('status')).toHaveTextContent('it could not be checked');
    expect(apiKeyStorage.keys.get('openRouteService')).toBe('new-key');
  });

  it('saves the key only for this session when Remember is unchecked', async () => {
    const { apiKeyStorage } = renderWithProviders(<ProviderCredentialsForm provider={ORS} />);

    fireEvent.change(keyInput(), { target: { value: 'new-key' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remember on this device' }));
    fireEvent.click(saveButton());

    await screen.findByRole('status');
    expect(apiKeyStorage.remember).toBe(false);
  });

  it('warns that the key only lasts until the tab is closed when storage is blocked', async () => {
    renderWithProviders(<ProviderCredentialsForm provider={ORS} />, {
      apiKeyStorage: blockedStorage(),
    });

    fireEvent.change(keyInput(), { target: { value: 'new-key' } });
    fireEvent.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'It will work until you close this tab.',
    );
    // The key is still usable, so Remove appears.
    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument();
  });

  it('removes the key, empties the input and says so', () => {
    const { apiKeyStorage } = renderWithProviders(<ProviderCredentialsForm provider={ORS} />, {
      apiKeyStorage: new FakeApiKeyStorage({ openRouteService: 'saved-key' }),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(apiKeyStorage.keys.get('openRouteService')).toBeUndefined();
    expect(keyInput().value).toBe('');
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Key removed.');
  });

  it('says the key could not be removed when storage is blocked', () => {
    renderWithProviders(<ProviderCredentialsForm provider={ORS} />, {
      apiKeyStorage: blockedStorage('saved-key'),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      "The key could not be removed from this browser's storage.",
    );
  });

  it('shows its texts in Spanish', () => {
    renderWithProviders(<ProviderCredentialsForm provider={ORS} />, { locale: 'es' });

    expect(screen.getByLabelText('Clave de API de OpenRouteService')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument();
  });
});

describe('ProviderCredentialsForm with a provider that needs nothing', () => {
  const provider: RoutingProvider = {
    id: 'openRouteService',
    name: 'Test router',
    auth: { type: 'none' },
  };

  it('says no setup is needed, with no key input', () => {
    renderWithProviders(<ProviderCredentialsForm provider={provider} />);

    expect(screen.getByText('Test router needs no setup.')).toBeInTheDocument();
    expect(screen.queryByLabelText(/API key/)).not.toBeInTheDocument();
  });
});
