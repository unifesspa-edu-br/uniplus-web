import { HttpHeaders } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { apiFailure, apiOk, type ApiResult, type ProblemDetails } from '@uniplus/shared-core/http';

import { ConsultaDaConta, textoDaEspera } from './consulta-da-conta';

interface Conta {
  readonly contaId: string;
  readonly nomeParaExibicao: string;
  readonly cpf: string;
}

const CONTA: Conta = {
  contaId: '6f1c2a7e-0000-4000-8000-000000000001',
  nomeParaExibicao: 'Fernanda Teste',
  cpf: '52998224725',
};

function problema(status: number, code: string): ProblemDetails {
  return { type: 'about:blank', title: 'Recusa', status, code, traceId: '' };
}

function recusa(status: number, cabecalhos: Record<string, string> = {}, code = 'uniplus.erro') {
  return of<ApiResult<Conta>>(
    apiFailure(problema(status, code), status, new HttpHeaders(cabecalhos)),
  );
}

describe('ConsultaDaConta', () => {
  it('restaura a conta e descarta resposta de consulta anterior', async () => {
    const consulta = new ConsultaDaConta<Conta>();
    const resposta = new Subject<ApiResult<Conta>>();
    const anterior = consulta.consultar(() => resposta);
    consulta.restaurar(CONTA);
    resposta.next(apiOk(CONTA, 200, new HttpHeaders()));
    expect(await anterior).toBe(false);
    expect(consulta.conta()).toEqual(CONTA);
    expect(consulta.consultando()).toBe(false);
  });

  it('guarda a conta encontrada e termina a consulta', async () => {
    const consulta = new ConsultaDaConta<Conta>();

    await consulta.consultar(() => of(apiOk(CONTA, 200, new HttpHeaders())));

    expect(consulta.conta()).toEqual(CONTA);
    expect(consulta.consultando()).toBe(false);
    expect(consulta.recusa()).toBeNull();
  });

  it('guarda a recusa do servidor, sem marcar o resultado como incerto', async () => {
    const consulta = new ConsultaDaConta<Conta>();

    await consulta.consultar(() => recusa(404));

    expect(consulta.conta()).toBeNull();
    expect(consulta.recusa()?.problema?.code).toBe('uniplus.erro');
    expect(consulta.recusa()?.incerta).toBe(false);
  });

  it('usa a falha de conexão quando a chamada nem chega a ter resposta', async () => {
    const consulta = new ConsultaDaConta<Conta>();

    await consulta.consultar(() => throwError(() => new Error('sem rede')));

    expect(consulta.recusa()?.problema?.status).toBe(0);
    expect(consulta.recusa()?.incerta).toBe(false);
  });

  it('lê o prazo do limite de consultas só na recusa 429 e só se for um número inteiro', async () => {
    const consulta = new ConsultaDaConta<Conta>();

    await consulta.consultar(() => recusa(429, { 'Retry-After': '120' }));
    expect(consulta.espera()).toBe(120);

    await consulta.consultar(() => recusa(429, { 'Retry-After': 'logo' }));
    expect(consulta.espera()).toBeNull();

    await consulta.consultar(() => recusa(503, { 'Retry-After': '120' }));
    expect(consulta.espera()).toBeNull();
  });

  it('descarta a resposta de uma consulta que o diálogo limpou enquanto ela corria', async () => {
    const consulta = new ConsultaDaConta<Conta>();
    const resposta = new Subject<ApiResult<Conta>>();
    const andamento = consulta.consultar(() => resposta);

    consulta.limpar();
    resposta.next(apiOk(CONTA, 200, new HttpHeaders()));
    await andamento;

    expect(consulta.conta()).toBeNull();
    expect(consulta.consultando()).toBe(false);
  });

  it('fica com a resposta da consulta mais nova quando a antiga chega depois', async () => {
    const consulta = new ConsultaDaConta<Conta>();
    const antiga = new Subject<ApiResult<Conta>>();
    const primeira = consulta.consultar(() => antiga);

    await consulta.consultar(() => recusa(404));
    antiga.next(apiOk(CONTA, 200, new HttpHeaders()));
    await primeira;

    expect(consulta.conta()).toBeNull();
    expect(consulta.recusa()).not.toBeNull();
  });

  it('diz se a resposta ainda valia: sim na consulta atual, não na descartada', async () => {
    const consulta = new ConsultaDaConta<Conta>();
    const antiga = new Subject<ApiResult<Conta>>();
    const primeira = consulta.consultar(() => antiga);

    expect(await consulta.consultar(() => recusa(404))).toBe(true);
    antiga.next(apiOk(CONTA, 200, new HttpHeaders()));

    expect(await primeira).toBe(false);
  });

  it('esquece a conta, a recusa e a espera ao limpar', async () => {
    const consulta = new ConsultaDaConta<Conta>();
    await consulta.consultar(() => recusa(429, { 'Retry-After': '60' }));

    consulta.limpar();

    expect(consulta.recusa()).toBeNull();
    expect(consulta.espera()).toBeNull();
  });
});

describe('textoDaEspera', () => {
  it('arredonda para cima, no mínimo um minuto, e fala no singular', () => {
    expect(textoDaEspera(1)).toBe('Tente de novo em cerca de 1 minuto.');
    expect(textoDaEspera(60)).toBe('Tente de novo em cerca de 1 minuto.');
    expect(textoDaEspera(61)).toBe('Tente de novo em cerca de 2 minutos.');
  });

  it('não diz nada sem prazo conhecido', () => {
    expect(textoDaEspera(null)).toBe('');
  });
});
