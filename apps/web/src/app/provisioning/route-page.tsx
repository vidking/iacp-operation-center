import { useSearch } from '@tanstack/react-router';
import { ProvisioningPage } from '../pages';

export function ProvisioningRoutePage() {
  const search = useSearch({ from: '/app/provisioning' });
  const source = (search.source ?? 'provisioning') as
    'provisioning' | 'marketplace' | 'instances' | 'applications' | 'agents';
  return (
    <ProvisioningPage
      // Otra sección u otro destino es otro asistente: no hereda la selección.
      key={[source, search.product, search.instance, search.replacement].join('|')}
      initialProduct={search.product ?? ''}
      source={source}
      presentationMode={search.mode ?? 'customer'}
      existingInstanceId={search.instance}
      replacementId={search.replacement}
      preferredConnectionId={search.connection}
    />
  );
}
