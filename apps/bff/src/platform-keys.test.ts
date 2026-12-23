import { expect, it } from 'vitest';
import { isPlatformSshKey } from './instance-maintenance.js';

it('protege solo las claves de la plataforma', () => {
  for (const comment of ['iacp-installer', 'iacp-maintenance', 'iacp-console'])
    expect(isPlatformSshKey(comment)).toBe(true);
  for (const comment of ['', 'david@laptop', 'iacp-mi-clave'])
    expect(isPlatformSshKey(comment)).toBe(false);
});
