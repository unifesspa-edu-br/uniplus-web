import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { avancar, botaoComTexto, falhar, situacaoDaNovaTentativa } from '../nova-tentativa.testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHAMADA,
  CHAMADA_ID,
  PROCESSO_ID,
  ROTA_DAS_CHAMADAS,
  ROTA_DA_CHAMADA,
  ROTA_DA_VERSAO_PUBLICADA,
  conceder,
  montar,
  versaoPublicada,
  type Tela,
} from './chamadas.testing';
import { ChamadaDetalhePage } from './chamada-detalhe.page';

const OUTRA_CHAMADA_ID = '01960000-0000-7000-0000-0000000005c2';
const ROTA_DA_OUTRA_CHAMADA = `${ROTA_DAS_CHAMADAS}/${OUTRA_CHAMADA_ID}`;

describe('ChamadaDetalhePage na troca de chamada', () => {
  let tela: Tela<ChamadaDetalhePage>;

  beforeEach(() => ligarRelogioControlado());
  afterEach(() => {
    vi.useRealTimers();
    tela.api.verify();
  });

  it('a primeira falha da chamada nova não é anunciada como nova tentativa repetida', async () => {
    conceder();
    tela = await montar(ChamadaDetalhePage, {
      processoId: PROCESSO_ID,
      faseChave: 'MATRICULA',
      chamadaId: CHAMADA_ID,
    });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DA_CHAMADA, {}, 500);
    await avancar();

    botaoComTexto(tela, 'Tentar novamente').click();
    await avancar();
    const daAntiga = tela.api.expectOne((pedido) => pedido.url === ROTA_DA_CHAMADA);

    tela.fixture.componentRef.setInput('chamadaId', OUTRA_CHAMADA_ID);
    await avancar();
    if (!daAntiga.cancelled) falhar(daAntiga);
    await avancar();
    await tela.responder(ROTA_DA_OUTRA_CHAMADA, {}, 500);
    await avancar();

    expect(tela.texto()).not.toContain('também falhou');
    expect(situacaoDaNovaTentativa(tela)).toBe('');

    botaoComTexto(tela, 'Tentar novamente').click();
    await avancar();
    await tela.responder(ROTA_DA_OUTRA_CHAMADA, {
      ...CHAMADA,
      id: OUTRA_CHAMADA_ID,
      adiamentos: [],
    });
    await avancar();
    expect(tela.texto()).toContain('40');
  });
});
