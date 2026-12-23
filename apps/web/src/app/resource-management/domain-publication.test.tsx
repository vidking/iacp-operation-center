import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DomainPublicationOverview } from './domain-publication';
import { issuerLabel } from './domain-publication-model';

afterEach(cleanup);

describe('presentación de publicación de dominios', () => {
  it('dice si el acceso está listo y hasta cuándo vale el certificado', () => {
    render(
      <DomainPublicationOverview
        publication={{
          fqdn: 'agent.example.net',
          tls_status: 'valid',
          tls_observation: { valid_until: '2027-03-23T15:58:08Z' },
        }}
        appUrl="https://agent.example.net/"
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Listo para acceder.');
    expect(screen.getByRole('link', { name: 'Abrir' })).toHaveAttribute(
      'href',
      'https://agent.example.net/',
    );
    expect(screen.getByText(/2027/)).toBeVisible();
  });

  it('no ofrece abrir ni inventa un vencimiento mientras se prepara', () => {
    render(<DomainPublicationOverview publication={{ tls_status: 'unknown' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Todavía se está preparando');
    expect(screen.queryByRole('link', { name: 'Abrir' })).toBeNull();
    expect(screen.getAllByText('Pendiente')).toHaveLength(2);
  });

  it('nombra emisores conocidos solo en el contexto de la programación publicada', () => {
    expect(issuerLabel('google-trust-services')).toBe('Google Trust Services');
    expect(issuerLabel('letsencrypt-staging')).toBe("Let's Encrypt (staging)");
    expect(issuerLabel('provider-defined')).toBe('provider-defined');
  });
});
