import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';
import * as path from 'node:path';
import { STORAGE_STATE_PATH_ADMIN } from './src/fixtures/auth.fixture';

// For CI, you may want to set BASE_URL to the deployed application.
const baseURL = process.env['BASE_URL'] || 'http://localhost:4203';

// webkit requer libs Ubuntu (libicudata.so.74, libxml2.so.2 etc.) — só executa em CI.
// Localmente em distros não-Debian, defina CI=true para incluir webkit.
const isCI = !!process.env['CI'];

// GITHUB_ACTIONS (setado só pelo runner do GitHub) distingue do runner Docker
// local (tools/e2e-docker/run.sh), que também exporta CI=true mas pré-inicia
// os apps antes do Playwright subir — lá reusar o servidor é obrigatório, ou
// o Playwright tenta subir de novo na porta já ocupada e aborta.
const isGithubActions = !!process.env['GITHUB_ACTIONS'];

const storageStateAdmin = path.resolve(__dirname, STORAGE_STATE_PATH_ADMIN);
const EXCLUDED_FROM_UI_LOGIN_PROJECTS =
  /(.*\.visual\.spec\.ts|.*\.flow\.spec\.ts|.*\.backend\.spec\.ts|auth\.setup\.ts)$/;

/**
 * Specs `*.backend.spec.ts` exercitam a API, o Keycloak e o Kafka de verdade e entram como cada
 * persona do portal pelo login real, sem `storageState`. O CI só provisiona o Keycloak, então o
 * project fica atrás de `E2E_BACKEND_REAL=1`. Ver `docs/guia-testar-frontend-com-backend-local.md`.
 */
const RODAR_CONTRA_BACKEND_REAL = process.env['E2E_BACKEND_REAL'] === '1';

const VISUAL_VIEWPORTS = [
  { name: 'mobile', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
  { name: 'desktop', viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false },
] as const;

const VISUAL_THEMES = ['light', 'dark', 'contrast'] as const;

const VISUAL_PROJECTS = VISUAL_VIEWPORTS.flatMap((viewport) =>
  VISUAL_THEMES.map((theme) => ({
    name: `visual-${viewport.name}-${theme}`,
    testMatch: /.*\.visual\.spec\.ts/,
    dependencies: ['auth-setup'],
    metadata: { theme, viewport: viewport.name },
    use: {
      ...devices['Desktop Chrome'],
      viewport: viewport.viewport,
      isMobile: viewport.isMobile,
      hasTouch: viewport.hasTouch,
      storageState: storageStateAdmin,
    },
  })),
);

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// require('dotenv').config();

/**
 * See https://playwright.dev/docs/test-configuration.
 */
const preset = nxE2EPreset(__filename, {
  testDir: './src',
  openHtmlReport: process.env['E2E_REGISTRO_DETALHADO'] === '1' ? 'on-failure' : 'never',
});

export default defineConfig({
  ...preset,
  reporter: [
    ...(Array.isArray(preset.reporter) ? preset.reporter : [[preset.reporter ?? 'list'] as const]),
    [path.join(workspaceRoot, 'libs/shared-e2e/src/lib/mascarar-resultados.ts')],
  ],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  // As specs contra o backend real compartilham o cenário e o catálogo da API: uma por vez.
  ...(RODAR_CONTRA_BACKEND_REAL ? { workers: 1 } : {}),
  use: {
    baseURL,
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: process.env['E2E_REGISTRO_DETALHADO'] === '1' ? 'on' : 'off',
  },
  /* Run your local dev server before starting the tests */
  webServer: {
    command: 'npx nx run configuracao:serve',
    url: baseURL,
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
      testIgnore: EXCLUDED_FROM_UI_LOGIN_PROJECTS,
      use: { ...devices['Desktop Chrome'] },
    },

    // Fluxos funcionais autenticados (API mockada por page.route, auth real via
    // auth-setup + storageState). Cobre os fluxos de endereço da story #412.
    {
      name: 'fluxo-chromium',
      testMatch: /.*\.flow\.spec\.ts$/,
      dependencies: ['auth-setup'],
      use: { ...devices['Desktop Chrome'], storageState: storageStateAdmin },
    },

    {
      name: 'firefox',
      testIgnore: EXCLUDED_FROM_UI_LOGIN_PROJECTS,
      use: { ...devices['Desktop Firefox'] },
    },

    ...(isCI
      ? [
          {
            name: 'webkit',
            testIgnore: EXCLUDED_FROM_UI_LOGIN_PROJECTS,
            use: { ...devices['Desktop Safari'] },
          },
        ]
      : []),

    ...(RODAR_CONTRA_BACKEND_REAL
      ? [
          {
            name: 'configuracao-backend-real',
            fullyParallel: false,
            testMatch: /.*\.backend\.spec\.ts$/,
            use: { ...devices['Desktop Chrome'] },
          },
        ]
      : []),

    ...VISUAL_PROJECTS,

    // Uncomment for mobile browsers support
    /* {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    }, */

    // Uncomment for branded browsers
    /* {
      name: 'Microsoft Edge',
      use: { ...devices['Desktop Edge'], channel: 'msedge' },
    },
    {
      name: 'Google Chrome',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    } */
  ],
});
