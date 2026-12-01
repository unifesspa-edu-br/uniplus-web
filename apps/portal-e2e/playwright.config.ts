import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';
import * as path from 'node:path';

const baseURL = process.env['BASE_URL'] || 'http://localhost:4202';

// webkit requer libs Ubuntu (libicudata.so.74, libxml2.so.2 etc.) — só executa em CI.
// Localmente em distros não-Debian, defina CI=true para incluir webkit.
const isCI = !!process.env['CI'];

// GITHUB_ACTIONS (setado só pelo runner do GitHub) distingue do runner Docker
// local (tools/e2e-docker/run.sh), que também exporta CI=true mas pré-inicia
// os apps antes do Playwright subir — lá reusar o servidor é obrigatório, ou
// o Playwright tenta subir de novo na porta já ocupada e aborta.
const isGithubActions = !!process.env['GITHUB_ACTIONS'];

const EXCLUDED_FROM_DEFAULT_PROJECTS = /.*\.aaa\.spec\.ts$/;

const INSCRICOES_COM_PROCESSO_PUBLICADO =
  /inscricao-(ponta-a-ponta|com-troca-do-rg-pela-cin)\.spec\.ts$/;

// O roteiro de ponta a ponta precisa do processo que o roteiro da API publicou (E2E_PROCESSO_ID).
const SEM_PROCESSO_PUBLICADO = process.env['E2E_PROCESSO_ID']
  ? []
  : [INSCRICOES_COM_PROCESSO_PUBLICADO];

// A inscrição é única por candidato e processo: dois navegadores em paralelo disputariam a mesma.
// Só o chromium percorre o roteiro.
const SOMENTE_NO_CHROMIUM = [INSCRICOES_COM_PROCESSO_PUBLICADO];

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
  // que tem baseURL própria (portal servido sob subpath real, porta 4212)
  // e roda via config dedicada (`playwright.subpath.config.ts`). Sem o
  // escopo, este config varria `specs-subpath/` também e rodava contra a
  // porta 4202 (raiz), que não serve `/portal/` — os testes falhariam por
  // navegar pro host/porta errado, não pelo comportamento sob teste.
  ...nxE2EPreset(__filename, { testDir: './src/specs' }),
  outputDir: path.join(workspaceRoot, 'tmp/playwright/portal-e2e'),
  reporter: [
    ['html', { outputFolder: path.join(workspaceRoot, 'tmp/playwright/portal-e2e-report') }],
    ['line'],
  ],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npx nx run portal:serve',
    url: 'http://localhost:4202',
    reuseExistingServer: !isGithubActions,
    cwd: workspaceRoot,
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: [EXCLUDED_FROM_DEFAULT_PROJECTS, ...SEM_PROCESSO_PUBLICADO],
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      testIgnore: [EXCLUDED_FROM_DEFAULT_PROJECTS, ...SOMENTE_NO_CHROMIUM],
      use: { ...devices['Desktop Firefox'] },
    },

    ...(isCI
      ? [
          {
            name: 'webkit',
            testIgnore: [EXCLUDED_FROM_DEFAULT_PROJECTS, ...SOMENTE_NO_CHROMIUM],
            use: { ...devices['Desktop Safari'] },
          },
        ]
      : []),

    ...AAA_PROJECTS,
  ],
});
