import { test } from '../config/requisicoes-seguras';
import { executarEConferirCenario } from '../cliente/assercoes-cenario';
import { carregarArquivoCenarios, filtrarCenariosPorCategoria } from '../dados/carregar-cenarios';
import type { CenarioRegressao } from '../config/tipos';

export function declararCenarios(
  titulo: string,
  categorias: readonly CenarioRegressao['categoria'][],
): void {
  const cenarios = filtrarCenariosPorCategoria(carregarArquivoCenarios().cenarios, categorias);
  test.describe(`${titulo}`, () => {
    for (const cenario of cenarios) {
      test(`${cenario.id} — ${cenario.titulo} (${cenario.cpfMascarado})`, async ({
        request,
      }, testInfo) => {
        await executarEConferirCenario(request, cenario, testInfo);
      });
    }
  });
}
