import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { outraAcaoEmAndamento } from './outra-acao-em-andamento';
import { RascunhoAbertoService } from './rascunho-aberto.service';

describe('Outra ação em andamento', () => {
  it('acompanha as operações, a revisão e os envios', () => {
    const operacao = signal(false);
    const aguarda = signal(false);
    const divergente = signal(false);
    const draft = signal({
      identificacao: { uploads: [] as { fase: string }[] },
      publicacao: { anexos: [] as { fase: string; retirando?: boolean }[] },
    });
    const store = { operacaoEmAndamento: operacao, draft } as unknown as ProcessoSeletivoStore;
    const leitura = { revisaoDivergente: divergente } as unknown as RascunhoAbertoService;
    const operacoes = { aguardaConfirmacao: aguarda } as unknown as OperacoesDePublicacaoDoRascunho;
    const indisponivel = outraAcaoEmAndamento(store, leitura, operacoes);
    expect(indisponivel()).toBe(false);
    for (const sinal of [operacao, aguarda, divergente]) {
      sinal.set(true);
      expect(indisponivel()).toBe(true);
      sinal.set(false);
    }
    draft.set({
      identificacao: { uploads: [{ fase: 'verificando' }] },
      publicacao: { anexos: [] },
    });
    expect(indisponivel()).toBe(true);
    draft.set({ identificacao: { uploads: [] }, publicacao: { anexos: [{ fase: 'enviando' }] } });
    expect(indisponivel()).toBe(true);
    draft.set({
      identificacao: { uploads: [] },
      publicacao: { anexos: [{ fase: 'confirmado', retirando: true }] },
    });
    expect(indisponivel()).toBe(true);
  });
});
