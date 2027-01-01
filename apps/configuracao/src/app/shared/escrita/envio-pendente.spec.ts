import { HttpHeaders } from '@angular/common/http';
import { FormControl, FormGroup } from '@angular/forms';
import type { ApiResult } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { describe, expect, it } from 'vitest';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from './envio-pendente';

const OK: ApiResult<unknown> = { ok: true, data: null, status: 200, headers: new HttpHeaders() };

function falha(status: number, code: string): ApiResult<unknown> {
  const problem = { type: 'about:blank', title: 'Falha', status, code, traceId: 't' };
  return { ok: false, problem, status, headers: new HttpHeaders() };
}

const RECUSA = falha(422, 'uniplus.validacao');
const EM_PROCESSAMENTO = falha(409, 'uniplus.idempotency.processing_conflict');
const FALHA_DO_SERVIDOR = falha(503, 'uniplus.indisponivel');
const FALHA_DE_REDE = falha(0, 'uniplus.rede');

function enviar(envio: EnvioPendente<string>, valores: string, result: ApiResult<unknown>) {
  const chave = envio.contexto(valores).get(IDEMPOTENCY_KEY_TOKEN);
  envio.concluir(result);
  return chave;
}

describe('EnvioPendente', () => {
  it('esquece o envio concluído: reabrir não devolve dados e usa chave nova', () => {
    const envio = new EnvioPendente<string>();
    envio.abrir('a');
    const chave = enviar(envio, 'dados', OK);

    expect(envio.abrir('a')).toBeNull();
    expect(envio.aguardandoReenvio()).toBe(false);
    expect(envio.contexto('outros').get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(chave);
  });

  it('esquece o envio recusado abaixo de 500: o reenvio corrigido usa chave nova', () => {
    const envio = new EnvioPendente<string>();
    envio.abrir('a');
    const chave = enviar(envio, 'dados', RECUSA);

    expect(envio.aguardandoReenvio()).toBe(false);
    expect(envio.contexto('corrigidos').get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(chave);
  });

  it.each([
    ['pedido em processamento', EM_PROCESSAMENTO],
    ['falha do servidor', FALHA_DO_SERVIDOR],
    ['falha de rede', FALHA_DE_REDE],
  ])('guarda chave e dados depois de %s e os devolve ao reabrir o registro', (_, result) => {
    const envio = new EnvioPendente<string>();
    envio.abrir('a');
    const chave = enviar(envio, 'dados', result);

    expect(envio.aguardandoReenvio()).toBe(true);
    expect(envio.abrir('a')).toBe('dados');
    expect(envio.aguardandoReenvio()).toBe(true);
    expect(envio.contexto('dados').get(IDEMPOTENCY_KEY_TOKEN)).toBe(chave);
  });

  it('esquece o envio do pedido que não saiu: libera o formulário e usa chave nova', () => {
    const envio = new EnvioPendente<string>();
    const form = new FormControl('dados');
    envio.abrir('a');
    const chave = enviar(envio, 'dados', falha(424, 'uniplus.client.pedido_nao_enviado'));

    expect(envio.aguardandoReenvio()).toBe(false);
    expect(envio.abrir('a')).toBeNull();
    travarEnquantoAguardaReenvio(form, envio);
    expect(form.enabled).toBe(true);
    expect(envio.contexto('dados').get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(chave);
  });

  it('a repetição incerta envia de novo com a mesma chave guardada', () => {
    const envio = new EnvioPendente<string>();
    envio.abrir('a');
    const primeira = enviar(envio, 'dados', FALHA_DE_REDE);

    expect(envio.valoresDoReenvio()).toBe('dados');
    const repeticao = enviar(envio, 'dados', FALHA_DE_REDE);
    expect(repeticao).toBe(primeira);
    expect(envio.aguardandoReenvio()).toBe(true);
  });

  it('outro registro usa chave nova sem apagar a pendência do primeiro', () => {
    const envio = new EnvioPendente<string>();
    envio.abrir('a');
    const chave = enviar(envio, 'dados', EM_PROCESSAMENTO);

    expect(envio.abrir('b')).toBeNull();
    expect(envio.aguardandoReenvio()).toBe(false);
    expect(enviar(envio, 'outros', OK)).not.toBe(chave);
    expect(envio.abrir('a')).toBe('dados');
    expect(envio.contexto('dados').get(IDEMPOTENCY_KEY_TOKEN)).toBe(chave);
  });

  it('o reenvio concluído libera o registro', () => {
    const envio = new EnvioPendente<string>();
    envio.abrir('a');
    enviar(envio, 'dados', EM_PROCESSAMENTO);
    enviar(envio, 'dados', OK);

    expect(envio.aguardandoReenvio()).toBe(false);
    expect(envio.abrir('a')).toBeNull();
  });

  it('trava o formulário só enquanto o registro aberto aguarda reenvio', () => {
    const envio = new EnvioPendente<string>();
    const form = new FormControl('dados');
    envio.abrir('a');
    enviar(envio, 'dados', FALHA_DO_SERVIDOR);
    travarEnquantoAguardaReenvio(form, envio);
    expect(form.disabled).toBe(true);

    envio.abrir('b');
    travarEnquantoAguardaReenvio(form, envio);
    expect(form.disabled).toBe(false);
  });

  it('sem envio pendente, não libera o campo que a tela desabilitou por regra própria', () => {
    const envio = new EnvioPendente<string>();
    const form = new FormGroup({ livre: new FormControl('a'), fixo: new FormControl('b') });
    form.controls.fixo.disable();
    envio.abrir('a');
    travarEnquantoAguardaReenvio(form, envio);

    expect(form.controls.fixo.disabled).toBe(true);
    expect(form.controls.livre.enabled).toBe(true);
  });

  it('o texto da falha leva o aviso só quando o registro aberto aguarda reenvio', () => {
    const envio = new EnvioPendente<string>();
    envio.abrir('a');
    expect(comAvisoDoEnvioPendente('Falha', envio)).toBe('Falha');

    enviar(envio, 'dados', FALHA_DO_SERVIDOR);
    expect(comAvisoDoEnvioPendente('Falha', envio)).toBe(`Falha ${AVISO_DO_ENVIO_PENDENTE}`);
    expect(comAvisoDoEnvioPendente(null, envio)).toBe(AVISO_DO_ENVIO_PENDENTE);
  });

  it('o reenvio repete os dados guardados do registro aberto, e só dele', () => {
    const envio = new EnvioPendente<string>();
    envio.abrir('a');
    expect(envio.valoresDoReenvio()).toBeNull();
    enviar(envio, 'dados', EM_PROCESSAMENTO);

    expect(envio.valoresDoReenvio()).toBe('dados');
    envio.abrir('b');
    expect(envio.valoresDoReenvio()).toBeNull();
  });
});
