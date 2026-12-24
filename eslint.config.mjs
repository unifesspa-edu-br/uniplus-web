import { RESTRICOES_POR_TAG, TIPOS_DE_PRODUCAO } from './tools/eslint/restricoes-por-tag.mjs';
import { seletoresDoEspecificador } from './tools/eslint/especificador-de-modulo.mjs';
import { restricoesDePontosPublicos } from './tools/eslint/pontos-de-entrada-publicos.mjs';
import prazosDeEsperaDaApiReal from './tools/eslint/prazos-de-espera-da-api-real.mjs';
import nx from '@nx/eslint-plugin';
import { builtinRules } from 'eslint/use-at-your-own-risk';
import sonarjs from 'eslint-plugin-sonarjs';
import css from '@eslint/css';
import { tailwind4 } from 'tailwind-csstree';
import { fileURLToPath } from 'node:url';

// Caminho escrito a partir da raiz pede `basePath: RAIZ`: nos projetos com configuração própria, o
// ESLint resolve os caminhos a partir da pasta do projeto.
const RAIZ = fileURLToPath(new URL('.', import.meta.url));

const IMPORTS_PESADOS_NA_ABERTURA = {
  paths: ['@uniplus/shared-ui', '@uniplus/shared-ui/components'].map((name) => ({
    name,
    allowTypeImports: true,
    message:
      'A abertura do aplicativo importa só pontos de entrada pequenos (ex.: @uniplus/shared-ui/sessao).',
  })),
};

const ARQUIVOS_DE_CODIGO = ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'];

// O apoio de teste (`type:testing`) só chega a quem roda no Vitest; o resto é código de produção.
// Uma lista só gera os globs dos dois blocos de fronteira e o seletor que barra o import relativo.
const NOMES_DE_ARQUIVO_DE_TESTE = ['*.spec', '*.testing', '*.setup', 'test-setup'];
const ARQUIVOS_DE_TESTE = NOMES_DE_ARQUIVO_DE_TESTE.map((nome) => `**/${nome}.ts`);

// `\x2f` é a barra: o seletor do ESLint não aceita `/` dentro da expressão regular.
const INICIO_DO_SEGMENTO = String.raw`(^|[.\x2f])`;
const PONTO_DE_ENTRADA_DE_TESTE = String.raw`\x2ftesting`;
const EXTENSAO_OPCIONAL = String.raw`(\.(ts|js|mts))?`;

function finalDoEspecificador(nome) {
  return nome.startsWith('*') ? String.raw`\.${nome.slice(2)}` : `${INICIO_DO_SEGMENTO}${nome}`;
}

const ESPECIFICADOR_DE_TESTE = String.raw`/(${[
  ...NOMES_DE_ARQUIVO_DE_TESTE.map(finalDoEspecificador),
  PONTO_DE_ENTRADA_DE_TESTE,
].join('|')})${EXTENSAO_OPCIONAL}$/`;

// O `@nx/enforce-module-boundaries` não olha import relativo dentro do mesmo projeto; esta regra do
// núcleo, com nome que nenhum projeto redefine, fecha essa brecha para arquivo ou ponto de entrada de
// teste (`@angular/core/testing`, `@uniplus/shared-core/http/testing`).
const IMPORTA_ARQUIVO_DE_TESTE = seletoresDoEspecificador(ESPECIFICADOR_DE_TESTE).map(
  (selector) => ({
    selector,
    message:
      'Arquivo de produção não importa nem reexporta arquivo ou ponto de entrada de teste (.spec, .testing, .setup, test-setup, /testing): o apoio de teste entraria no build.',
  }),
);

// `import x = require()` não passa pelo `@nx/enforce-module-boundaries`: a forma inteira fica proibida.
const IMPORT_COM_REQUIRE = {
  selector: "TSImportEqualsDeclaration[moduleReference.type='TSExternalModuleReference']",
  message:
    'O projeto usa módulos ES: `import x = require()` esconde a fronteira do apoio de teste. Use `import`.',
};

const IMPORTS_DE_TESTE_BANIDOS = ['vitest', 'vitest/*', '@vitest/*', '@analogjs/vitest-angular*'];

// O apoio de teste depende do `shared-core`; o inverso fecharia um ciclo.
const TIPOS_QUE_NAO_USAM_O_APOIO = ['type:core'];

function usaOApoioDeTeste(restricao) {
  return (
    restricao.sourceTag.startsWith('type:') &&
    !TIPOS_QUE_NAO_USAM_O_APOIO.includes(restricao.sourceTag)
  );
}

// App e data acessam documentos do contrato somente em arquivos de teste.
function comApoioDeTeste(restricoes) {
  return restricoes.map((restricao) =>
    usaOApoioDeTeste(restricao)
      ? {
          ...restricao,
          onlyDependOnLibsWithTags: [
            ...restricao.onlyDependOnLibsWithTags,
            'type:testing',
            ...(['type:app', 'type:data'].includes(restricao.sourceTag) ? ['type:contrato'] : []),
          ],
        }
      : restricao,
  );
}

function regraDeFronteira(opcoes) {
  return {
    '@nx/enforce-module-boundaries': [
      'error',
      { allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$'], ...opcoes },
    ],
  };
}

export default [
  prazosDeEsperaDaApiReal,
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    // Comentário `eslint-disable` não silencia regra nenhuma: a supressão é proibida (CONTRIBUTING, § Métricas de qualidade).
    linterOptions: { noInlineConfig: true },
  },
  {
    ignores: ['**/dist', '**/vite.config.*.timestamp*', '**/vitest.config.*.timestamp*'],
  },
  { basePath: RAIZ, ignores: ['libs/shared-ui/src/assets/**'] },
  {
    basePath: RAIZ,
    files: ['apps/*/src/app/app.ts', 'apps/*/src/app/app.routes.ts'],
    rules: { 'no-restricted-imports': ['error', IMPORTS_PESADOS_NA_ABERTURA] },
  },
  {
    basePath: RAIZ,
    files: ['apps/*/src/app/app.config.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          ...IMPORTS_PESADOS_NA_ABERTURA,
          patterns: [
            {
              group: ['**/environments/environment', '**/environments/environment.*'],
              message: 'A configuração vem do runtime-config, conforme a ADR-0021.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.ts'],
    plugins: {
      'fronteira-das-bibliotecas': {
        rules: { 'ponto-de-entrada-publico': builtinRules.get('no-restricted-syntax') },
      },
    },
    rules: {
      'fronteira-das-bibliotecas/ponto-de-entrada-publico': [
        'error',
        ...restricoesDePontosPublicos(),
      ],
    },
  },
  {
    // Produção não importa o apoio de teste nem o Vitest; `noInlineConfig` impede silenciar a regra.
    files: ARQUIVOS_DE_CODIGO,
    ignores: ARQUIVOS_DE_TESTE,
    plugins: {
      'apoio-de-teste': {
        rules: { 'arquivo-de-teste-fora-da-producao': builtinRules.get('no-restricted-syntax') },
      },
    },
    rules: {
      'apoio-de-teste/arquivo-de-teste-fora-da-producao': [
        'error',
        ...IMPORTA_ARQUIVO_DE_TESTE,
        IMPORT_COM_REQUIRE,
      ],
      ...regraDeFronteira({
        enforceBuildableLibDependency: true,
        depConstraints: [
          ...RESTRICOES_POR_TAG,
          {
            sourceTag: '*',
            onlyDependOnLibsWithTags: TIPOS_DE_PRODUCAO,
            bannedExternalImports: IMPORTS_DE_TESTE_BANIDOS,
          },
        ],
      }),
    },
  },
  {
    files: ARQUIVOS_DE_TESTE,
    rules: regraDeFronteira({
      enforceBuildableLibDependency: false,
      depConstraints: [
        ...comApoioDeTeste(RESTRICOES_POR_TAG),
        { sourceTag: 'type:testing', onlyDependOnLibsWithTags: ['type:core', 'type:contrato'] },
      ],
    }),
  },
  {
    // Métricas de qualidade (CONTRIBUTING.md, seção "Métricas de qualidade"): o aviso é a medida.
    // Valem em produção, specs e E2E, como aviso até o projeto zerar a dívida; os clientes OpenAPI
    // gerados ficam fora.
    files: ['**/*.ts'],
    ignores: ['libs/shared-data/src/lib/api/*/schema.ts', 'src/lib/api/*/schema.ts'],
    plugins: { sonarjs },
    rules: {
      'max-lines': ['warn', { max: 400, skipBlankLines: false, skipComments: false }],
      'max-lines-per-function': ['warn', { max: 15, skipBlankLines: false, skipComments: false }],
      complexity: ['warn', 10],
      'max-params': ['warn', 4],
      'sonarjs/cognitive-complexity': ['warn', 15],
    },
  },
  {
    // Nos testes, a função passada ao describe agrupa os casos e seria medida inteira: o limite por
    // função fica desligado na camada de testes. Os demais limites valem.
    files: ['**/*.spec.ts', '**/*.setup.ts'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    // libs/shared-e2e sem dívida de métricas: o CI barra.
    files: ['libs/shared-e2e/**/*.ts'],
    rules: {
      'max-lines': ['error', { max: 400, skipBlankLines: false, skipComments: false }],
      'max-lines-per-function': ['error', { max: 15, skipBlankLines: false, skipComments: false }],
      complexity: ['error', 10],
      'max-params': ['error', 4],
      'sonarjs/cognitive-complexity': ['error', 15],
    },
  },
  {
    files: ['libs/shared-e2e/**/*.spec.ts', 'libs/shared-e2e/**/*.setup.ts'],
    rules: { 'max-lines-per-function': 'off' },
  },
  {
    // apps/ingresso-e2e sem dívida de métricas: o CI barra.
    basePath: RAIZ,
    files: ['apps/ingresso-e2e/**/*.ts'],
    rules: {
      'max-lines': ['error', { max: 400, skipBlankLines: false, skipComments: false }],
      'max-lines-per-function': ['error', { max: 15, skipBlankLines: false, skipComments: false }],
      complexity: ['error', 10],
      'max-params': ['error', 4],
      'sonarjs/cognitive-complexity': ['error', 15],
    },
  },
  {
    basePath: RAIZ,
    files: ['apps/ingresso-e2e/**/*.spec.ts', 'apps/ingresso-e2e/**/*.setup.ts'],
    rules: { 'max-lines-per-function': 'off' },
  },
  {
    // apps/portal-e2e sem dívida de métricas: o CI barra.
    basePath: RAIZ,
    files: ['apps/portal-e2e/**/*.ts'],
    rules: {
      'max-lines': ['error', { max: 400, skipBlankLines: false, skipComments: false }],
      'max-lines-per-function': ['error', { max: 15, skipBlankLines: false, skipComments: false }],
      complexity: ['error', 10],
      'max-params': ['error', 4],
      'sonarjs/cognitive-complexity': ['error', 15],
    },
  },
  {
    basePath: RAIZ,
    files: ['apps/portal-e2e/**/*.spec.ts', 'apps/portal-e2e/**/*.setup.ts'],
    rules: { 'max-lines-per-function': 'off' },
  },
  {
    // Templates: o parser de template do angular-eslint vem da configuração de cada projeto.
    files: ['**/*.html'],
    rules: {
      'max-lines': ['warn', { max: 400, skipBlankLines: false, skipComments: false }],
      '@angular-eslint/template/no-duplicate-attributes': 'error',
    },
  },
  {
    // CSS com a sintaxe do Tailwind 4 (CONTRIBUTING.md, seção "Lint de CSS"). Os tokens do Uni+ DS
    // são definidos em outro arquivo, por isso variável desconhecida não é erro.
    files: ['**/*.css'],
    plugins: { css },
    language: 'css/css',
    languageOptions: { customSyntax: tailwind4 },
    rules: {
      ...css.configs.recommended.rules,
      'css/no-invalid-properties': ['error', { allowUnknownVariables: true }],
      'css/relative-font-units': ['error', { allowUnits: ['rem', 'em'] }],
      'css/use-baseline': [
        'error',
        {
          // Acabamento que o navegador sem suporte ignora sem prejuízo do uso.
          allowProperties: [
            'accent-color',
            'overscroll-behavior',
            'print-color-adjust',
            'resize',
            'scrollbar-color',
            'scrollbar-gutter',
            'scrollbar-width',
            'user-select',
          ],
          allowPropertyValues: { 'break-after': ['avoid'] },
          allowAtRules: ['page'],
          allowSelectors: ['marker'],
        },
      ],
    },
  },
  {
    // Camadas que precisam vencer a especificidade de qualquer componente: utilitários de leitor de
    // tela e de impressão, preferência de movimento reduzido e o documento no papel.
    basePath: RAIZ,
    files: [
      'libs/shared-ui/src/styles/base.css',
      'libs/shared-ui/src/styles/tokens/preferencias-do-usuario.css',
      '**/*-impressao.css',
    ],
    rules: { 'css/no-important': 'off' },
  },
  {
    // No papel, pt é a unidade de tamanho de fonte.
    files: ['**/*-impressao.css'],
    rules: { 'css/relative-font-units': 'off' },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
];
