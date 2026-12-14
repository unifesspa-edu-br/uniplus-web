import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';
import * as path from 'node:path';
import { STORAGE_STATE_PATH_ADMIN } from './src/fixtures/auth.fixture';

const baseURL = process.env['BASE_URL'] || 'http://localhost:4200';

// webkit requer libs Ubuntu (libicudata.so.74, libxml2.so.2 etc.) — só executa em CI.
// Localmente em distros não-Debian, defina CI=true para incluir webkit.
const isCI = !!process.env['CI'];

// GITHUB_ACTIONS (setado só pelo runner do GitHub) distingue do runner Docker
// local (tools/e2e-docker/run.sh), que também exporta CI=true mas pré-inicia
// os apps antes do Playwright subir — lá reusar o servidor é obrigatório, ou
// o Playwright tenta subir de novo na porta já ocupada e aborta.
const isGithubActions = !!process.env['GITHUB_ACTIONS'];

const storageStateAdmin = path.resolve(__dirname, STORAGE_STATE_PATH_ADMIN);

/**
 * Sufixos excluídos dos projects de UI login (chromium/firefox/webkit) para
 * evitar que specs especiais sejam executadas sem o setup correspondente:
 * - `*.authenticated.spec.ts` rodam apenas no project `selecao-authenticated`
 *   (com `storageState`); rodar sem o storage causa redirect ao provedor OIDC.
 * - `*.ds-matrix.spec.ts` roda apenas nos projects da matriz DS
 *   320/768/desktop x light/dark/contrast.
 * - `*.aaa.spec.ts` roda apenas nos projects AAA aplicável
 *   320/768/desktop x light/dark/contrast x default/legible.
 * - `auth.setup.ts` é o test do setup project — não é um spec funcional.
 *
 * Adicionar novos sufixos especiais à alternation; demais projects herdam
 * automaticamente. Reduz drift quando 3º+ sufixo surgir (ex.: `.smoke`).
 */
const EXCLUDED_FROM_UI_LOGIN_PROJECTS =
  /(.*\.(authenticated|ds-matrix|aaa|backend|helper)\.spec\.ts|auth\.setup\.ts)$/;

/**
 * Specs `*.backend.spec.ts` exercitam a API, o Keycloak e o storage de verdade
 * — criam registros e sobem arquivos. O GitHub CI não executa E2E, então o
 * project fica atrás de `E2E_BACKEND_REAL=1` e roda sob demanda, com a stack do
 * `uniplus-api` no ar. Ver `docs/guia-testar-frontend-com-backend-local.md`.
 */
const RODAR_CONTRA_BACKEND_REAL = process.env['E2E_BACKEND_REAL'] === '1';

const NAVEGADORES_EM_PARALELO_PADRAO = 4;

function navegadoresEmParalelo(): number {
  const informado = process.env['E2E_WORKERS'];
  if (informado === undefined) return NAVEGADORES_EM_PARALELO_PADRAO;
  const quantidade = Number(informado);
  if (!Number.isInteger(quantidade) || quantidade < 1) {
    throw new Error(
      `E2E_WORKERS deve ser um número inteiro maior que zero; recebido "${informado}".`,
    );
  }
  return quantidade;
}

const DS_MATRIX_VIEWPORTS = [
  { name: '320', viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true },
  { name: '375', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
  { name: '768', viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
  { name: 'desktop', viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false },
  { name: 'tv', viewport: { width: 1920, height: 1080 }, isMobile: false, hasTouch: false },
] as const;

/**
 * A verificação de contraste AAA fica nos três viewports de referência da ADR-0023. Incluir a TV
 * aqui multiplicaria os projects por 1,33 sem cobrir critério novo: acima do
 * desktop o que muda é o teto de largura, verificado pela matriz visual.
 *
 * O 375 fica de fora pelo mesmo motivo, e não por esquecimento: entre 320 e
 * 768 o que a página faz é distribuir a mesma coluna em mais espaço, e a verificação
 * de contraste e foco já é exercida nos extremos. Ele entra na matriz visual,
 * onde o transbordo é o que importa.
 */
const AAA_VIEWPORTS = DS_MATRIX_VIEWPORTS.filter(
  (viewport) => viewport.name !== 'tv' && viewport.name !== '375',
);

const DS_MATRIX_THEMES = ['light', 'dark', 'contrast'] as const;
const DS_MATRIX_FONT_MODES = ['default', 'legible'] as const;

function usoDoViewport(viewport: (typeof DS_MATRIX_VIEWPORTS)[number]) {
  return {
    ...devices['Desktop Chrome'],
    viewport: viewport.viewport,
    isMobile: viewport.isMobile,
    hasTouch: viewport.hasTouch,
    storageState: storageStateAdmin,
  };
}

const DS_MATRIX_PROJECTS = DS_MATRIX_VIEWPORTS.flatMap((viewport) =>
  DS_MATRIX_THEMES.map((theme) => ({
    name: `ds-${viewport.name}-${theme}`,
    testMatch: /.*\.ds-matrix\.spec\.ts/,
    dependencies: ['auth-setup'],
    metadata: { theme, viewport: viewport.name },
    use: usoDoViewport(viewport),
  })),
);

const AAA_PROJECTS = AAA_VIEWPORTS.flatMap((viewport) =>
  DS_MATRIX_THEMES.flatMap((theme) =>
    DS_MATRIX_FONT_MODES.map((fontMode) => ({
      name: `aaa-${viewport.name}-${theme}-${fontMode}`,
      testMatch: /.*\.aaa\.spec\.ts/,
      dependencies: ['auth-setup'],
      metadata: { theme, viewport: viewport.name, fontMode },
      use: usoDoViewport(viewport),
    })),
  ),
);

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
  /**
   * Quatro navegadores ao mesmo tempo: com o padrão do Playwright (metade dos núcleos, 10 na máquina
   * de testes) 1,3% dos testes da matriz de telas não viam o título da página em 5 s; com quatro, a
   * matriz leva 10,9 min e a taxa cai para 0,16%, e com dois leva 19,9 min com a mesma taxa.
   * As specs contra o backend real compartilham o cenário e o catálogo da API: uma por vez.
   */
  workers: RODAR_CONTRA_BACKEND_REAL ? 1 : navegadoresEmParalelo(),
  use: {
    baseURL,
    trace: process.env['E2E_REGISTRO_DETALHADO'] === '1' ? 'on' : 'off',
  },
  webServer: [
    {
      /**
       * A tela empacotada, e não a do servidor de desenvolvimento: este entrega cada módulo em
       * uma requisição própria e, com muitos navegadores ao mesmo tempo, deixa arquivos sem resposta
       * por mais de 5 s, e o título da página não aparece a tempo.
       */
      command: 'npx nx run selecao:serve:production',
      timeout: 300_000,
      url: baseURL,
      reuseExistingServer: !isGithubActions,
      cwd: workspaceRoot,
    },
    ...(RODAR_CONTRA_BACKEND_REAL
      ? [
          {
            /** A publicação do processo é conferida também no portal público, na porta 4202. */
            command: 'npx nx run portal:serve:production',
            timeout: 300_000,
            url: 'http://localhost:4202',
            reuseExistingServer: !isGithubActions,
            cwd: workspaceRoot,
          },
        ]
      : []),
  ],
  projects: [
    /**
     * Setup project (Playwright ≥1.31) que persiste `storageState` admin via
     * provedor OIDC. Roda APENAS quando algum project que declara
     * `dependencies: ['auth-setup']` é selecionado — `--project=chromium`
     * sozinho não dispara este setup, preservando o invariante de não exigir
     * `KEYCLOAK_ADMIN_PASSWORD` em runs não-autenticadas.
     */
    {
      name: 'auth-setup',
      testMatch: /auth\.setup\.ts$/,
    },

    {
      name: 'helper-cobertura',
      testMatch: /.*\.helper\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'chromium',
      testIgnore: EXCLUDED_FROM_UI_LOGIN_PROJECTS,
      use: { ...devices['Desktop Chrome'] },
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

    {
      name: 'selecao-authenticated',
      testMatch: /.*\.authenticated\.spec\.ts/,
      dependencies: ['auth-setup'],
      use: {
        ...devices['Desktop Chrome'],
        storageState: storageStateAdmin,
      },
    },

    ...(RODAR_CONTRA_BACKEND_REAL
      ? [
          {
            name: 'selecao-backend-real',
            fullyParallel: false,
            testMatch: /.*\.backend\.spec\.ts/,
            dependencies: ['auth-setup'],
            use: {
              ...devices['Desktop Chrome'],
              storageState: storageStateAdmin,
            },
          },
        ]
      : []),

    ...DS_MATRIX_PROJECTS,
    ...AAA_PROJECTS,
  ],
});
