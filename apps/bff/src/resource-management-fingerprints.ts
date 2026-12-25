export const managementFingerprints = {
  releases: 'cc71a21e389823daf5e1ab548d9e4993defa2a1d62b40161be19c9f5f852ac18',
  releaseChange: 'a0fa678b55d183a4326ff1c1e79046081ad57e9b4b1111a8015f2529e9823580',
  projectVariables: '09730427bab19a7cdf0718db73fba4ebdd85f4e5452ce87154bf3ae434f02f6e',
  revealProjectVariable: '2f3c82147a6f2e23748da3fc67f173ea9de3be26d6ac79a7b658f83a963977db',
  applyProjectVariables: 'f18a13ecd2976abd6256525c2c12e9846b19037b521c1ec2f5ada46556f7037c',
  management: '1783b0a0ac5ac68e5d0dc4eaa248d1517061766e98c5b8dfbdf60e5339fd4071',
  revokeManagement: 'e2b8f4d7f6b00752a210291c1ef1df2c22edcd2ebe5e7407be641a0eb7181cfe',
  projects: 'ec948110cbd43c9f7576ac63728f32721d7cdcbd76b2af07d86a294f2970e7dd',
  environment: 'a7625a22ff02079f492fa9f029427ab3c155bb283a2a146c9b47448e4652d9ee',
  revealEnvironmentSecret: '3126a2a4cd85a66e34bc3a1dcbed714f2d79800e6fb007fdb48d8c3321dcf822',
  application: '9715f29539ed3cca6c7b96be95565c0ac9ff4d3f0522d3b553bf286e57145f0f',
  docker: 'f65162ba2e152d1c4a6f4dbcad25904df0c2a77e00553a3582ba07a4e4a97f15',
  operation: '01613198cfe3e246b75a2cffc52d286f4b2cceb8a04d0a3a9636142db53dd9a5',
  validateEnvironment: '271118ddaaab553b21b597f3759090ebf94bb65af155d85f3db34d3fe1bfc90a',
  applyEnvironment: '9e130d4dcf2e89bb1a0ccddab757f02068e998ad30d79e817b847c6716b65ae6',
  validateProject: '5e7680b34b20eb7e9d72cfde5b9c9346d348e485dc0fe5c97ac29a21cb8d3da4',
  createProject: '486ce39c3c7447b6f73776ead08ac3f5e634ecc65309c41823d7cdfebf923efa',
  applyDomain: '04b14283cd38bcffdf8658a10c561e95088b72ef3f3f7011bc04bdb5b731849e',
  removeProject: '1f192ea815b8ad2e3acad4c067526053fb28031ff692004d82b0154db4a7f6a7',
  applicationSchema: '272f7948c46fdb48df27cbb47c92722ed7f0925f26c88f956125fa628fc6b73f',
  updateProject: 'de28e7e0f99b976fca3c72c1294c408483234c13989f7fc663d3b7c04923486b',
  applicationRemovalImpact: '66fb3f8ef18d1cca2deebe62e3b187dc0b5c133af650b7b5ae281411674a024f',
  removeApplication: 'd7256e643288f115afa8ba61d15b933f92742dda2c0f721a2bef59079d0dcf76',
} as const;

export const applicationInstallOnInstanceFingerprint =
  '4edeacd98a894c6c52ccd7a0ca8a93657c38ca8388caea9258e19af2e2143e16';

export const applicationCredentialReceiptFingerprint =
  '6a73d87ceb5fad78c7b8e167fe859d7408c09631c288111d070eb40d0786724b';
export const applicationDeliveryReceiptFingerprint =
  'dded5b89088254b506866ccf17404c51950b583e816ba7de769663046ed3ac2b';

export const instanceDockerFingerprints = {
  projectVariables: '02b0b0d4d97b12056f07d353ab0f94ed69440b407d8d623176e7c8d83c053227',
  revealProjectVariable: '585051f655f2880e7c4d82f5c44e9ad88e14140502f4cf073306057fbfc46902',
  applyProjectVariables: '8c86661b8071fb786778b76f573113c7cde520d3060c733b4f991ee421ccdaba',
  projects: 'ba20f3418e55af07f69d69015ef442a5d4ca3dedb2a56e8f67d8ea47c14c36e5',
  docker: '070b5f7e21903cb76ef124c8a838c67aa472783fca8ac4ec0b8c1abef6a294c1',
  validateProject: '5ab6165780384c4afa62c16079f1e0a6e2b787b35161d8369e67a97499fa0b06',
  createProject: 'b30e6304667784c864e789492388921394ce22446b71452dd3cf9443a14e6827',
  removeProject: '07b86a020697b46353da0dce986092d5502c139b6ab2a151fffcf2e8d1d5f012',
  updateProject: '890cac5381606ba3bf1ceedb2b801228a1252034a8d0eb904653d4ece9cb57b1',
} as const;

export const serviceDockerWithInstallFingerprint =
  '6d3829d028cc9b2bc8bcd66ba00fcc841a8aaebc1a6b7ed64356a97e775c1ce0';

/** Contrato 607bc22: DockerProjectRequest admite `source_url`. Las huellas previas siguen válidas. */
export const projectImportFingerprints = {
  service: {
    validateProject: 'be27e461d4e934fef829cfa52011625d9d567d9b73993c60cea29e9ffe172c98',
    createProject: '5bdb5b856b2bde07e266714695aca518f81d4a513a253364645f2ef6ee372d26',
    updateProject: '10cb10b261bd38e6c53bd917996f9c11ceabffbce360d6f1dba2b209ff1a7a07',
  },
  instance: {
    validateProject: '5b89863b70582bde9193b24b6a44853413a50bdf2dedc48e3f15a42798cd6132',
    createProject: '6a7953e732c4417e7995a3b1c391548b7c8cdad8ebcdbb7c54f4ef07cb0f4611',
    updateProject: '77edae2f335c3ce00754849094b05d9513e82f44734b01ea475087e13e3887ff',
  },
} as const;

/** IACP 607bc22 añade `edge_mode` (opcional) a la configuración de aplicaciones. */
export const applicationInstallOnInstanceFingerprints = [
  applicationInstallOnInstanceFingerprint,
  '7072385296c0c3520a50d47067cbfb5d906a3a85661e9cca7be7812b5103283b',
  // cb37e07: `auth_mode: later` en el agente.
  '6ed2887db4c7155c33c1d4604a37a27693dcec82675ba84aec25ec4feba942cf',
  // ca595e7: solo cambia la descripción de `auth_mode: later`.
  '6aedd2f377fc9fc676d79ff8161fd51e27c980e3addd6ee357534ea54f19bcf1',
];
