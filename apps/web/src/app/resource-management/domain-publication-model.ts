import type { IacpOpenApiComponents } from '@iacoc/api-client';

type PublicationStatus = IacpOpenApiComponents['schemas']['PublicationStatus'];
type TlsObservation = NonNullable<PublicationStatus['tls_observation']>;
type AcmeSchedule = NonNullable<PublicationStatus['acme_schedule']>;

export interface DomainPublicationView {
  fqdn?: string;
  dnsStatus?: string;
  tlsStatus?: string;
  webAccessStatus?: string;
  authenticationStatus?: string;
  publicUrl?: string;
  stagingVerifiedAt?: string;
  tlsObservation?: TlsObservation;
  acmeSchedule?: AcmeSchedule;
}

function objectValue(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function textValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export function issuerLabel(value: unknown): string {
  const issuer = textValue(value);
  if (!issuer) return 'No disponible';
  const normalized = issuer.toLowerCase().replace(/[_\s]+/gu, '-');
  const labels: Record<string, string> = {
    letsencrypt: "Let's Encrypt",
    'lets-encrypt': "Let's Encrypt",
    'letsencrypt-staging': "Let's Encrypt (staging)",
    'google-trust-services': 'Google Trust Services',
    google: 'Google Trust Services',
    'google-staging': 'Google Trust Services (staging)',
    zerossl: 'ZeroSSL',
    'zero-ssl': 'ZeroSSL',
  };
  return labels[normalized] ?? issuer;
}

function publicationRecord(value: unknown): Partial<PublicationStatus> {
  const source = objectValue(value);
  if (!source) return {};
  const tlsObservation = objectValue(source.tls_observation);
  const acmeSchedule = objectValue(source.acme_schedule);
  return {
    fqdn: textValue(source.fqdn),
    dns_status: textValue(source.dns_status),
    tls_status: textValue(source.tls_status),
    web_access_status: textValue(source.web_access_status),
    authentication_status: textValue(source.authentication_status),
    public_url: textValue(source.public_url),
    staging_verified_at: textValue(source.staging_verified_at),
    tls_observation: tlsObservation as TlsObservation | null | undefined,
    acme_schedule: acmeSchedule as AcmeSchedule | null | undefined,
  };
}

export function presentDomainPublication(value: unknown): DomainPublicationView {
  const publication = publicationRecord(value);
  return {
    fqdn: textValue(publication.fqdn),
    dnsStatus: textValue(publication.dns_status),
    tlsStatus: textValue(publication.tls_status),
    webAccessStatus: textValue(publication.web_access_status),
    authenticationStatus: textValue(publication.authentication_status),
    publicUrl: textValue(publication.public_url),
    stagingVerifiedAt: textValue(publication.staging_verified_at),
    tlsObservation: publication.tls_observation ?? undefined,
    acmeSchedule: publication.acme_schedule ?? undefined,
  };
}
