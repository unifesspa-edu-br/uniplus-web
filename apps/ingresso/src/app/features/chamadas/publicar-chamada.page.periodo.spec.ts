import { afterEach, describe, expect, it } from 'vitest';

import { preencherOAto, simularOArmazenamento } from './ato-da-chamada.testing';
import {
  CHAMADA,
  PROCESSO_ID,
  ROTA_DAS_CHAMADAS,
  ROTA_DA_VERSAO_PUBLICADA,
  conceder,
  montar,
  versaoPublicada,
  type Tela,
} from './chamadas.testing';
import { PublicarChamadaPage } from './publicar-chamada.page';

describe('período da publicação', () => {
  let tela: Tela<PublicarChamadaPage>;

  afterEach(() => tela.api.verify());

  it('sem o período, não abre a confirmação nem envia a publicação', async () => {
    conceder(
      'ingresso:chamadas:publicar',
      'ingresso:chamadas:consultar',
      'selecao:documentos-da-fase:publicar',
      'ingresso:convocacoes:consultar',
      'ingresso:dados-identificadores:consultar',
      'ingresso:dados-sensiveis:consultar',
    );
    simularOArmazenamento();
    tela = await montar(PublicarChamadaPage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    await tela.responder(`${ROTA_DAS_CHAMADAS}/proposta`, {
      numero: 2,
      atoDaClassificacaoId: 'ato',
      versaoConfiguracaoId: 'versao',
      resumoDaProposta: 'resumo-1',
      totalDeConvocados: 30,
      cursos: [],
    });
    await preencherOAto(tela);
    tela.host.querySelector('ing-periodo-do-envio form')?.dispatchEvent(new Event('submit'));
    await tela.propagar();

    expect(tela.texto()).toContain('Informe a data e a hora.');
    expect(tela.texto()).not.toContain('com 30 convocados');
    tela.api.expectNone((pedido) => pedido.url === ROTA_DAS_CHAMADAS && pedido.method === 'POST');
  });
});
