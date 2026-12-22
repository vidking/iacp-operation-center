import { useSearch } from '@tanstack/react-router';
import { ProvisioningPage } from '../pages';

export function ProvisioningRoutePage() {
  const search = useSearch({ from: '/app/provisioning' });
  const source = (search.source ?? 'provisioning') as
    'provisioning' | 'marketplace' | 'instances' | 'applications' | 'agents' | 'crm';
  return (
    <ProvisioningPage
      initialProduct={search.product ?? ''}
      source={source}
      presentationMode={search.mode ?? 'customer'}
      existingInstanceId={search.instance}
      replacementId={search.replacement}
      preferredConnectionId={search.connection}
    />
  );
}

export function CrmSimulatorRoutePage() {
  return <ProvisioningPage source="crm" />;
}
