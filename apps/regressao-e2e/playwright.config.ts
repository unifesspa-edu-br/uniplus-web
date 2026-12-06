import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';
import * as path from 'node:path';

const diretorioSaida = path.join(workspaceRoot, 'tmp/playwright/regressao-e2e');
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
  reporter: [['line'], [caminhoReporterRegressao]],
  use: {
    trace: 'off',
    video: 'off',
    screenshot: 'off',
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
