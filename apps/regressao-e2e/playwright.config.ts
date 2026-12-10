import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';
import * as path from 'node:path';
import { DIRETORIO_SAIDA } from './src/config/caminhos';
import {
  argumentoResolucaoHosts,
  lerAmbiente,
  capturarMidiaEmSucesso,
} from './src/config/ambiente';

const diretorioSaida = path.join(workspaceRoot, DIRETORIO_SAIDA);
const caminhoReporterRegressao = path.join(
  workspaceRoot,
  'apps/regressao-e2e/src/relatorio/reporter-regressao.ts',
);
const ambiente = lerAmbiente();
const capturarMidia = capturarMidiaEmSucesso();

export default defineConfig({
  ...nxE2EPreset(__filename, { testDir: './src/specs' }),
  outputDir: diretorioSaida,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['line'], [caminhoReporterRegressao]],
  use: {
    trace: 'off',
    serviceWorkers: 'block',
    screenshot: capturarMidia ? 'on' : 'off',
    video: capturarMidia ? 'on' : 'off',
  },
  projects: [
    {
      name: 'guardas-locais',
      testMatch: /guardas.*\.spec\.ts$/,
    },
    { name: 'preparo', testMatch: /preparo\.setup\.ts$/ },
    {
      name: 'api-regressao',
      dependencies: ['preparo'],
      testMatch: /.*\.api\.spec\.ts$/,
    },
    {
      name: 'tela-regressao',
      dependencies: ['preparo'],
      testMatch: /.*\.ui\.spec\.ts$/,
      testIgnore: ambiente === 'hml' ? [] : /modelo-publicacao\.ui\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          args: [argumentoResolucaoHosts(ambiente)],
        },
      },
    },
  ],
});
