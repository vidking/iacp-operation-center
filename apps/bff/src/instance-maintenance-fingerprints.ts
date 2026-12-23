// Huellas sin descripciones: fijan la forma y la seguridad de cada operación, no su redacción.
export const instanceMaintenanceFingerprints = {
  activity: 'e48a2cfa041826dbe1eaa22cebaaf4987fee4fe8b7153da0b887fd758d50ddbb',
  policy: 'b3709308e4039af4309f38a3a71dfe4972ba464501ac3274b1831a6b49df7a46',
  sshKeys: '087687dcb73ab93d03da14a6ba135147445414298e17d93a29fe9e6d5c531068',
  addSshKey: '1d26ee8aafed03b1751c31f8a4a8428b43ca16c8a5207b9c9d8df049638028ea',
  removeSshKey: '53ba530f5eea0ceaaed898347903867cfae1f545143f2cf746238a21bcd64a6c',
  metrics: '4e3ebc0eabc76d2466e028cfd3b083077818f6fde7d7ea51d633149d699c92b6',
  snapshots: 'd7fea784809a466a8948f77992fa1eccece6c3ebf2ceef1c874df6e2030fc89d',
  snapshotOperation: '1b17e912b3e6b32d24b09c8aae9720e7ebf01aeeaefbfb38ccac1109c0ded165',
  create: '208494be1f0201c4f3d230e2f2ceef8992e258fd3f63693982cc3780d1803344',
  restore: '043259348fc634cad8f077acf3129528444161298b0aaae0b21bbccc6b8ec1e3',
  delete: '2caca276703234127b3b9e48f49617d00de7fedbba6295614ea6c78879541240',
  firewall: '45a953fcc6800425c854d3763438b85325ffdeefac7a1297896875938b3790c1',
  setFirewall: '0c07b5f7da175cc313458b6143e74230e0ccaf3bae8e028a21996c39651944e1',
  addFirewallRule: 'c6c4616b54c11bd0abccdca66e1bf7d1d29795ec3ec2f64bc695877e341bbd04',
  updateFirewallRule: '62112c4df38e35a4f4bf36200d6b6bccada2322a25b5b5846416c935b240b050',
  removeFirewallRule: '9ddda08a0f65f72b82e5ef5a42028669981c7e32f23a0810d3176da13498f62e',
  reinstall: 'c4e6024d4eef5a25861145b8c5948bd4cd7276b2e1a4b33e5e6ca021e82b6021',
  reinstallImpact: 'e4950f8f51ef14f3c45b1a3afe178043ee4b4342486695ee74b911b5d3699068',
  reinstallOperation: 'ffc53d46135ed9140f2701e49eaef38dc9cb3ede72a426b9204716cd2b42b247',
  consoleSessions: '5e69c5e66f3d7724f125f48a5a957bdb4dd9c607751556264e7f7c20f5c0ccd6',
  createConsoleSession: '767836234437796d5abb9e88e2ca771f8694f5c7de2683c6377d8ebe5ddd0472',
  createConsoleSessionCompatibility:
    '767836234437796d5abb9e88e2ca771f8694f5c7de2683c6377d8ebe5ddd0472',
  consoleSession: '94d549d2b5069b2231d86f2ea4958b4ed738573621837128e8a904dfcff777a3',
  closeConsoleSession: 'd164ab2e4140de03633e244d0edfc0671fbad4d7351425652fde7ece20613224',
  getRootPassword: '118148debed21eb45311b8f48a548b421eb3ad27e79d660414619b48e39f5696',
  setRootPassword: '3bf879cd1dd5e667f9950cb19d927eb309160b584d5dba8a262bcbc9dcdbf7ef',
  getHostname: 'c533c2430e2e20037bde393a16c6a74c436112c4390562dc63dfa790b9bf2943',
  setHostname: '1bf28bae8eb81fc1fbd0b47742d86dee07b594b8ae29f07a6bf0194b76245b88',
} as const;

export const typedFirewallFingerprints: Partial<
  Record<keyof typeof instanceMaintenanceFingerprints, string>
> = {
  firewall: 'f23119cb5629489668c722a938bbb85f7495c209e1369d450dbc46a013c7f690',
  setFirewall: '77d174a443395484ef7e54bfeb0617b88b7f63b75a04f1a38f268a202265101b',
  addFirewallRule: '70bb2a6cc2b67d93528ea480dcc18c0db53bd76b83084ff73b211ced1ff063a7',
  updateFirewallRule: '89e2dc6a2e0e15b5d0e6d19887fb1dfaff043c00d96c98780dc060fd010983af',
  removeFirewallRule: 'aa2e09f1f671152aaccb554b90750948027a97435fb28d68f25959b01944398e',
};

/** IACP 607bc22: `edge_mode` opcional en la aplicación que se instala al reinstalar. */
export const reinstallEdgeModeFingerprint =
  'b45a1898d332cc1d211b67b48d824bf0141f10a51a2a0f2a2b8cc3762012497c';

/** IACP cb37e07: la aplicación que se instala al reinstalar admite `auth_mode: later`. */
export const reinstallLaterAuthFingerprint =
  '078f9d04f9f5e80b8e9aac8cf7481e78d7e66bd5063cf2376e6eeae3dffd165a';
