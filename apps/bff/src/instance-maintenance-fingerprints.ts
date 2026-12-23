export const instanceMaintenanceFingerprints = {
  policy: '78f258f861896b4cca461310d92da054b9f99047ef038c98bd470dcc233c87cf',
  sshKeys: '35ae247cbe57c3f6db576c0d2c7dd28e970130ff472a2555c35e5b4118690d2f',
  addSshKey: '1b7c5fed0364e21a5870b2d44a401aff56f89c04062cf39ba5e29ccc8ed770b4',
  removeSshKey: 'f2d29d327cb6eab8afacb74ba34ad35c30f95015e1792d351a191195c0d68da1',
  metrics: '989ad9eb072dfbd913e6774e9ceaf742ed1d902d4cf9d5d84715c483f88d65bd',
  snapshots: '639ec3a7e15b0703d42f2fe4634a73b5a821eda348281fb35535b34a43b40260',
  snapshotOperation: 'bd8a7e5b00ddc189abf86352cd6c46b90e032079c1aa7ec44e44fc6f7b50c4a0',
  create: 'b2b6fba34d94a79ab799e7277eb4826ca647373fb8b4f17b8c900a87b2776a35',
  restore: '629640e31504c34a10d31a6b49f1b5f9560856d026854641e8198f67f603d124',
  delete: 'af7f781784724ed036d08f5ec2adb4822814ca3ae992d9b4ac26a961565032ca',
  firewall: 'd7d5aea86bc4f3d461567b828f503dc718129354f93a779d9f837fd74f7d5bec',
  setFirewall: '7510c55d8658e40a069177a2430c057bac3aa645d4bc2da84f3cbc569df07c2e',
  addFirewallRule: '4edab14cc0fe8dddb04b67de40c59a8c28da666f032bddeec8f421f50883a707',
  updateFirewallRule: 'bf023473cc8d002938aa0e30dac54e583be39e0782a21866b86fdfe21219b7f6',
  removeFirewallRule: 'c3fbe3c56d186b24116b58e6ba9b744a2ea1ed524b52365e87cc28f97cb26f7e',
  reinstall: '5269d5a3b086124fdd3ed1249deda1b07972c92ef0e4c2e7cddbc6641c20a5dc',
  reinstallImpact: 'bab932c8e19144cd5c36816e523d1989cd645e2328b6a9e6ab4902967ac92865',
  reinstallOperation: '1c1cbffe812a649cea08482fe83b9c0ed4162e78501a5c50cceefb361598655a',
  consoleSessions: 'f0b8d465ce5c36404db48e0d86a74e08384ef945298b22ca24d97c2aa4da09d7',
  createConsoleSession: '18ba1ac611177d03f3dd55275337d7e7fb0710aa5d544de1aa1b67f6eabcccea',
  createConsoleSessionCompatibility:
    '767836234437796d5abb9e88e2ca771f8694f5c7de2683c6377d8ebe5ddd0472',
  consoleSession: 'ef4ec7f530cc9e0c7c2a3dc06967631b843ec5c4bac6f7b0c4ba06a62b85f991',
  closeConsoleSession: '1bac20db94495cde5b5673f35869a5d6fa0ee05c2d2b95ececbdeeb8b6f90b8b',
  getRootPassword: 'b80eac6dcc58255a6ba571c9bc753b7ac59cc2db7a9323fbbe7d22131f5ba51a',
  setRootPassword: '2d8245f316365556fd06dc50b9d505f082274825c13fde20a28a4c314967a891',
} as const;

export const typedFirewallFingerprints: Partial<
  Record<keyof typeof instanceMaintenanceFingerprints, string>
> = {
  firewall: 'b9abfe322f85a571032e8606da59a2988bf37cebdf435f7ef0b47942a7603507',
  setFirewall: 'a32986fcc62234351a0681a7b15acaec8871cc70bbdb8ca887a3bf5d4fe335a3',
  addFirewallRule: '321695d0cd66a9a673b7794d9955152de36f89aa43eebe35f229ce5e60c5ddff',
  updateFirewallRule: 'de39393dcaec49c59c003885143172f7b61de968f3d6a20dc6f7e8db4e8ee46d',
  removeFirewallRule: 'f2dc8e6dc0d87533ddf1bd499e35083d4ed08e272c421eaced04d88c69890833',
};
