import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  StatusArquivoEnviadoCodigo,
  type AnexoDoEditalDto,
} from '@uniplus/shared-data/selecao';
import { vi } from 'vitest';

import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';

export function dto(id: string, nome = id): AnexoDoEditalDto {
  return {
    documentoId: id,
    nome,
    ordem: 1,
    nomeArquivo: id,
    formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
    situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
  };
}

function item(id: string): AnexoDoEdital {
  const recebido = dto(id);
  return {
    id,
    documentoAPublicarId: id,
    nome: id,
    nomeArquivo: id,
    fase: 'confirmado',
    progress: 100,
    noServidor: { nome: id, formato: recebido.formato, situacao: recebido.situacao },
  };
}

export function falha(
  status: number,
  errors: { field: string; code: string; message: string }[] = [],
) {
  return {
    ok: false as const,
    status,
    problem: { status, title: `Falha ${status}`, code: 'falha', type: '', traceId: '', errors },
  };
}

export function recusaPorNomeRepetido() {
  return falha(422, [{ field: 'anexos[1].nome', code: 'nome', message: 'Nome repetido' }]);
}

function criarStore() {
  const draft = signal({ publicacao: { anexos: [item('a'), item('b')] } });
  return {
    draft,
    geracao: signal(1),
    processoSeletivoId: signal<string | null>('p'),
    edicaoPermitida: signal(true),
    projetarSecao: (_: string, patch: { anexos: AnexoDoEdital[] }) =>
      draft.set({ publicacao: patch }),
  };
}

function criarLista(store: ReturnType<typeof criarStore>) {
  return {
    podeEditar: () => store.edicaoPermitida(),
    podeGravarALista: () => store.edicaoPermitida(),
    anexos: () => store.draft().publicacao.anexos,
    atualizar: (anexos: readonly AnexoDoEdital[]) =>
      store.projetarSecao('publicacao', { anexos: [...anexos] }),
    enfileirar: async <T>(fn: () => Promise<T>) => fn(),
    reler: vi.fn(async () => true),
    relerNaFila: vi.fn(async () => true),
  };
}

export function cenario() {
  const store = criarStore();
  const api = { definirAnexosDoEdital: vi.fn(), removerDocumentoAPublicar: vi.fn() };
  const lista = criarLista(store);
  configurar(store, api, lista);
  const servico = TestBed.inject(AlteracoesDaListaDeAnexos);
  const mudar = (id: string, nome: string) => mudarNome(store, id, nome);
  return { servico, store, api, lista, mudar };
}

function configurar(store: ReturnType<typeof criarStore>, api: object, lista: object): void {
  TestBed.configureTestingModule({
    providers: [
      AlteracoesDaListaDeAnexos,
      TrocaDeOrdemDosAnexos,
      NumeracaoDasRespostasRecusadas,
      ProblemI18nService,
      { provide: ProcessoSeletivoStore, useValue: store },
      { provide: DocumentosEAtosDoProcessoApi, useValue: api },
      { provide: ListaDeAnexosDoRascunho, useValue: lista },
    ],
  });
}

function mudarNome(store: ReturnType<typeof criarStore>, id: string, nome: string): void {
  store.draft.update((d) => ({
    publicacao: { anexos: d.publicacao.anexos.map((a) => (a.id === id ? { ...a, nome } : a)) },
  }));
}
