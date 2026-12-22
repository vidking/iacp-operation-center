export function generateSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(36));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return 'Aa1-' + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
