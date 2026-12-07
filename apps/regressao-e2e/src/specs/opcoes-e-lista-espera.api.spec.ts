import { executarComMotivoSeguro } from '../relatorio/erro-mensagem-segura';
import { test } from '../config/requisicoes-seguras';
import { carregarConfiguracaoAmbiente } from '../config/ambiente';
import { verificarResultadoDoCenario } from '../cliente/assercoes-cenario';
import { executarCenarioViaApi } from '../cliente/execucao-cenario';
import { carregarArquivoCenarios, filtrarCenariosPorCategoria } from '../dados/carregar-cenarios';

const arquivo = carregarArquivoCenarios();
const cenarios = filtrarCenariosPorCategoria(arquivo.cenarios, ['OPCOES_LISTA_ESPERA']);

test.describe('Regressão via API — Opções de curso e indicação da lista de espera', () => {
  for (const cenario of cenarios) {
    test(`${cenario.id} — ${cenario.titulo} (${cenario.cpfMascarado})`, async ({
      request,
    }, testInfo) => {
      await executarComMotivoSeguro(testInfo, async () => {
        const config = carregarConfiguracaoAmbiente();
        const executado = await executarCenarioViaApi(request, config, cenario, testInfo);
        verificarResultadoDoCenario(cenario, executado);
      });
    });
  }
});
