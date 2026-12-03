import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ServicePublicationPanel, ServiceProvisioningPanel } from './service-publication';

afterEach(cleanup);

describe('estado publicado de servicios IACP', () => {
  it('muestra DNS, TLS, autenticación, inferencia y dominios sin divulgar desafíos', () => {
    render(
      <ServicePublicationPanel
        publication={{
          infrastructure_status: 'ready',
          application_status: 'available',
          dns_status: 'published',
          tls_status: 'verified',
          authentication_status: 'authenticated',
          inference_status: 'verified',
          web_access_status: 'available',
          delivery_status: 'delivered',
          public_ip: '190.0.231.14',
          fqdn: 'hermes-25c9f.cyberfuel.org',
          public_url: 'https://hermes-25c9f.cyberfuel.org/',
          provider_summary: 'openai',
          model_summary: 'gpt-example',
        }}
        domains={[
          {
            domain_id: 'domain-1',
            fqdn: 'apps-hermes.yitox.online',
            status: 'alias_verified',
            tls_status: 'verified',
            web_mode: 'alias',
            access_url: 'https://apps-hermes.yitox.online/',
            challenge: 'secret-challenge',
            records: [{ type: 'TXT', value: 'secret-record' }],
          },
        ]}
      />,
    );

    expect(screen.getByText('Inferencia')).toBeInTheDocument();
    expect(screen.getAllByText('Verificado').length).toBeGreaterThan(1);
    expect(screen.getByText('openai')).toBeInTheDocument();
    expect(screen.getByText('apps-hermes.yitox.online')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir HTTPS' })).toHaveAttribute(
      'href',
      'https://apps-hermes.yitox.online/',
    );
    expect(screen.queryByText('secret-challenge')).not.toBeInTheDocument();
    expect(screen.queryByText('secret-record')).not.toBeInTheDocument();
  });

  it('resume solo métricas reales y marca el AI Router como no publicado', () => {
    render(
      <ServiceProvisioningPanel
        observability={{
          service_provisioning: {
            services_total: 6,
            active_jobs: 2,
            status_counts: { ready: 4, awaiting_customer: 2 },
            job_status_counts: { running: 2, succeeded: 4 },
            dns_status_counts: { published: 6 },
            tls_status_counts: { verified: 6 },
            waiting_for_counts: { subscription: 1, api_key: 1, operator: 0 },
          },
        }}
      />,
    );

    expect(screen.getByText('Servicios publicados')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('published: 6')).toBeInTheDocument();
    expect(screen.getByText(/Consumo de AI Router: no publicado por IACP/)).toBeInTheDocument();
  });

  it('distingue una métrica no publicada de un cero', () => {
    render(<ServiceProvisioningPanel observability={{}} />);

    expect(screen.getByText('Observabilidad de aplicaciones no publicada')).toBeInTheDocument();
    expect(screen.queryByText('Servicios publicados')).not.toBeInTheDocument();
  });
});
