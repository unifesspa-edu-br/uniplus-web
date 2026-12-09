import { test } from '../config/requisicoes-seguras';
import { executarEConferirCenario } from '../cliente/assercoes-cenario';
import { carregarArquivoCenarios, filtrarCenariosPorCategoria } from '../dados/carregar-cenarios';

const arquivo = carregarArquivoCenarios();
const cenarios = filtrarCenariosPorCategoria(arquivo.cenarios, ['MODALIDADES', 'FADA']);

test.describe('Regressão via API — Modalidades e FADA (Editais 50 e 51/2026)', () => {
  for (const cenario of cenarios) {
    test(`${cenario.id} — ${cenario.titulo} (${cenario.cpfMascarado})`, async ({
      request,
    }, testInfo) => {
      await executarEConferirCenario(request, cenario, testInfo);
    });
  }
});
