import { executarComMotivoSeguro } from '../relatorio/erro-mensagem-segura';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test as preparo } from '../config/requisicoes-seguras';
import { carregarConfiguracaoAmbiente } from '../config/ambiente';
import { CAMINHO_PROCESSOS, provisionarProcesso } from '../cliente/processo-isolado';

preparo('prepara os processos da execução', async ({ request }, testInfo) => {
  await executarComMotivoSeguro(testInfo, async () => {
    preparo.setTimeout(480000);
    const config = carregarConfiguracaoAmbiente();
    const psr = await provisionarProcesso(request, config, 'PSR_2027');
    const medicina = await provisionarProcesso(request, config, 'MEDICINA_2027');
    fs.mkdirSync(path.dirname(CAMINHO_PROCESSOS), { recursive: true });
    fs.writeFileSync(CAMINHO_PROCESSOS, JSON.stringify({ PSR_2027: psr, MEDICINA_2027: medicina }));
  });
});
