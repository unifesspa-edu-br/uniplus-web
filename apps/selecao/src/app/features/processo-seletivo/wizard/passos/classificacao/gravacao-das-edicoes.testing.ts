import { TestBed } from '@angular/core/testing';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import type { ValidacaoDoPasso } from '../../processo-seletivo.models';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { MOSTRAR_RECUSA_DO_PASSO } from '../../shared/recusas/mostrar-recusa-do-passo';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { GravacaoDasEdicoes } from './gravacao-das-edicoes.service';

export const TRACE_ID = '0af7651916cd43dd8448eb211c80319c';

export function problemaDaRecusa(partes: Partial<ProblemDetails> = {}): ProblemDetails {
  return {
    type: 'about:blank',
    title: 'Edições recusadas.',
    status: 422,
    code: 'uniplus.selecao.recusa',
    traceId: TRACE_ID,
    ...partes,
  };
}

export function respostaRecusada(partes: Partial<ProblemDetails> = {}, inconclusiva = false) {
  return { ok: false as const, inconclusiva, problem: problemaDaRecusa(partes) };
}

/** A caixa do passo sem a página: guarda no store as mensagens recebidas, como a condução faz. */
function caixaDoPasso() {
  return vi.fn((resultado: ValidacaoDoPasso) =>
    TestBed.inject(ProcessoSeletivoStore).definirErroDoPasso({
      mensagens: resultado.messages ?? [],
      referencias: [],
    }),
  );
}

function configurar(cadastro: Partial<CadastroInicial>, mostrar: unknown): void {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      GravacaoDasEdicoes,
      GravacaoDoProcesso,
      ReleituraDoSnapshot,
      { provide: CadastroInicial, useValue: cadastro },
      { provide: MOSTRAR_RECUSA_DO_PASSO, useValue: mostrar },
    ],
  });
}

function prepararRascunho(store: ProcessoSeletivoStore): void {
  store.processoSeletivoId.set('processo');
  store.patchObjectSection('classificacao', {
    edicoesEnem: ['2024', '2025'],
    quantidadeMaximaDeEdicoesEnem: 2,
  });
}

export function montarGravacaoDasEdicoes() {
  const definir = vi.fn();
  const obterDetalhe = vi.fn();
  const mostrar = caixaDoPasso();
  configurar({ definirOpcoesDeclaradas: definir, obterDetalhe }, mostrar);
  const store = TestBed.inject(ProcessoSeletivoStore);
  prepararRascunho(store);
  const gravacao = TestBed.inject(GravacaoDasEdicoes);
  const caixa = () => store.erroDoPasso()?.mensagens ?? null;
  return { definir, obterDetalhe, mostrar, store, gravacao, caixa };
}
