import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { apiFailure, apiOk, type ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import type { PedidosDoArquivo, RotasDoEnvio } from '../wizard/shared/rotas-do-envio';
import { armazenamentoSimulado } from '../wizard/shared/rotas-do-envio.testing';
import { documentoEmVerificacao, aguardarVerificacao } from '../wizard/shared/verificacao.testing';
import { documentoConfirmado } from '../wizard/shared/anexo-edital/anexo-edital.testing';
import { EnviosDeArquivos } from './envios-de-arquivos';

const PROCESSO_ID = '01960000-0000-7000-0000-0000000005aa';
const DOCUMENTO_ID = '01960000-0000-7000-0000-0000000005d1';

/** Os pedidos de um arquivo e, à parte, o que contar quando os bytes vão ao armazenamento. */
type EnvioSimulado = PedidosDoArquivo & { readonly aoEnviar?: () => void };

function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Um envio cujas três fases só avançam quando o teste libera a iniciação. */
function envioControlado() {
  let liberar: () => void = () => undefined;
  const iniciacao = new Promise<void>((resolve) => (liberar = resolve));
  const chamadas = { iniciar: 0, enviar: 0, confirmar: 0 };

  const envio = {
    iniciar: async () => {
      chamadas.iniciar += 1;
      await iniciacao;
      return {
        inconclusiva: false,
        resultado: apiOk(
          {
            documentoAPublicarId: DOCUMENTO_ID,
            urlUpload: 'http://localhost:9000/x',
            contentTypeExigido: 'application/pdf',
            expiraEm: new Date(Date.now() + 900_000).toISOString(),
          },
          201,
          new HttpHeaders(),
        ),
      };
    },
    aoEnviar: () => {
      chamadas.enviar += 1;
    },
    confirmar: async () => {
      chamadas.confirmar += 1;
      return {
        inconclusiva: false,
        resultado: apiOk(
          documentoEmVerificacao(
            documentoConfirmado(DOCUMENTO_ID, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
          ),
          200,
          new HttpHeaders(),
        ),
      };
    },
  } as unknown as EnvioSimulado;

  return { envio, liberar, chamadas };
}

function rotasSimuladas(envio: PedidosDoArquivo): RotasDoEnvio {
  const selado = documentoConfirmado(DOCUMENTO_ID, 'a'.repeat(64), '2026-08-20T12:05:00Z');
  return {
    pedidosDe: () => envio,
    consultarSituacao: async () => apiOk([selado], 200, new HttpHeaders()),
  };
}

function lista(
  envio: EnvioSimulado,
  processoId: string | null = PROCESSO_ID,
  aoEditar: () => void = () => undefined,
  travada?: () => boolean,
): EnviosDeArquivos {
  const rotas = processoId === null ? null : rotasSimuladas(envio);
  return TestBed.runInInjectionContext(
    () =>
      new EnviosDeArquivos({
        ...(travada === undefined ? {} : { travada }),
        rotas: () => rotas,
        upload: armazenamentoSimulado('etag-do-arquivo', () => envio.aoEnviar?.()),
        tipoDeMidiaDe: () => 'application/pdf',
        recusaDoFormato: 'Formato não aceito.',
        explicar: (problema: ProblemDetails) => problema.title,
        nomeInicial: (nome) => nome.replace(/\.pdf$/u, ''),
        aoEditar,
      }),
  );
}

describe('EnviosDeArquivos', () => {
  it('permite ações sem trava e acompanha o bloqueio e desbloqueio', async () => {
    const semTrava = envioRecusado();
    await verificarAcoesPermitidas(await prepararEnvioRecusado(semTrava.envio), semTrava.chamadas);
    const trava = signal(true);
    const controlado = envioRecusado();
    const arquivos = await prepararEnvioRecusado(controlado.envio, trava);
    await verificarAcoesBloqueadas(arquivos);
    expect(controlado.chamadas()).toBe(1);
    trava.set(false);
    await verificarAcoesPermitidas(arquivos, controlado.chamadas);
  });

  it('impede ações enquanto a lista está travada', async () => {
    const arquivos = listaComErro(() => true);
    const antes = arquivos.arquivos();
    expect(arquivos.itens()[0]).toMatchObject({ podeRetirar: false, podeTentarDeNovo: false });
    arquivos.retirar('a');
    await arquivos.retomar('a');
    expect(arquivos.arquivos()).toEqual(antes);
  });

  it('permite ações após destravar a lista', () => {
    const trava = signal(true);
    const arquivos = listaComErro(trava);
    trava.set(false);
    expect(arquivos.itens()[0]).toMatchObject({ podeRetirar: true, podeTentarDeNovo: true });
    arquivos.retirar('a');
    expect(arquivos.arquivos()).toEqual([]);
  });

  it('retoma o envio depois de destravar', async () => {
    const trava = signal(true);
    const { envio, chamadas } = envioRecusado();
    const arquivos = lista(envio, PROCESSO_ID, () => undefined, trava);
    arquivos.escolher([new File(['x'], 'aviso.pdf')]);
    await tick();
    const id = arquivos.itens()[0].id;
    await arquivos.retomar(id);
    expect(chamadas()).toBe(1);
    trava.set(false);
    await arquivos.retomar(id);
    expect(chamadas()).toBe(2);
  });

  it('só compõe o ato com o arquivo que o servidor selou', async () => {
    const { envio, liberar } = envioControlado();
    const arquivos = lista(envio);

    arquivos.escolher([new File(['x'], 'aviso.pdf')]);
    expect(arquivos.confirmados()).toEqual([]);
    expect(arquivos.naoConfirmados()).toBe(1);

    await aguardarVerificacao(liberar);

    expect(arquivos.confirmados()).toEqual([{ documentoAPublicarId: DOCUMENTO_ID, nome: 'aviso' }]);
    expect(arquivos.naoConfirmados()).toBe(0);
  });

  it('descartar a lista impede que a resposta tardia escreva numa lista que já é outra', async () => {
    const { envio, liberar, chamadas } = envioControlado();
    const arquivos = lista(envio);

    arquivos.escolher([new File(['x'], 'aviso.pdf')]);
    arquivos.descartar();
    liberar();
    await tick();

    expect(arquivos.arquivos()).toEqual([]);
    expect(chamadas.enviar).toBe(0);
    expect(chamadas.confirmar).toBe(0);
  });

  it('depois de descartar, o arquivo novo não espera o envio descartado que ficou parado', async () => {
    const { envio, chamadas } = envioControlado();
    const arquivos = lista(envio);

    arquivos.escolher([new File(['x'], 'aviso.pdf')]);
    await tick();
    expect(chamadas.iniciar).toBe(1);

    arquivos.descartar();
    arquivos.escolher([new File(['y'], 'comunicado.pdf')]);
    await tick();

    expect(chamadas.iniciar).toBe(2);
  });

  it('dá a cada arquivo da mesma fila os pedidos do destino dele', async () => {
    const primeiro = envioRecusado();
    const segundo = envioRecusado();
    const destinos = [primeiro.envio, segundo.envio];
    let proximo = 0;
    const rotas = { ...rotasSimuladas(primeiro.envio), pedidosDe: () => destinos[proximo++] };
    const arquivos = TestBed.runInInjectionContext(
      () =>
        new EnviosDeArquivos({
          rotas: () => rotas,
          upload: armazenamentoSimulado(),
          tipoDeMidiaDe: () => 'application/pdf',
          recusaDoFormato: 'Formato não aceito.',
          explicar: (problema) => problema.title,
          nomeInicial: (nome) => nome,
          aoEditar: () => undefined,
        }),
    );

    arquivos.escolher([new File(['x'], 'a.pdf'), new File(['y'], 'b.pdf')]);
    await tick();

    expect([primeiro.chamadas(), segundo.chamadas()]).toEqual([1, 1]);
  });

  it('não envia nada enquanto não há processo', () => {
    const { envio, chamadas } = envioControlado();
    const arquivos = lista(envio, null);

    arquivos.escolher([new File(['x'], 'aviso.pdf')]);

    expect(arquivos.arquivos()).toEqual([]);
    expect(chamadas.iniciar).toBe(0);
  });

  it('avisa a edição ao escolher, renomear e retirar o arquivo', async () => {
    const { envio, liberar } = envioControlado();
    const edicoes: string[] = [];
    const arquivos = lista(envio, PROCESSO_ID, () => edicoes.push('editou'));

    arquivos.escolher([new File(['x'], 'aviso.pdf')]);
    liberar();
    await tick();
    const [selado] = arquivos.arquivos();
    arquivos.renomear(selado.id, 'Aviso');
    arquivos.retirar(selado.id);

    expect(edicoes).toHaveLength(3);
  });

  it('não deixa retirar o arquivo em envio', () => {
    const { envio } = envioControlado();
    const arquivos = lista(envio);

    arquivos.escolher([new File(['x'], 'aviso.pdf')]);
    const [emEnvio] = arquivos.arquivos();
    arquivos.retirar(emEnvio.id);

    expect(arquivos.arquivos()).toHaveLength(1);
    expect(arquivos.itens()[0].podeRetirar).toBe(false);
  });
});

function listaComErro(travada?: () => boolean): EnviosDeArquivos {
  const arquivos = lista(envioControlado().envio, PROCESSO_ID, () => undefined, travada);
  arquivos.arquivos.set([
    {
      id: 'a',
      nome: 'aviso',
      nomeArquivo: 'aviso.pdf',
      progress: 100,
      fase: 'erro',
      documentoAPublicarId: DOCUMENTO_ID,
      etag: 'etag',
    },
  ]);
  return arquivos;
}

function envioRecusado() {
  let total = 0;
  const envio = {
    iniciar: async () => {
      total += 1;
      return {
        inconclusiva: false,
        resultado: apiFailure(
          { type: '', title: 'Falha', status: 500, code: '', traceId: '' },
          500,
          new HttpHeaders(),
        ),
      };
    },
  } as unknown as EnvioSimulado;
  return { envio, chamadas: () => total };
}

async function verificarAcoesBloqueadas(arquivos: EnviosDeArquivos): Promise<void> {
  const antes = arquivos.arquivos();
  expect(arquivos.itens()[0]).toMatchObject({ podeRetirar: false, podeTentarDeNovo: false });
  const id = arquivos.itens()[0].id;
  arquivos.retirar(id);
  await arquivos.retomar(id);
  expect(arquivos.arquivos()).toEqual(antes);
}

async function verificarAcoesPermitidas(
  arquivos: EnviosDeArquivos,
  chamadas: () => number,
): Promise<void> {
  expect(arquivos.itens()[0]).toMatchObject({ podeRetirar: true, podeTentarDeNovo: true });
  const id = arquivos.itens()[0].id;
  await arquivos.retomar(id);
  expect(chamadas()).toBe(2);
  arquivos.retirar(id);
  expect(arquivos.arquivos()).toEqual([]);
}

async function prepararEnvioRecusado(envio: EnvioSimulado, travada?: () => boolean) {
  const arquivos = lista(envio, PROCESSO_ID, () => undefined, travada);
  arquivos.escolher([new File(['x'], 'aviso.pdf')]);
  await tick();
  return arquivos;
}
