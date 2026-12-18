export function isAuthorizedLiveControlPlaneConnection(
  connection:
    | {
        active?: boolean;
        kind?: string;
        mode?: string;
        scopeConfirmed?: boolean;
        endpoint?: string;
      }
    | undefined,
): boolean {
  if (
    !connection?.active ||
    connection.kind !== 'controlplane-v2' ||
    connection.mode !== 'LIVE' ||
    connection.scopeConfirmed !== true ||
    !connection.endpoint
  )
    return false;
  try {
    return new URL(connection.endpoint).hostname.replace(/\.$/u, '') !== 'iac.cyberfuel.com';
  } catch {
    return false;
  }
}
