import { test } from '../config/requisicoes-seguras';
import { executarEConferirCenario } from '../cliente/assercoes-cenario';
import { carregarArquivoCenarios, filtrarCenariosPorCategoria } from '../dados/carregar-cenarios';

const arquivo = carregarArquivoCenarios();
const cenarios = filtrarCenariosPorCategoria(arquivo.cenarios, ['OPCOES_LISTA_ESPERA']);

test.describe('Regressão via API — Opções de curso e indicação da lista de espera', () => {
  for (const cenario of cenarios) {
    test(`${cenario.id} — ${cenario.titulo} (${cenario.cpfMascarado})`, async ({
      request,
    }, testInfo) => {
      await executarEConferirCenario(request, cenario, testInfo);
    });
  }
});
