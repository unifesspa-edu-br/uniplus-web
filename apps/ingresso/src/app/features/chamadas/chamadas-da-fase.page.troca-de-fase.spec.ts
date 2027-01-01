import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { avancar, botaoComTexto, falhar, situacaoDaNovaTentativa } from '../nova-tentativa.testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BASE,
  CHAMADA,
  PROCESSO_ID,
  ROTA_DAS_CHAMADAS,
  ROTA_DA_VERSAO_PUBLICADA,
  conceder,
  faseDoCronograma,
  montar,
  versaoPublicada,
  type Tela,
} from './chamadas.testing';
import { ChamadasDaFasePage } from './chamadas-da-fase.page';

const OUTRA_FASE_ID = '01960000-0000-7000-0000-0000000005f2';
const ROTA_DA_OUTRA_FASE = `${BASE}/api/ingresso/processos-seletivos/${PROCESSO_ID}/fases/${OUTRA_FASE_ID}/chamadas`;

describe('ChamadasDaFasePage na troca de fase', () => {
  let tela: Tela<ChamadasDaFasePage>;

  beforeEach(() => ligarRelogioControlado());
  afterEach(() => {
    vi.useRealTimers();
    tela.api.verify();
  });

  it('a primeira falha da fase nova não é anunciada como nova tentativa repetida', async () => {
    conceder();
    tela = await montar(ChamadasDaFasePage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(
      ROTA_DA_VERSAO_PUBLICADA,
      versaoPublicada([
        faseDoCronograma('MATRICULA', true),
        faseDoCronograma('OUTRA', true, OUTRA_FASE_ID),
      ]),
    );
    await tela.responder(ROTA_DAS_CHAMADAS, {}, 500);
    await avancar();

    botaoComTexto(tela, 'Tentar novamente').click();
    await avancar();
    const daAntiga = tela.api.expectOne((pedido) => pedido.url === ROTA_DAS_CHAMADAS);

    tela.fixture.componentRef.setInput('faseChave', 'OUTRA');
    await avancar();
    if (!daAntiga.cancelled) falhar(daAntiga);
    await avancar();
    await tela.responder(ROTA_DA_OUTRA_FASE, {}, 500);
    await avancar();

    expect(tela.texto()).not.toContain('também falhou');
    expect(situacaoDaNovaTentativa(tela)).toBe('');

    botaoComTexto(tela, 'Tentar novamente').click();
    await avancar();
    await tela.responder(ROTA_DA_OUTRA_FASE, [CHAMADA]);
    await avancar();
    expect(tela.texto()).toContain('1ª chamada');
  });
});
