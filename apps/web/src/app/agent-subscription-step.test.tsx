// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from '@iacoc/api-client';
import { AgentSubscriptionStep } from './agent-subscription-step';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AgentSubscriptionStep connectionId="c" serviceId="s" csrf="t" />
    </QueryClientProvider>,
  );

it('muestra el código mientras falta autorizar', async () => {
  vi.spyOn(apiClient, 'getAgentSubscription').mockResolvedValue({
    item: {
      status: 'pending',
      verification_uri: 'https://auth.example.com/device',
      user_code: 'ABCD-12345',
    },
  });
  mount();
  expect(await screen.findByText('ABCD-12345')).toBeTruthy();
  expect(screen.getByRole('link').getAttribute('href')).toBe('https://auth.example.com/device');
});

it('completa la conexión una vez autorizada', async () => {
  vi.spyOn(apiClient, 'getAgentSubscription').mockResolvedValue({
    item: { status: 'authorized' },
  });
  const restart = vi
    .spyOn(apiClient, 'restartAgentSubscription')
    .mockResolvedValue({ status: 202, idempotencyKey: 'k', result: {} });
  mount();
  fireEvent.click(await screen.findByRole('button', { name: 'Completar conexión' }));
  await waitFor(() => expect(restart).toHaveBeenCalledWith('c', 's', 't'));
});
