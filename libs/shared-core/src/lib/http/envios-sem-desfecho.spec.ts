import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AmbienteHttp,
  baseProblem,
  prepararAmbienteHttp,
  problemJson,
} from './api-result.interceptor.testing';
import { EnviosSemDesfecho } from './envios-sem-desfecho';
import { withIdempotencyKey } from './idempotency';

const URL = '/api/selecao/editais';
const CHAVE = '01910f12-4e6f-7a1b-9c8d-2e9b1d3a0f74';

describe('EnviosSemDesfecho', () => {
  let ambiente: AmbienteHttp;
  let envios: EnviosSemDesfecho;

  beforeEach(() => {
    ambiente = prepararAmbienteHttp();
    envios = TestBed.inject(EnviosSemDesfecho);
  });

  afterEach(() => {
    ambiente.controller.verify();
  });

  function pedir(): void {
    ambiente.http.post(URL, {}, { context: withIdempotencyKey(CHAVE) }).subscribe();
  }

  it('inclui a chave ao enviar e a retira quando a resposta dá certo', () => {
    pedir();
    expect(envios.semDesfecho(CHAVE)).toBe(true);

    ambiente.controller.expectOne(URL).flush({ id: 'edt-1' }, { status: 200, statusText: 'OK' });

    expect(envios.semDesfecho(CHAVE)).toBe(false);
  });

  it('retira a chave quando a resposta é uma recusa definitiva', () => {
    pedir();
    const recusa = problemJson(422, 'Unprocessable Entity', { ...baseProblem, status: 422 });

    ambiente.controller.expectOne(URL).flush(recusa.corpo, recusa.init);

    expect(envios.semDesfecho(CHAVE)).toBe(false);
  });

  it('mantém a chave quando o envio fica sem resposta e a retira no sucesso da repetição', () => {
    pedir();
    ambiente.controller
      .expectOne(URL)
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown' });

    expect(envios.semDesfecho(CHAVE)).toBe(true);
    pedir();
    ambiente.controller.expectOne(URL).flush({ id: 'edt-1' }, { status: 200, statusText: 'OK' });
    expect(envios.semDesfecho(CHAVE)).toBe(false);
  });

  it.each([
    ['falha do servidor', 503, 'uniplus.indisponivel'],
    ['pedido em processamento', 409, 'uniplus.idempotency.processing_conflict'],
  ])('mantém a chave depois de %s', (_descricao, status, code) => {
    pedir();
    const recusa = problemJson(status, 'Erro', { ...baseProblem, status, code });

    ambiente.controller.expectOne(URL).flush(recusa.corpo, recusa.init);

    expect(envios.semDesfecho(CHAVE)).toBe(true);
  });
});
