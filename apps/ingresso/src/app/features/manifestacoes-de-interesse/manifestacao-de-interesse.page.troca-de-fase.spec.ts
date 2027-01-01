import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { avancar, botaoComTexto, falhar, situacaoDaNovaTentativa } from '../nova-tentativa.testing';
import {
  FASE_ID,
  PROCESSO_ID,
  ROTA_DO_PROCESSO,
  faseDoCronograma,
  montar,
  type Tela,
} from './escolha-da-fase.testing';
import {
  PRAZO,
  ROTA_DA_PREVISAO,
  comPermissoes,
  processoComPrevisao,
  versaoPublicada,
} from './manifestacao-de-interesse.testing';
import { ManifestacaoDeInteressePage } from './manifestacao-de-interesse.page';

const OUTRA_FASE_ID = '01960000-0000-7000-0000-0000000005f2';
const ROTA_DA_OUTRA_PREVISAO = ROTA_DA_PREVISAO.replace(FASE_ID, OUTRA_FASE_ID);
const ROTA_DO_PRAZO_DA_OUTRA = `${ROTA_DO_PROCESSO}/fases/${OUTRA_FASE_ID}/chamadas/1/prazo-da-manifestacao`;

describe('ManifestacaoDeInteressePage na troca de fase', () => {
  let tela: Tela<ManifestacaoDeInteressePage>;

  beforeEach(() => ligarRelogioControlado());
  afterEach(() => {
    vi.useRealTimers();
    tela.api.verify();
  });

  it('a primeira falha da fase nova não é anunciada como nova tentativa repetida', async () => {
    comPermissoes([]);
    tela = await montar(ManifestacaoDeInteressePage, {
      processoId: PROCESSO_ID,
      faseChave: 'MATRICULA',
    });
    await tela.responder(
      `${ROTA_DO_PROCESSO}/snapshot-vigente`,
      versaoPublicada([
        faseDoCronograma('MATRICULA', true),
        faseDoCronograma('OUTRA', true, OUTRA_FASE_ID),
      ]),
    );
    await tela.responder(ROTA_DA_PREVISAO, {}, 500);
    await avancar();
    tela.fixture.detectChanges();

    botaoComTexto(tela, 'Tentar novamente').click();
    await avancar();
    tela.fixture.detectChanges();
    const daAntiga = tela.api.expectOne((pedido) => pedido.url === ROTA_DA_PREVISAO);

    tela.fixture.componentRef.setInput('faseChave', 'OUTRA');
    await tela.propagar();
    if (!daAntiga.cancelled) falhar(daAntiga);
    await tela.responder(ROTA_DA_OUTRA_PREVISAO, {}, 500);
    await avancar();
    tela.fixture.detectChanges();

    expect(tela.texto()).not.toContain('também falhou');
    expect(situacaoDaNovaTentativa(tela)).toBe('');

    botaoComTexto(tela, 'Tentar novamente').click();
    await avancar();
    tela.fixture.detectChanges();
    await tela.responder(ROTA_DA_OUTRA_PREVISAO, processoComPrevisao('CONFIRMA_A_CADA_CHAMADA'));
    await tela.responder(ROTA_DO_PRAZO_DA_OUTRA, PRAZO);
    await avancar();
    tela.fixture.detectChanges();
    expect(tela.texto()).toContain('10/02/2027');
  });
});
