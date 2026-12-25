import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';
import * as path from 'node:path';
import { STORAGE_STATE_PATH_ADMIN } from './src/fixtures/auth.fixture';

const baseURL = process.env['BASE_URL'] || 'http://localhost:4201';

// webkit requer libs Ubuntu (libicudata.so.74, libxml2.so.2 etc.) — só executa em CI.
// Localmente em distros não-Debian, defina CI=true para incluir webkit.
const isCI = !!process.env['CI'];

// GITHUB_ACTIONS (setado só pelo runner do GitHub) distingue do runner Docker
// local (tools/e2e-docker/run.sh), que também exporta CI=true mas pré-inicia
// os apps antes do Playwright subir — lá reusar o servidor é obrigatório, ou
// o Playwright tenta subir de novo na porta já ocupada e aborta.
const isGithubActions = !!process.env['GITHUB_ACTIONS'];
const storageStateAdmin = path.resolve(__dirname, STORAGE_STATE_PATH_ADMIN);

const EXCLUDED_FROM_DEFAULT_PROJECTS = /(.*\.(aaa|backend|flow)\.spec\.ts|auth\.setup\.ts)$/;

/**
 * Specs `*.backend.spec.ts` exercitam a API e o Keycloak de verdade; o project só existe com
 * `E2E_BACKEND_REAL=1`, com a pilha da `uniplus-api` no ar.
 */
const RODAR_CONTRA_BACKEND_REAL = process.env['E2E_BACKEND_REAL'] === '1';

const AAA_VIEWPORTS = [
  { name: '320', viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true },
  { name: '768', viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
  { name: 'desktop', viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false },
] as const;

const AAA_THEMES = ['light', 'dark', 'contrast'] as const;
const AAA_FONT_MODES = ['default', 'legible'] as const;

type Viewport = (typeof AAA_VIEWPORTS)[number];

function projetoAaa(viewport: Viewport, theme: string, fontMode: string) {
  return {
    name: `aaa-${viewport.name}-${theme}-${fontMode}`,
    testMatch: /.*\.aaa\.spec\.ts/,
    dependencies: ['auth-setup'],
    metadata: { theme, viewport: viewport.name, fontMode },
    use: {
      ...devices['Desktop Chrome'],
      viewport: viewport.viewport,
      isMobile: viewport.isMobile,
      hasTouch: viewport.hasTouch,
      storageState: storageStateAdmin,
    },
  };
}

const AAA_PROJECTS = AAA_VIEWPORTS.flatMap((viewport) =>
  AAA_THEMES.flatMap((theme) =>
    AAA_FONT_MODES.map((fontMode) => projetoAaa(viewport, theme, fontMode)),
  ),
);

const preset = nxE2EPreset(__filename, {
  testDir: './src',
  openHtmlReport: process.env['E2E_REGISTRO_DETALHADO'] === '1' ? 'on-failure' : 'never',
});

export default defineConfig({
  ...preset,
  workers: RODAR_CONTRA_BACKEND_REAL ? 1 : preset.workers,
  reporter: [
    ...(Array.isArray(preset.reporter) ? preset.reporter : [[preset.reporter ?? 'list'] as const]),
    [path.join(workspaceRoot, 'libs/shared-e2e/src/lib/mascarar-resultados.ts')],
  ],
  use: {
    baseURL,
    trace: process.env['E2E_REGISTRO_DETALHADO'] === '1' ? 'on' : 'off',
  },
  webServer: {
    command: 'npx nx run ingresso:serve',
    url: 'http://localhost:4201',
    reuseExistingServer: !isGithubActions,
    cwd: workspaceRoot,
  },
  projects: [
    {
      name: 'auth-setup',
      testMatch: /auth\.setup\.ts$/,
    },

    {
      name: 'chromium',
      testIgnore: EXCLUDED_FROM_DEFAULT_PROJECTS,
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      testIgnore: EXCLUDED_FROM_DEFAULT_PROJECTS,
      use: { ...devices['Desktop Firefox'] },
    },

    ...(isCI
      ? [
          {
            name: 'webkit',
            testIgnore: EXCLUDED_FROM_DEFAULT_PROJECTS,
            use: { ...devices['Desktop Safari'] },
          },
        ]
      : []),

    {
      name: 'fluxo-chromium',
      testMatch: /.*\.flow\.spec\.ts/,
      dependencies: ['auth-setup'],
      use: { ...devices['Desktop Chrome'], storageState: storageStateAdmin },
    },

    ...(RODAR_CONTRA_BACKEND_REAL
      ? [
          {
            name: 'ingresso-backend-real',
            testMatch: /.*\.backend\.spec\.ts/,
            use: { ...devices['Desktop Chrome'] },
          },
        ]
      : []),

    ...AAA_PROJECTS,
  ],
});
