import { computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ProblemI18nService, textoDaFalhaDaLeitura } from '@uniplus/shared-core/http';
import {
  CadastrosDaBancaApi,
  type FiltroDosCadastros,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';

import { ehRecusaDeAcesso } from '../../acesso/recusa-de-acesso';
import { quantidadeDeCadastros } from './regras-para-assumir';

export const TAMANHO_MINIMO_DO_TERMO = 3;
export const TAMANHO_MAXIMO_DO_TERMO = 100;

/** Por que o termo não pode ser buscado; vazio quando pode. */
export function recusaDoTermo(termo: string): string {
  const { length } = termo.trim();
  if (length < TAMANHO_MINIMO_DO_TERMO) {
    return `Digite ao menos ${TAMANHO_MINIMO_DO_TERMO} caracteres.`;
  }
  return length > TAMANHO_MAXIMO_DO_TERMO
    ? `Digite no máximo ${TAMANHO_MAXIMO_DO_TERMO} caracteres.`
    : '';
}

export interface BuscaAFazer {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly filtro: FiltroDosCadastros;
  readonly termo: string;
}

/** A busca na lista da banca. O termo só existe aqui, em memória. */
export class BuscaNosCadastros {
  private readonly api = inject(CadastrosDaBancaApi);
  private readonly problemI18n = inject(ProblemI18nService);
  /** Um objeto novo a cada envio: repetir o mesmo termo busca de novo. */
  private readonly enviada = signal<{ readonly termo: string } | null>(null);
  private readonly leitura = rxResource({
    params: () => {
      const enviada = this.enviada();
      return enviada ? this.aFazer(enviada.termo) : undefined;
    },
    stream: ({ params }) => this.api.buscar(params.local, params.filtro, params.termo),
  });
  private readonly resposta = computed(() =>
    this.leitura.error() ? undefined : this.leitura.value(),
  );
  private readonly resultado = computed(() => {
    const resposta = this.resposta();
    return resposta?.ok ? resposta.data : null;
  });
  readonly ativa = computed(() => this.enviada() !== null);
  readonly itens = computed(() => this.resultado()?.itens ?? []);
  readonly carregando = this.leitura.isLoading;
  /** Há um resultado em tela, e não a espera nem a falha dele. */
  readonly respondida = computed(() => this.resultado() !== null);
  /** A busca respondeu e não encontrou ninguém. */
  readonly semResultado = computed(() => this.resultado()?.itens.length === 0);
  readonly problem = computed(() => {
    const resposta = this.resposta();
    return resposta && !resposta.ok ? resposta.problem : null;
  });
  readonly falha = computed(() => {
    const leitura = { problem: this.problem, error: this.leitura.error };
    return ehRecusaDeAcesso(this.problem())
      ? null
      : textoDaFalhaDaLeitura(leitura, this.problemI18n);
  });
  /** O que dizer do andamento e da quantidade; sem resultado, quem diz é o aviso da lista vazia. */
  readonly situacao = computed(() => this.textoDaSituacao());

  /** `aFazer` não devolve nada enquanto a tela não pode buscar. */
  constructor(private readonly aFazer: (termo: string) => BuscaAFazer | undefined) {}

  buscar(termo: string): void {
    this.enviada.set({ termo });
  }

  limpar(): void {
    this.enviada.set(null);
  }

  /** Lê de novo, abandonando a leitura em curso, que pode ter partido antes do que foi gravado. */
  reler(): void {
    if (!this.leitura.reload()) this.enviada.update((enviada) => enviada && { ...enviada });
  }

  tentarNovamente(): boolean {
    return this.leitura.reload();
  }

  private textoDaSituacao(): string {
    const resultado = this.resultado();
    if (!resultado) return this.carregando() ? 'Buscando cadastros' : '';
    const quantidade = resultado.itens.length;
    if (quantidade === 0) return '';
    const contados = quantidadeDeCadastros(quantidade);
    if (resultado.haMais) {
      return `Mostrando ${contados}. Há mais: digite um termo mais específico.`;
    }
    return `${contados} ${quantidade === 1 ? 'encontrado' : 'encontrados'}.`;
  }
}
