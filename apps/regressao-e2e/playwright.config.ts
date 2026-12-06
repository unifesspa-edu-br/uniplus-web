import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';
import * as path from 'node:path';

const diretorioSaida = path.join(workspaceRoot, 'tmp/playwright/regressao-e2e');
const diretorioRelatorioHtml = path.join(workspaceRoot, 'tmp/playwright/regressao-e2e-html');
const caminhoReporterRegressao = path.join(
  workspaceRoot,
  'apps/regressao-e2e/src/relatorio/reporter-regressao.ts',
);

export default defineConfig({
  ...nxE2EPreset(__filename, { testDir: './src/specs' }),
  outputDir: diretorioSaida,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['line'],
    ['html', { outputFolder: diretorioRelatorioHtml, open: 'never' }],
    [caminhoReporterRegressao],
  ],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'guardas-locais',
      testMatch: /guardas-e-cenarios\.spec\.ts$/,
    },
    {
      name: 'api-regressao',
      testMatch: /.*\.api\.spec\.ts$/,
    },
    {
      name: 'tela-regressao',
      testMatch: /.*\.ui\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
      },
    },
  ],
});
