export const TIPOS_DE_PRODUCAO = [
  'type:app',
  'type:ui',
  'type:data-access',
  'type:feature',
  'type:util',
  'type:core',
  'type:auth',
  'type:data',
  'type:domain-ui',
  'type:e2e',
];

// Eixo `scope:*` (vertical) + eixo `type:*` (horizontal). Toda lib carrega
// `[scope:<X>, type:<Y>]`. Apps de produção (`type:app`) e suítes E2E
// (`type:e2e`) podem consumir os tipos de produção; apps não dependem de E2E.
export const RESTRICOES_POR_TAG = [
  {
    sourceTag: 'type:app',
    onlyDependOnLibsWithTags: TIPOS_DE_PRODUCAO.filter((tipo) => tipo !== 'type:e2e'),
  },
  {
    sourceTag: 'scope:shared',
    onlyDependOnLibsWithTags: ['scope:shared'],
  },
  {
    sourceTag: 'scope:selecao',
    onlyDependOnLibsWithTags: ['scope:selecao', 'scope:shared'],
  },
  {
    sourceTag: 'scope:ingresso',
    onlyDependOnLibsWithTags: ['scope:ingresso', 'scope:shared'],
  },
  {
    sourceTag: 'scope:portal',
    onlyDependOnLibsWithTags: ['scope:portal', 'scope:shared'],
  },
  {
    sourceTag: 'scope:configuracao',
    onlyDependOnLibsWithTags: ['scope:configuracao', 'scope:shared'],
  },
  {
    sourceTag: 'type:feature',
    onlyDependOnLibsWithTags: [
      'type:ui',
      'type:data-access',
      'type:util',
      'type:core',
      'type:auth',
      'type:data',
      'type:domain-ui',
    ],
  },
  {
    sourceTag: 'type:ui',
    onlyDependOnLibsWithTags: ['type:util', 'type:core'],
  },
  {
    // `type:domain-ui` é a apresentação de um agregado de domínio compartilhada entre apps
    // (ADR-0030): usa o `type:ui` e lê `type:data` só por tipos, o que a lib reforça no lint.
    sourceTag: 'type:domain-ui',
    onlyDependOnLibsWithTags: ['type:ui', 'type:util', 'type:core', 'type:data'],
  },
  {
    // Bibliotecas de acesso HTTP precisam dos tipos e serviços de `type:data`.
    // Sem essa dependência, precisariam usar `type:feature`, que é mais permissivo.
    sourceTag: 'type:data-access',
    onlyDependOnLibsWithTags: ['type:util', 'type:core', 'type:data', 'type:auth'],
  },
  {
    sourceTag: 'type:util',
    onlyDependOnLibsWithTags: ['type:util'],
  },
  {
    // `type:core` é leaf no eixo type — não importa nada de outras libs
    // pelo type. Lista vazia bloqueia qualquer dep cross-type.
    sourceTag: 'type:core',
    onlyDependOnLibsWithTags: [],
  },
  {
    sourceTag: 'type:auth',
    onlyDependOnLibsWithTags: ['type:core', 'type:util'],
  },
  {
    // `type:data` admite `type:auth` porque
    // `libs/shared-data/src/lib/config/runtime-config.provider.ts`
    // importa `AUTH_CONFIG` de `@uniplus/shared-auth` (ADR-0021).
    sourceTag: 'type:data',
    onlyDependOnLibsWithTags: ['type:core', 'type:util', 'type:auth'],
  },
];
