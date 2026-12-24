import { Injectable, computed, signal } from '@angular/core';
import type {
  ParecerVigenteDto,
  PedidoDeParecerDaVotacaoDto,
  VotacaoDto,
} from '@uniplus/shared-data/selecao';

import { MAXIMO_DE_ITENS_DO_EDITAL, TAMANHO_MAXIMO_DO_TEXTO } from '../parecer/regras-do-parecer';
import type { ErrosDoParecerFinal } from './recusas-da-votacao';

export interface ParecerEmPreparo {
  readonly motivoId: string;
  readonly fundamentacao: string;
  readonly itensDoEdital: readonly string[];
  /** O que está escrito no campo dos itens e ainda não é item. */
  readonly itemEmDigitacao: string;
}

interface ParecerAlterado {
  readonly parecer: ParecerEmPreparo;
  /** O registrado que estava em tela quando a pessoa começou a alterar. */
  readonly base: ParecerEmPreparo;
}

export function parecerDoRegistro(
  registrado: ParecerVigenteDto | null | undefined,
): ParecerEmPreparo {
  return {
    motivoId: registrado?.motivoId ?? '',
    fundamentacao: registrado?.fundamentacao ?? '',
    itensDoEdital: registrado?.itensDoEdital ?? [],
    itemEmDigitacao: '',
  };
}

function mesmoTexto(a: ParecerEmPreparo, b: ParecerEmPreparo): boolean {
  return (
    a.fundamentacao.trim() === b.fundamentacao.trim() &&
    a.itemEmDigitacao.trim() === b.itemEmDigitacao.trim() &&
    a.itensDoEdital.join('\n') === b.itensDoEdital.join('\n')
  );
}

function mesmoParecer(a: ParecerEmPreparo, b: ParecerEmPreparo): boolean {
  return a.motivoId === b.motivoId && mesmoTexto(a, b);
}

export function podeRegistrarAgora(votacao: VotacaoDto | null): boolean {
  return Boolean(votacao?.apuracao && votacao.minhaParticipacao.podeRegistrarParecer);
}

interface ReferenciasDoParecer {
  /** Os motivos do sentido apurado. */
  readonly motivos: readonly string[];
  readonly itemRecusado: boolean;
}

function problemaDaJustificativa(fundamentacao: string): string {
  const escrita = fundamentacao.trim();
  if (!escrita) return 'Escreva a justificativa.';
  if (escrita.length <= TAMANHO_MAXIMO_DO_TEXTO) return '';
  return `A justificativa pode ter no máximo ${TAMANHO_MAXIMO_DO_TEXTO} caracteres.`;
}

function problemaDosItens(itens: readonly string[], itemRecusado: boolean): string {
  if (itemRecusado) return 'Corrija ou apague o item recusado antes de registrar.';
  if (itens.length <= MAXIMO_DE_ITENS_DO_EDITAL) return '';
  return `Informe no máximo ${MAXIMO_DE_ITENS_DO_EDITAL} itens do edital.`;
}

/** Todos os problemas juntos, para a pessoa resolver de uma vez. */
export function problemasDoParecer(
  parecer: ParecerEmPreparo,
  { motivos, itemRecusado }: ReferenciasDoParecer,
): ErrosDoParecerFinal {
  return {
    motivoId: motivos.includes(parecer.motivoId) ? '' : 'Escolha o motivo.',
    fundamentacao: problemaDaJustificativa(parecer.fundamentacao),
    itensDoEdital: problemaDosItens(parecer.itensDoEdital, itemRecusado),
  };
}

export function pedidoDoParecer(
  parecer: ParecerEmPreparo,
  numeroDaVotacao: number,
): PedidoDeParecerDaVotacaoDto {
  const { motivoId, fundamentacao, itensDoEdital } = parecer;
  return { numeroDaVotacao, motivoId, fundamentacao: fundamentacao.trim(), itensDoEdital };
}

/**
 * O parecer final em tela. Segue o registrado enquanto a pessoa não altera nada; alterado, é
 * conservado mesmo que o registrado mude, e nada é reenviado sem ela.
 */
@Injectable()
export class PreenchimentoDoParecerFinal {
  private readonly alterado = signal<ParecerAlterado | null>(null);
  readonly temMudanca = computed(() => {
    const alterado = this.alterado();
    return alterado !== null && !mesmoParecer(alterado.parecer, alterado.base);
  });
  /** O texto e os itens que só existem na tela, um por linha. */
  readonly escrito = computed<readonly string[]>(() => {
    const alterado = this.alterado();
    if (!alterado || mesmoTexto(alterado.parecer, alterado.base)) return [];
    const { fundamentacao, itensDoEdital, itemEmDigitacao } = alterado.parecer;
    const itens = [...itensDoEdital, itemEmDigitacao.trim()].filter(Boolean).join('; ');
    return [fundamentacao.trim(), itens && `Itens do edital: ${itens}`].filter(Boolean);
  });

  emTela(registrado: ParecerEmPreparo): ParecerEmPreparo {
    return this.alterado()?.parecer ?? registrado;
  }

  /** Outra pessoa registrou o parecer depois que esta começou a alterar. */
  registradoMudou(registrado: ParecerEmPreparo): boolean {
    const alterado = this.alterado();
    return this.temMudanca() && alterado !== null && !mesmoParecer(alterado.base, registrado);
  }

  alterar(mudanca: Partial<ParecerEmPreparo>, registrado: ParecerEmPreparo): void {
    const atual = this.emTela(registrado);
    const parecer = { ...atual, ...mudanca };
    if (mesmoParecer(atual, parecer)) return;
    this.alterado.set({ parecer, base: this.alterado()?.base ?? registrado });
  }

  descartar(): void {
    this.alterado.set(null);
  }
}
