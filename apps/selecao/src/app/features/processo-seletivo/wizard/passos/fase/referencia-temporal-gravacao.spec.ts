import type { TestRequest } from '@angular/common/http/testing';
import { ReferenciaTipoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { faseDoServidor } from '../../shared/cronograma-do-servidor.testing';
import { hidratarDraft } from '../../shared/hidratacao';
import { dtoComCronograma } from '../../shared/hidratacao.testing';
import { usarCronograma, type ContextoDoCronograma } from '../cronograma/cronograma-passo.testing';
import {
  ID_AVALIACAO,
  PROCESSO_ID,
  PROBLEM_JSON,
  ROTA_FASES,
} from '../cronograma/cronograma.testing';

const CODIGO = 'uniplus.selecao.referencia_temporal.fase_fora_do_cronograma';
const MENSAGEM = 'A fase citada não está no cronograma deste processo.';

const REFERENCIA = {
  tipo: ReferenciaTipoCodigo.DATA_ESPECIFICA,
  data: '2027-03-15',
  tipoFaseId: null,
};

describe('gravação da referência temporal da fase', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function referenciaLida() {
    const lida = {
      ...faseDoServidor(),
      referenciaTemporalDosDados: {
        ...REFERENCIA,
        tipo: { codigo: REFERENCIA.tipo, rotulo: 'Data específica' },
      },
    };
    const fase = dtoComCronograma({ cronogramaFases: [lida] });
    return hidratarDraft(tela.store.draft(), fase).cronograma.fases[0].referenciaTemporalDosDados;
  }

  function carregar(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comUmaEtapa();
    const fases = tela.store.draft().cronograma.fases;
    const referencia = referenciaLida();
    tela.store.patchObjectSection('cronograma', {
      fases: [{ ...fases[0], referenciaTemporalDosDados: referencia }],
    });
    tela.store.processoSeletivoId.set(PROCESSO_ID);
    tela.expansao.abrirFases([0]);
    tela.detectar();
  }

  async function concluirGravacao(pedido: TestRequest): Promise<void> {
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await tela.proximoPasso();
    await tela.gravouEtapas();
    await tela.gravouExigencias();
  }

  it('preserva a referência lida ao alterar o fim da fase', async () => {
    carregar();
    tela.cronograma.fases.at(0).controls.fim.setValue('2026-03-11T18:00:00-03:00');
    tela.detectar();
    const gravacao = tela.componente.persistir();
    const pedido = tela.controller.expectOne(ROTA_FASES);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body[0].referenciaTemporalDosDados).toEqual(REFERENCIA);
    await concluirGravacao(pedido);
    expect((await gravacao).valid).toBe(true);
  });

  it('omite a referência ao escolher a data do processo', async () => {
    carregar();
    const tipo = tela.nativo.querySelector<HTMLSelectElement>('#fase-AVALIACAO-referencia-tipo');
    expect(tipo?.selectedOptions[0].textContent?.trim()).toBe('Uma data específica');
    if (!tipo) throw new Error('Campo de referência não encontrado.');
    tipo.value = '';
    tipo.dispatchEvent(new Event('change'));
    tela.detectar();
    const gravacao = tela.componente.persistir();
    const pedido = tela.controller.expectOne(ROTA_FASES);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body[0]).not.toHaveProperty('referenciaTemporalDosDados');
    await concluirGravacao(pedido);
    expect((await gravacao).valid).toBe(true);
  });

  function responderRecusa(): void {
    tela.controller.expectOne(ROTA_FASES).flush(
      {
        type: 'https://erros.exemplo.test/erros/uniplus.validacao',
        title: 'Validação',
        status: 422,
        code: 'uniplus.validacao',
        traceId: '00000000000000000000000000000009',
        errors: [{ field: 'fases[0].referenciaTemporalDosDados', code: CODIGO, message: MENSAGEM }],
      },
      { status: 422, statusText: 'Unprocessable Entity', headers: PROBLEM_JSON },
    );
  }

  function referenciasDoRascunho() {
    return tela.store.draft().cronograma.fases.map((fase) => fase.referenciaTemporalDosDados);
  }

  it('apresenta a recusa da API sem perder as referências do formulário', async () => {
    carregar();
    const referencias = referenciasDoRascunho();
    const gravacao = tela.componente.persistir();
    responderRecusa();
    expect((await gravacao).valid).toBe(false);
    tela.detectar();
    const alerta = tela.nativo.querySelector('#fase-AVALIACAO-referencia-recusa[role="alert"]');
    expect(alerta?.textContent).toContain(MENSAGEM);
    expect(referenciasDoRascunho()).toEqual(referencias);
    expect(
      tela.nativo.querySelector<HTMLInputElement>('#fase-AVALIACAO-referencia-data')?.value,
    ).toBe(REFERENCIA.data);
  });
});
