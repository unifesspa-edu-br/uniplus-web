import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';
import * as path from 'node:path';
import { LARGURAS_DA_JANELA_DE_ACEITE } from '@uniplus/shared-e2e';

const baseURL = process.env['BASE_URL'] || 'http://localhost:4202';

// webkit requer libs Ubuntu (libicudata.so.74, libxml2.so.2 etc.) — só executa em CI.
// Localmente em distros não-Debian, defina CI=true para incluir webkit.
const isCI = !!process.env['CI'];

// GITHUB_ACTIONS (setado só pelo runner do GitHub) distingue do runner Docker
// local (tools/e2e-docker/run.sh), que também exporta CI=true mas pré-inicia
// os apps antes do Playwright subir — lá reusar o servidor é obrigatório, ou
// o Playwright tenta subir de novo na porta já ocupada e aborta.
const isGithubActions = !!process.env['GITHUB_ACTIONS'];

/**
 * A prova real do aceite do termo publica uma versão global do termo na API e deixa pessoas de teste
 * com pendência; por isso só entra na execução quando pedida: `E2E_ACEITE_REAL=1`, com
 * `--project=aceite-do-termo-real`, contra a API que declara `exigeNovoAceiteDeQuemJaTemAcesso`.
 */
const RODAR_ACEITE_REAL = process.env['E2E_ACEITE_REAL'] === '1';

const EXCLUDED_FROM_DEFAULT_PROJECTS = /.*\.(aaa|termo|termo-real|backend|convite)\.spec\.ts$/;
const DEMONSTRACAO_DO_TEXTO_FORMATADO =
  /(termo-institucional-longo|editor-de-texto-formatado).*\.spec\.ts$/;

const INSCRICOES_COM_PROCESSO_PUBLICADO =
  /(inscricao-(ponta-a-ponta|de-quatro-candidatos-em-modalidades-diferentes|com-troca-do-rg-pela-cin|cin-validade-pela-idade|endereco-bairro-e-logradouro)|revisao-e-aceite-sem-corte-em-tela-estreita)\.spec\.ts$/;

const SEM_PROCESSO_PUBLICADO = process.env['E2E_PROCESSO_ID']
  ? []
  : [INSCRICOES_COM_PROCESSO_PUBLICADO];

const SEM_BACKEND_REAL = process.env['E2E_BACKEND_REAL'] ? [] : [/vitrine-anonima\.spec\.ts$/];

const INSCRICAO_QUE_CRIA_O_PROPRIO_PROCESSO =
  /(inscricao-com-recusa-e-conflito-no-envio-de-documento|exclusao-de-arquivo-apos-envio|documento-de-familiar-apos-envio|cartoes-de-documento)\.spec\.ts$/;

const SEM_ROTEIRO_DO_PROCESSO = process.env['E2E_ROTEIRO_DO_PROCESSO']
  ? []
  : [INSCRICAO_QUE_CRIA_O_PROPRIO_PROCESSO];

// Cada preparação descreve um processo distinto necessário aos respectivos casos.
const SEM_PREPARACAO_DE_RECURSO = [
  ...(process.env['E2E_RECURSO_JSON'] ? [] : [/recurso-api-real\.backend\.spec\.ts$/]),
  ...(process.env['E2E_RECURSO_ENCERRADO_JSON']
    ? []
    : [/recurso-api-real-prazo-encerrado\.backend\.spec\.ts$/]),
];

const SOMENTE_NO_CHROMIUM = [
  INSCRICOES_COM_PROCESSO_PUBLICADO,
  INSCRICAO_QUE_CRIA_O_PROPRIO_PROCESSO,
];

/**
 * O convite de assinante cadastra a pessoa e lê o e-mail na API real, e a referência não pode
 * sair do navegador em nenhum dos três: rode com `E2E_BACKEND_REAL=1` e `--workers=1`.
 */
const CONVITE_DE_ASSINANTE_PROJECTS = (
  [
    ['chromium', 'Desktop Chrome'],
    ['firefox', 'Desktop Firefox'],
    ['webkit', 'Desktop Safari'],
  ] as const
).map(([navegador, dispositivo]) => ({
  name: `convite-de-assinante-${navegador}`,
  testMatch: /.*\.convite\.spec\.ts$/,
  workers: 1,
  use: { ...devices[dispositivo] },
}));

const AAA_VIEWPORTS = [
  { name: '320', viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true },
  { name: '768', viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
  { name: 'desktop', viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false },
] as const;

const AAA_THEMES = ['light', 'dark', 'contrast'] as const;
const AAA_FONT_MODES = ['default', 'legible'] as const;

const AAA_PROJECTS = AAA_VIEWPORTS.flatMap((viewport) =>
  AAA_THEMES.flatMap((theme) =>
    AAA_FONT_MODES.map((fontMode) => ({
      name: `aaa-${viewport.name}-${theme}-${fontMode}`,
      testMatch: /.*\.aaa\.spec\.ts/,
      testIgnore: DEMONSTRACAO_DO_TEXTO_FORMATADO,
      metadata: { theme, viewport: viewport.name, fontMode },
      use: {
        ...devices['Desktop Chrome'],
        viewport: viewport.viewport,
        isMobile: viewport.isMobile,
        hasTouch: viewport.hasTouch,
      },
    })),
  ),
);

export default defineConfig({
  // `./src/specs` (não `./src`) — exclui `src/specs-subpath/` (Story #449),
  // que tem baseURL própria (portal servido sob subpath real, porta 4202)
  // e roda via config dedicada (`playwright.subpath.config.ts`). Sem o
  // escopo, este config varria `specs-subpath/` também e rodava contra a
  // porta 4202 (raiz), que não serve `/portal/` — os testes falhariam por
  // navegar pro host/porta errado, não pelo comportamento sob teste.
  ...nxE2EPreset(__filename, { testDir: './src/specs' }),
  outputDir: path.join(workspaceRoot, 'tmp/playwright/portal-e2e'),
  reporter: [
    [
      'html',
      {
        outputFolder: path.join(workspaceRoot, 'tmp/playwright/portal-e2e-report'),
        open: process.env['E2E_REGISTRO_DETALHADO'] === '1' ? 'on-failure' : 'never',
      },
    ],
    ['line'],
    [path.join(workspaceRoot, 'libs/shared-e2e/src/lib/mascarar-resultados.ts')],
  ],
  use: {
    baseURL,
    trace: process.env['E2E_REGISTRO_DETALHADO'] === '1' ? 'on' : 'off',
  },
  webServer: {
    /**
     * Sem a troca de módulos a quente: com ela o Angular baixa junto com a aplicação o que só
     * deveria baixar quando usado, e o teste que corta o download da janela do termo impede o
     * Portal de abrir. A versão empacotada não serve: não tem as rotas de demonstração.
     */
    command: 'npx nx run portal:serve --hmr=false',
    url: 'http://localhost:4202',
    reuseExistingServer: !isGithubActions,
    cwd: workspaceRoot,
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: [
        EXCLUDED_FROM_DEFAULT_PROJECTS,
        DEMONSTRACAO_DO_TEXTO_FORMATADO,
        ...SEM_PROCESSO_PUBLICADO,
        ...SEM_ROTEIRO_DO_PROCESSO,
        ...SEM_BACKEND_REAL,
      ],
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      testIgnore: [
        EXCLUDED_FROM_DEFAULT_PROJECTS,
        DEMONSTRACAO_DO_TEXTO_FORMATADO,
        ...SOMENTE_NO_CHROMIUM,
        ...SEM_BACKEND_REAL,
      ],
      use: { ...devices['Desktop Firefox'] },
    },

    ...(isCI
      ? [
          {
            name: 'webkit',
            testIgnore: [
              EXCLUDED_FROM_DEFAULT_PROJECTS,
              DEMONSTRACAO_DO_TEXTO_FORMATADO,
              ...SOMENTE_NO_CHROMIUM,
              ...SEM_BACKEND_REAL,
            ],
            use: { ...devices['Desktop Safari'] },
          },
        ]
      : []),

    ...(RODAR_ACEITE_REAL
      ? [
          {
            name: 'aceite-do-termo-real',
            testMatch: /.*\.termo-real\.spec\.ts$/,
            workers: 1,
            use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } },
          },
        ]
      : []),
    ...(process.env['E2E_BACKEND_REAL'] === '1' && process.env['E2E_PROCESSO_ID']
      ? [
          {
            name: 'portal-backend-real',
            testMatch: /.*\.backend\.spec\.ts$/,
            testIgnore: SEM_PREPARACAO_DE_RECURSO,
            workers: 1,
            use: { ...devices['Desktop Chrome'] },
          },
        ]
      : []),
    ...(process.env['E2E_BACKEND_REAL'] === '1' ? CONVITE_DE_ASSINANTE_PROJECTS : []),
    ...AAA_PROJECTS,
    ...LARGURAS_DA_JANELA_DE_ACEITE.map(({ largura, altura, celular }) => ({
      name: `aceite-do-termo-${largura}`,
      testMatch: /.*\.termo\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: largura, height: altura },
        isMobile: celular,
        hasTouch: celular,
      },
    })),
    {
      name: 'demonstracao-do-texto-formatado',
      testMatch: DEMONSTRACAO_DO_TEXTO_FORMATADO,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
