import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DomainPublicationOverview } from './domain-publication';
import { issuerLabel, presentDomainPublication } from './domain-publication-model';

afterEach(cleanup);

describe('presentación de publicación de dominios', () => {
  it('separa la CA efectiva de IACP del emisor programado en ACME', () => {
    const publication = {
      fqdn: 'agent.example.net',
      dns_status: 'verified',
      tls_status: 'valid',
      acme_schedule: {
        issuer: 'zerossl',
        next_attempt_at: '2026-12-18T10:00:00Z',
        action: 'retry',
        deferred_count: 2,
        reason: 'issuer_unavailable',
      },
    };
    const view = presentDomainPublication(publication);
    expect(view.fqdn).toBe('agent.example.net');
    expect(view.acmeSchedule?.issuer).toBe('zerossl');

    render(<DomainPublicationOverview publication={publication} />);
    expect(screen.getByText('No publicada por IACP')).toBeVisible();
    expect(screen.getByText('ZeroSSL')).toBeVisible();
    expect(screen.getByText(/próximo intento.*no identifica necesariamente la CA/i)).toBeVisible();
  });

  it('muestra ausencia de observaciones sin inventar vencimiento ni programación', () => {
    render(<DomainPublicationOverview publication={{ tls_status: 'unknown' }} />);
    expect(screen.getAllByText('Sin evidencia').length).toBeGreaterThan(0);
    expect(screen.getByText('IACP no publica una programación ACME.')).toBeVisible();
    expect(screen.getAllByText('No publicado').length).toBeGreaterThan(0);
  });

  it('nombra emisores conocidos solo en el contexto de la programación publicada', () => {
    expect(issuerLabel('google-trust-services')).toBe('Google Trust Services');
    expect(issuerLabel('letsencrypt-staging')).toBe("Let's Encrypt (staging)");
    expect(issuerLabel('provider-defined')).toBe('provider-defined');
  });
});
