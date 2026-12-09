import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  DocumentosEAtosDoProcessoApi,
  StatusArquivoEnviadoCodigo,
  type AnexoDoEditalDto,
} from '@uniplus/shared-data/selecao';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';

function anexo(id: string): AnexoDoEditalDto {
  return {
    documentoId: id,
    nome: `${id}.pdf`,
    ordem: 1,
    nomeArquivo: `${id}.pdf`,
    formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
    situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
  };
}

function cenario() {
  const geracao = signal(1);
  const id = signal<string | null>('processo');
  const passo = signal(false);
  const permissao = signal(true);
  const draft = signal({ publicacao: { anexos: [] as AnexoDoEdital[] } });
  const store = {
    geracao,
    edicaoPermitida: signal(true),
    processoSeletivoId: id,
    isLast: passo,
    hidratando: signal(false),
    remoteSnapshot: signal(null),
    draft,
    projetarSecao: (_: string, patch: { anexos: AnexoDoEdital[] }) =>
      draft.set({ publicacao: patch }),
  };
  const api = {
    listarAnexosDoEdital: vi.fn(() => of({ ok: true as const, data: [anexo('a')] })),
    listarDocumentosAPublicar: vi.fn(() => of({ ok: true as const, data: [] })),
  };
  TestBed.configureTestingModule({
    providers: [
      ListaDeAnexosDoRascunho,
      { provide: ProcessoSeletivoStore, useValue: store },
      { provide: DocumentosEAtosDoProcessoApi, useValue: api },
      { provide: PermissoesService, useValue: { tem: () => permissao() } },
    ],
  });
  const servico = TestBed.inject(ListaDeAnexosDoRascunho);
  return { servico, store, api, passo, permissao };
}

describe('ListaDeAnexosDoRascunho', () => {
  beforeEach(() => TestBed.resetTestingModule());
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('só permite gravar uma lista lida com permissão', async () => {
    const c = cenario();
    expect(c.servico.podeGravarALista()).toBe(false);
    c.passo.set(true);
    const resposta = new Subject<{ ok: true; data: AnexoDoEditalDto[] }>();
    c.api.listarAnexosDoEdital.mockReturnValueOnce(resposta);
    const leitura = c.servico.ler();
    expect(c.servico.podeGravarALista()).toBe(false);
    await Promise.resolve();
    resposta.next({ ok: true, data: [anexo('a')] });
    await leitura;
    expect(c.servico.podeGravarALista()).toBe(true);
    c.permissao.set(false);
    expect(c.servico.podeGravarALista()).toBe(false);
    c.permissao.set(true);
    c.api.listarAnexosDoEdital.mockReturnValueOnce(throwError(() => new Error('falha')));
    await c.servico.reler();
    expect(c.servico.estado()).toBe('falha');
    expect(c.servico.podeGravarALista()).toBe(false);
  });

  it('marca falha quando não pode consultar ao reler na fila', async () => {
    const c = cenario();
    c.passo.set(true);
    await c.servico.ler();
    c.store.hidratando.set(true);
    expect(await c.servico.relerNaFila()).toBe(false);
    expect(c.servico.estado()).toBe('falha');
    expect(c.servico.erro()).toContain('consulta não está disponível');
  });

  it('lê a lista e recusa a publicação quando ela muda', async () => {
    const c = cenario();
    c.passo.set(true);
    expect(await c.servico.ler()).toBe(true);
    expect(c.servico.estado()).toBe('lida');
    expect(c.store.draft().publicacao.anexos[0].nome).toBe('a.pdf');
    c.api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [anexo('b')] }));
    expect(await c.servico.conferirAntesDePublicar()).toBe(false);
    expect(c.store.draft().publicacao.anexos[0].nome).toBe('b.pdf');
    expect(await c.servico.conferirAntesDePublicar()).toBe(true);
  });

  it('preserva itens na falha e permite tentar novamente', async () => {
    const c = cenario();
    c.passo.set(true);
    await c.servico.ler();
    c.api.listarAnexosDoEdital.mockReturnValueOnce(throwError(() => new Error('falha')));
    expect(await c.servico.reler()).toBe(false);
    expect(c.servico.estado()).toBe('falha');
    expect(c.store.draft().publicacao.anexos).toHaveLength(1);
    expect(c.servico.impedimentos()).not.toHaveLength(0);
    expect(await c.servico.ler()).toBe(true);
  });

  it('busca motivos quando há anexo não confirmado e falha se a segunda leitura falhar', async () => {
    const c = cenario();
    c.passo.set(true);
    const recusado = {
      ...anexo('a'),
      situacao: { codigo: StatusArquivoEnviadoCodigo.RECUSADO, rotulo: 'Recusado' },
    };
    c.api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [recusado] }));
    c.api.listarDocumentosAPublicar.mockReturnValueOnce(throwError(() => new Error('falha')));
    expect(await c.servico.ler()).toBe(false);
    expect(c.servico.estado()).toBe('falha');
    expect(c.api.listarDocumentosAPublicar).toHaveBeenCalledOnce();
  });

  it('consulta novamente durante a verificação e mantém a lista após falha temporária', async () => {
    vi.useFakeTimers();
    const c = cenario();
    c.passo.set(true);
    const verificando = {
      ...anexo('a'),
      situacao: { codigo: StatusArquivoEnviadoCodigo.EM_VERIFICACAO, rotulo: 'Em verificação' },
    };
    c.api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [verificando] }));
    await c.servico.ler();
    TestBed.tick();
    c.api.listarAnexosDoEdital.mockReturnValueOnce(throwError(() => new Error('falha')));
    await vi.advanceTimersByTimeAsync(1000);
    expect(c.servico.estado()).toBe('lida');
    expect(c.store.draft().publicacao.anexos[0].fase).toBe('verificando');
    c.api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [anexo('a')] }));
    await vi.advanceTimersByTimeAsync(2000);
    expect(c.store.draft().publicacao.anexos[0].fase).toBe('confirmado');
  });

  it('isola a fila por geração e continua depois de uma falha', async () => {
    const c = cenario();
    let terminar!: () => void;
    const longa = c.servico.enfileirar(
      () =>
        new Promise<void>((resolve) => {
          terminar = resolve;
        }),
    );
    await Promise.resolve();
    const antiga = vi.fn(async () => 1);
    const descartada = c.servico.enfileirar(antiga);
    c.store.geracao.set(2);
    expect(await c.servico.enfileirar(async () => 2)).toBe(2);
    terminar();
    await longa;
    await descartada;
    expect(antiga).not.toHaveBeenCalled();
    await expect(
      c.servico.enfileirar(async () => {
        throw new Error('falha');
      }),
    ).rejects.toThrow();
    expect(await c.servico.enfileirar(async () => 3)).toBe(3);
  });

  it('descarta a recusa dos motivos que chega depois de trocar de processo', async () => {
    const c = cenario();
    c.passo.set(true);
    const recusado = {
      ...anexo('antigo'),
      situacao: { codigo: StatusArquivoEnviadoCodigo.RECUSADO, rotulo: 'Recusado' },
    };
    const motivos = new Subject<never>();
    c.api.listarAnexosDoEdital.mockReturnValueOnce(of({ ok: true, data: [recusado] }));
    c.api.listarDocumentosAPublicar.mockReturnValueOnce(motivos);
    const antiga = c.servico.ler();
    await vi.waitFor(() => expect(c.api.listarDocumentosAPublicar).toHaveBeenCalledOnce());
    c.store.geracao.set(2);
    expect(await c.servico.ler()).toBe(true);
    motivos.next({ ok: false, status: 503, problem: { title: 'Indisponível' } } as never);
    expect(await antiga).toBe(false);
    expect(c.servico.estado()).toBe('lida');
    expect(c.servico.erro()).toBeNull();
  });

  it('descarta resposta do processo anterior e não lê sem permissão', async () => {
    const c = cenario();
    c.passo.set(true);
    const resposta = new Subject<{ ok: true; data: AnexoDoEditalDto[] }>();
    c.api.listarAnexosDoEdital.mockReturnValueOnce(resposta);
    const leitura = c.servico.ler();
    await Promise.resolve();
    c.store.geracao.set(2);
    resposta.next({ ok: true, data: [anexo('antigo')] });
    expect(await leitura).toBe(false);
    expect(c.store.draft().publicacao.anexos).toHaveLength(0);
    c.permissao.set(false);
    expect(await c.servico.ler()).toBe(false);
    expect(c.servico.impedimentos()).toEqual([]);
  });
});
