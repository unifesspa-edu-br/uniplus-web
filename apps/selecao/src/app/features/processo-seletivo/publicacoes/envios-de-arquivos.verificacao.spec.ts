import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import { StatusArquivoEnviadoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RotasDoEnvio } from '../wizard/shared/rotas-do-envio';
import { armazenamentoSimulado } from '../wizard/shared/rotas-do-envio.testing';
import { documentoConfirmado } from '../wizard/shared/anexo-edital/anexo-edital.testing';
import { aguardarVerificacao } from '../wizard/shared/verificacao.testing';
import { EnviosDeArquivos, type ArquivoDoAto } from './envios-de-arquivos';

const documento = documentoConfirmado('a', 'a'.repeat(64), '2026-08-20T12:05:00Z');
const arquivo: ArquivoDoAto = {
  id: 'arquivo',
  nomeArquivo: 'a.pdf',
  nome: 'a',
  progress: 100,
  fase: 'verificando',
  documentoAPublicarId: documento.id,
  mensagem: 'Verificação da API.',
};
const recusado: ArquivoDoAto = {
  id: 'recusado',
  nomeArquivo: 'b.pdf',
  nome: 'b',
  progress: 100,
  fase: 'erro',
  documentoAPublicarId: 'b',
  mensagem: 'Recusa da API.',
};
const dependencias = {
  upload: armazenamentoSimulado(),
  tipoDeMidiaDe: () => 'application/pdf',
  recusaDoFormato: 'Formato inválido.',
  explicar: () => 'Falha.',
  nomeInicial: (nome: string) => nome,
  aoEditar: () => undefined,
};
const respostaConfirmada = apiOk([documento], 200, new HttpHeaders());
const falha = apiFailure(
  { type: '', title: 'Falha', status: 503, code: '', traceId: '' },
  503,
  new HttpHeaders(),
);

type Consulta = RotasDoEnvio['consultarSituacao'];

function criarLista(
  consultarSituacao: Consulta = async () => apiOk([], 200, new HttpHeaders()),
): EnviosDeArquivos {
  const rotas: RotasDoEnvio = {
    pedidosDe: () => {
      throw new Error('nenhum arquivo é escolhido nestes casos');
    },
    consultarSituacao,
  };
  return TestBed.runInInjectionContext(
    () => new EnviosDeArquivos({ ...dependencias, rotas: () => rotas }),
  );
}

function consultaComFalha() {
  return vi.fn<Consulta>().mockResolvedValueOnce(falha).mockResolvedValueOnce(respostaConfirmada);
}

describe('arquivos do ato em verificação ou recusados', () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    [
      StatusArquivoEnviadoCodigo.RECUSADO,
      'Este PDF está protegido por senha. Envie o arquivo sem senha.',
    ],
    [
      StatusArquivoEnviadoCodigo.REENVIO_NECESSARIO,
      'Não recebemos este arquivo. Envie-o novamente.',
    ],
  ])('apresenta a mensagem da consulta para %s', async (codigo, mensagem) => {
    const resposta = { ...documento, status: { codigo, rotulo: codigo }, mensagem };
    const consultar = vi
      .fn<Consulta>()
      .mockResolvedValue(apiOk([resposta], 200, new HttpHeaders()));
    const lista = criarLista(consultar);
    await aguardarVerificacao(() => lista.arquivos.set([arquivo]));
    expect(consultar).toHaveBeenCalledWith([documento.id]);
    expect(lista.itens()[0]).toMatchObject({ fase: 'erro', mensagem, podeTentarDeNovo: false });
    expect(lista.confirmados()).toEqual([]);
    expect(lista.naoConfirmados()).toBe(1);
  });

  it('mantém a verificação após falha e confirma na consulta seguinte', async () => {
    const consultar = consultaComFalha();
    const lista = criarLista(consultar);
    vi.useFakeTimers();
    lista.arquivos.set([arquivo]);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(1000);
    expect(lista.itens()[0].fase).toBe('verificando');
    expect(lista.confirmados()).toEqual([]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(consultar).toHaveBeenCalledTimes(2);
    expect(lista.confirmados()).toEqual([{ documentoAPublicarId: documento.id, nome: 'a' }]);
  });

  it('não inclui arquivos ainda não confirmados e não oferece repetição ao recusado', () => {
    const lista = criarLista();
    lista.arquivos.set([arquivo, recusado]);
    expect(lista.confirmados()).toEqual([]);
    expect(lista.naoConfirmados()).toBe(2);
    expect(lista.itens()[1].podeTentarDeNovo).toBe(false);
    expect(lista.itens().map((item) => item.mensagem)).toEqual([
      'Verificação da API.',
      'Recusa da API.',
    ]);
  });
});
