import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { motivoDaIndisponibilidade, outraAcaoEmAndamento } from './outra-acao-em-andamento';
import { RascunhoAbertoService } from './rascunho-aberto.service';

function prepararOperacoes() {
  const operacao = signal(false);
  const aguarda = signal(false);
  const divergente = signal(false);
  const draft = signal({
    identificacao: { uploads: [] as { fase: string }[] },
    publicacao: { anexos: [] as { fase: string; retirando?: boolean }[] },
  });
  const store = { operacaoEmAndamento: operacao, draft } as unknown as ProcessoSeletivoStore;
  const leitura = {
    revisaoDivergente: divergente,
    atualizando: signal(false),
    registrarRecusa: vi.fn(),
  } as unknown as RascunhoAbertoService;
  const envio = signal({ tipo: 'nao-enviada' });
  const operacoes = {
    aguardaConfirmacao: aguarda,
    envio,
  } as unknown as OperacoesDePublicacaoDoRascunho;
  const guardado = new DocumentoCorrigidoGuardado();
  const indisponivel = outraAcaoEmAndamento(store, leitura, operacoes, guardado);
  const motivo = motivoDaIndisponibilidade(store, leitura, operacoes, guardado);
  return { indisponivel, motivo, guardado, operacao, aguarda, divergente, draft, envio };
}

describe('Outra ação em andamento', () => {
  it('tem motivo se e somente se outra ação estiver indisponível', () => {
    const { operacao, aguarda, divergente, motivo, indisponivel } = prepararOperacoes();
    for (const sinal of [operacao, aguarda, divergente]) {
      expect(motivo() !== null).toBe(indisponivel());
      sinal.set(true);
      expect(motivo() !== null).toBe(indisponivel());
      sinal.set(false);
    }
  });
  it.each(['enviando', 'repetindo'])('prioriza ação em curso durante %s', (tipo) => {
    const { envio, divergente, motivo, indisponivel } = prepararOperacoes();
    divergente.set(true);
    envio.set({ tipo });
    expect(motivo()).toBe('Aguarde a ação em andamento terminar.');
    expect(indisponivel()).toBe(true);
  });

  it.each(['sem-resposta', 'aceita'])('prioriza confirmação de publicação %s', (tipo) => {
    const { envio, aguarda, divergente, motivo, indisponivel } = prepararOperacoes();
    envio.set({ tipo });
    aguarda.set(true);
    divergente.set(true);
    expect(motivo()).toBe('A publicação aguarda confirmação: use «Conferir publicação».');
    expect(indisponivel()).toBe(true);
  });

  it('explica revisão divergente e volta ao estado livre', () => {
    const { divergente, motivo, indisponivel } = prepararOperacoes();
    expect(motivo()).toBeNull();
    expect(indisponivel()).toBe(false);
    divergente.set(true);
    expect(motivo()).toBe('O processo importado mudou: use «Recarregar o processo importado».');
    expect(indisponivel()).toBe(true);
    divergente.set(false);
    expect(motivo()).toBeNull();
    expect(indisponivel()).toBe(false);
  });
  it('acompanha as operações, a revisão e os envios', () => {
    const { indisponivel, guardado, operacao, aguarda, divergente, draft } = prepararOperacoes();
    expect(indisponivel()).toBe(false);
    guardado.iniciarLeitura();
    expect(indisponivel()).toBe(true);
    guardado.terminarLeitura();
    for (const sinal of [operacao, aguarda, divergente]) {
      sinal.set(true);
      expect(indisponivel()).toBe(true);
      sinal.set(false);
    }
    conferirEnvios(draft, indisponivel);
  });
});

function conferirEnvios(
  draft: ReturnType<typeof prepararOperacoes>['draft'],
  indisponivel: ReturnType<typeof prepararOperacoes>['indisponivel'],
) {
  draft.set({ identificacao: { uploads: [{ fase: 'verificando' }] }, publicacao: { anexos: [] } });
  expect(indisponivel()).toBe(true);
  draft.set({ identificacao: { uploads: [] }, publicacao: { anexos: [{ fase: 'enviando' }] } });
  expect(indisponivel()).toBe(true);
  draft.set({
    identificacao: { uploads: [] },
    publicacao: { anexos: [{ fase: 'confirmado', retirando: true }] },
  });
  expect(indisponivel()).toBe(true);
}
