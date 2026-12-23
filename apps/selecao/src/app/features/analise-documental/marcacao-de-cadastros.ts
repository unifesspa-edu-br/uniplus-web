import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import type { CadastroDaBancaDto } from '@uniplus/shared-data/selecao';

import { EstadoDaAnalise } from './estado-da-analise';
import { ehMarcavel, type LinhaDoCadastro } from './linha-do-cadastro';

/** Quantos cadastros um pedido de atribuição leva. */
export const MAXIMO_DE_MARCADOS = 100;

export interface CadastroMarcado {
  readonly avaliacaoId: string;
  readonly descricao: string;
}

export type MarcacaoDaPagina = 'nenhum' | 'parte' | 'todos';

/** Como a marcação, o diálogo e as recusas citam o cadastro que está na tela. */
export function descricaoNaLinha(linha: LinhaDoCadastro): string {
  return `${linha.identificacao}: ${linha.modalidade}, chamada ${linha.chamada}`;
}

/** Os cadastros marcados da página em tela; o que sai da lista numa releitura perde a marcação. */
@Injectable()
export class MarcacaoDeCadastros {
  private readonly estado = inject(EstadoDaAnalise);
  private readonly escolhidos = linkedSignal<readonly CadastroDaBancaDto[], ReadonlySet<string>>({
    source: () => this.estado.lista.itens(),
    computation: (itens, anterior) => {
      const presentes = itens.filter(ehMarcavel).map((item) => item.avaliacaoId);
      return new Set(presentes.filter((id) => anterior?.value.has(id)));
    },
  });
  readonly ids = this.escolhidos.asReadonly();
  readonly quantidade = computed(() => this.ids().size);
  readonly cheio = computed(() => this.quantidade() >= MAXIMO_DE_MARCADOS);
  readonly marcados = computed<readonly CadastroMarcado[]>(() =>
    this.estado.linhas().flatMap((linha) => {
      if (!this.ids().has(linha.avaliacaoId)) return [];
      return [{ avaliacaoId: linha.avaliacaoId, descricao: descricaoNaLinha(linha) }];
    }),
  );
  /** As linhas da página que aceitam marcação. */
  readonly marcaveis = computed(() => this.estado.linhas().filter((linha) => linha.marcavel));
  readonly daPagina = computed<MarcacaoDaPagina>(() => {
    const quantidade = this.quantidade();
    if (quantidade === 0) return 'nenhum';
    const marcaveis = Math.min(this.marcaveis().length, MAXIMO_DE_MARCADOS);
    return quantidade >= marcaveis ? 'todos' : 'parte';
  });

  alternar(avaliacaoId: string): void {
    this.escolhidos.update((atuais) => {
      const novos = new Set(atuais);
      if (!novos.delete(avaliacaoId) && atuais.size < MAXIMO_DE_MARCADOS) novos.add(avaliacaoId);
      return novos;
    });
  }

  alternarPagina(): void {
    if (this.daPagina() === 'todos') {
      this.limpar();
      return;
    }
    const daTela = this.marcaveis().slice(0, MAXIMO_DE_MARCADOS);
    this.escolhidos.set(new Set(daTela.map((linha) => linha.avaliacaoId)));
  }

  limpar(): void {
    this.escolhidos.set(new Set());
  }
}
