import { useCallback, useEffect, useRef, useState } from 'react';
import {
  useInstance,
  useInstanceNetwork,
  useManagementRead,
  type useServiceInstancesForInstance,
} from '../query';
import { resolveServiceContext } from './context';

export type ReplacementRecord = {
  connectionId: string;
  instanceId: string;
  serviceId: string;
  product: string;
  operationId: string;
  address?: string;
};

export function assignedInstanceAddress(
  instance?: Record<string, unknown>,
  network?: Record<string, unknown>,
) {
  const allocation = network?.network_allocation ?? instance?.network_allocation;
  if (
    allocation &&
    typeof allocation === 'object' &&
    'status' in allocation &&
    allocation.status === 'allocated' &&
    'address' in allocation &&
    typeof allocation.address === 'string'
  )
    return allocation.address;
  return undefined;
}

type Verification = {
  instancePreserved: boolean;
  empty: boolean;
  address?: string;
  addressMatches?: boolean;
};

export function verifyReplacementInventory(
  record: ReplacementRecord,
  instance: Record<string, unknown> | undefined,
  network: Record<string, unknown> | undefined,
  services: Record<string, unknown>[],
): Verification {
  const address = assignedInstanceAddress(instance, network);
  return {
    instancePreserved:
      String(instance?.instance_id ?? instance?.id ?? '') === record.instanceId &&
      instance?.status === 'ready',
    empty: resolveServiceContext(services, record.instanceId).services.length === 0,
    address,
    addressMatches: record.address && address ? record.address === address : undefined,
  };
}

export function useApplicationReplacement(
  connectionId: string,
  instanceId: string,
  scope: string | undefined,
  related: ReturnType<typeof useServiceInstancesForInstance>,
) {
  const storageKey =
    scope && instanceId
      ? 'iacoc-replacement:' + JSON.stringify([scope, connectionId, instanceId])
      : '';
  const [saved, setSaved] = useState<{ key: string; record: ReplacementRecord }>();
  const record = saved?.key === storageKey ? saved?.record : undefined;
  const [verified, setVerification] = useState<{ operationId: string; value: Verification }>();
  const verification =
    verified?.operationId === record?.operationId && verified
      ? {
          ...verified.value,
          empty:
            verified.value.empty &&
            related.isSuccess &&
            resolveServiceContext(related.data ?? [], instanceId).services.length === 0,
        }
      : undefined;
  const [checking, setChecking] = useState(false);
  const checked = useRef('');
  useEffect(() => {
    setVerification(undefined);
    checked.current = '';
    if (!storageKey) return;
    try {
      const value = JSON.parse(
        sessionStorage.getItem(storageKey) ?? 'null',
      ) as ReplacementRecord | null;
      if (
        value &&
        value.connectionId === connectionId &&
        value.instanceId === instanceId &&
        typeof value.operationId === 'string' &&
        typeof value.serviceId === 'string' &&
        ['n8n', 'nextcloud', 'hermes', 'openclaw'].includes(value.product)
      )
        setSaved({ key: storageKey, record: value });
    } catch {
      /* Evidence can always be recovered from IACP activity. */
    }
  }, [storageKey, connectionId, instanceId]);
  const operation = useManagementRead(
    connectionId,
    record?.serviceId ?? '',
    'operation',
    Boolean(record),
    record?.operationId,
  );
  const item = operation.isError ? undefined : operation.data?.item;
  const success =
    item?.status === 'succeeded' &&
    item.service_id === record?.serviceId &&
    item.guest_operation_id === record?.operationId &&
    ['application_remove', 'remove_application'].includes(String(item.action)) &&
    (item.result as Record<string, unknown> | undefined)?.vm_preserved === true &&
    (item.result as Record<string, unknown> | undefined)?.instance_id === record?.instanceId;
  const instance = useInstance(connectionId, instanceId, false);
  const network = useInstanceNetwork(connectionId, instanceId, false);
  const refetchInstance = instance.refetch;
  const refetchNetwork = network.refetch;
  const refetchRelated = related.refetch;
  const verify = useCallback(async () => {
    if (!record || !success) return;
    setChecking(true);
    setVerification(undefined);
    try {
      const [server, ip, inventory] = await Promise.all([
        refetchInstance(),
        refetchNetwork(),
        refetchRelated(),
      ]);
      if (server.isSuccess && ip.isSuccess && inventory.isSuccess)
        setVerification({
          operationId: record.operationId,
          value: verifyReplacementInventory(
            record,
            server.data?.item,
            ip.data?.item,
            inventory.data ?? [],
          ),
        });
    } finally {
      setChecking(false);
    }
  }, [record, success, refetchInstance, refetchNetwork, refetchRelated]);
  useEffect(() => {
    if (!success || !record || checked.current === record.operationId) return;
    checked.current = record.operationId;
    void verify();
  }, [success, record, verify]);
  const start = (next: ReplacementRecord) => {
    setSaved({ key: storageKey, record: next });
    setVerification(undefined);
    checked.current = '';
    if (storageKey)
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* Memory fallback. */
      }
  };
  const clear = () => {
    setSaved(undefined);
    setVerification(undefined);
    if (storageKey)
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        /* Memory fallback. */
      }
  };
  return { record, start, clear, operation, success, verification, checking, verify };
}
