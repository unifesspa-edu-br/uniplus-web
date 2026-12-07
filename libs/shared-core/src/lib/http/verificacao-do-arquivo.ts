import { computed, DestroyRef, effect, inject, untracked } from '@angular/core';

/** A espera cresce até o teto porque o resultado costuma sair em poucos segundos. */
const ESPERAS_EM_MS: readonly number[] = [1000, 2000, 4000, 8000, 10000];

/** A espera antes da consulta de número `tentativa`, contada de zero; passado o fim da lista, vale o teto. */
export function esperaDaConsulta(tentativa: number): number {
  return ESPERAS_EM_MS[Math.min(tentativa, ESPERAS_EM_MS.length - 1)];
}

/**
 * Acompanha a verificação dos arquivos enviados: enquanto a avaliação traz arquivo em verificação, pede
 * a próxima avaliação depois de uma espera crescente, e para quando o resultado chega. Cada avaliação
 * que volta agenda a seguinte, então nunca há consulta em voo sobreposta nem tela presa esperando.
 */
export class AcompanhamentoDaVerificacao {
  private tentativa = 0;
  private espera: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly consultar: () => void) {}

  /** Chega uma avaliação nova: continua a consultar enquanto algum arquivo espera o resultado. */
  aoReceberSituacao(haArquivoEmVerificacao: boolean): void {
    this.cancelar();
    if (!haArquivoEmVerificacao) {
      this.tentativa = 0;
      return;
    }
    this.espera = setTimeout(() => {
      this.espera = null;
      this.consultar();
    }, esperaDaConsulta(this.tentativa++));
  }

  /** Um arquivo novo entrou em verificação: a espera volta ao começo, porque o resultado dele é recente. */
  recomecar(): void {
    this.tentativa = 0;
  }

  /** Sai da tela: nenhuma consulta pendente sobrevive. */
  parar(): void {
    this.cancelar();
    this.tentativa = 0;
  }

  private cancelar(): void {
    if (this.espera !== null) clearTimeout(this.espera);
    this.espera = null;
  }
}

interface OpcoesDoAcompanhamento {
  haArquivoEmVerificacao: () => boolean;
  consultar: () => Promise<unknown>;
}

export function acompanharVerificacao(opcoes: OpcoesDoAcompanhamento): void {
  const haArquivo = computed(opcoes.haArquivoEmVerificacao);
  const acompanhamento = new ConsultaDaVerificacao(opcoes, haArquivo);
  inject(DestroyRef).onDestroy(() => acompanhamento.parar());
  effect(() => {
    const aguardando = haArquivo();
    untracked(() => acompanhamento.aoMudarSituacao(aguardando));
  });
}

class ConsultaDaVerificacao {
  private consultando = false;
  private destruido = false;
  private readonly acompanhamento = new AcompanhamentoDaVerificacao(() => this.consultar());

  constructor(
    private readonly opcoes: OpcoesDoAcompanhamento,
    private readonly haArquivo: () => boolean,
  ) {}

  aoMudarSituacao(aguardando: boolean): void {
    if (!aguardando || !this.consultando) this.acompanhamento.aoReceberSituacao(aguardando);
  }

  parar(): void {
    this.destruido = true;
    this.acompanhamento.parar();
  }

  private consultar(): void {
    this.consultando = true;
    void Promise.resolve()
      .then(() => (this.destruido ? undefined : this.opcoes.consultar()))
      .catch(() => undefined)
      .finally(() => {
        this.consultando = false;
        if (!this.destruido) this.acompanhamento.aoReceberSituacao(this.haArquivo());
      });
  }
}

export function faseDaSituacaoDoArquivo(
  codigo: string,
): 'verificando' | 'confirmado' | 'erro' | null {
  switch (codigo) {
    case 'EM_VERIFICACAO':
      return 'verificando';
    case 'CONFIRMADO':
      return 'confirmado';
    case 'RECUSADO':
    case 'REENVIO_NECESSARIO':
      return 'erro';
    default:
      return null;
  }
}
