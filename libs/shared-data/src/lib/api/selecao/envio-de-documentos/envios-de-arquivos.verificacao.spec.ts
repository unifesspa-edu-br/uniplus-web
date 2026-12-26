import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import { aguardarVerificacao, armazenamentoSimulado } from '@uniplus/shared-testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StatusArquivoEnviadoCodigo } from '@uniplus/shared-data/selecao';
import { documentoConfirmado } from './documentos-a-publicar.testing';
import { EnviosDeArquivos, type ArquivoDoAto } from './envios-de-arquivos';
import type { RotasDoEnvio } from './rotas-do-envio';
import { recusaSimulada } from './documentos-a-publicar.testing';

const documento = documentoConfirmado('a');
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
  recusaDaRemocao: recusaSimulada,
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

  it.each([403, 404])(
    'interrompe a consulta e explica a recusa %s junto dos arquivos',
    async (status) => {
      const problema = { type: '', title: 'Acesso recusado', status, code: '', traceId: '' };
      const explicar = vi.spyOn(dependencias, 'explicar');
      const consultar = vi
        .fn<Consulta>()
        .mockResolvedValue(apiFailure(problema, status, new HttpHeaders()));
      const lista = criarLista(consultar);
      const outro = { ...arquivo, id: 'outro', documentoAPublicarId: 'outro' };
      vi.useFakeTimers();
      lista.arquivos.set([arquivo, outro, recusado]);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(5000);
      expect(consultar).toHaveBeenCalledTimes(1);
      expect(explicar).toHaveBeenCalledWith(problema);
      expect(lista.itens().slice(0, 2)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'arquivo',
            fase: 'erro',
            mensagem: 'Falha.',
            podeRetirar: true,
          }),
          expect.objectContaining({
            id: 'outro',
            fase: 'erro',
            mensagem: 'Falha.',
            podeRetirar: true,
          }),
        ]),
      );
      expect(lista.arquivos()[2]).toEqual(recusado);
      lista.retirar('arquivo');
      expect(lista.arquivos().map((item) => item.id)).toEqual(['outro', 'recusado']);
      explicar.mockRestore();
    },
  );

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
