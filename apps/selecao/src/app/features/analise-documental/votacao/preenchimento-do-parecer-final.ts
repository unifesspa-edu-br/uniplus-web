import { Injectable, computed, inject, signal } from '@angular/core';
import {
  type ParecerVigenteDto,
  type PedidoDeParecerDaVotacaoDto,
  SentidoDoMotivoCodigo,
  type VotacaoDto,
} from '@uniplus/shared-data/selecao';

import { erroDaJustificativa } from '../../comum-das-bancas/justificativa';
import {
  TAMANHO_MAXIMO_DO_TEXTO,
  erroDoMotivo,
  erroDosItens,
} from '../../comum-das-bancas/regras-do-parecer';
import { LeituraDaVotacao } from './leitura-da-votacao';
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
  /** A votação que estava em tela nesse momento. */
  readonly numeroDaVotacao: number | undefined;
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

function mesmaFundamentacao(a: ParecerEmPreparo, b: ParecerEmPreparo): boolean {
  return a.fundamentacao.trim() === b.fundamentacao.trim();
}

function mesmosItens(a: ParecerEmPreparo, b: ParecerEmPreparo): boolean {
  return (
    a.itemEmDigitacao.trim() === b.itemEmDigitacao.trim() &&
    a.itensDoEdital.join('\n') === b.itensDoEdital.join('\n')
  );
}

function mesmoParecer(a: ParecerEmPreparo, b: ParecerEmPreparo): boolean {
  return a.motivoId === b.motivoId && mesmaFundamentacao(a, b) && mesmosItens(a, b);
}

/** Só o que difere do registrado, um por linha: o resto a pessoa não escreveu. */
function escritoPelaPessoa({ parecer, base }: ParecerAlterado): readonly string[] {
  const fundamentacao = mesmaFundamentacao(parecer, base) ? '' : parecer.fundamentacao.trim();
  const informados = [...parecer.itensDoEdital, parecer.itemEmDigitacao.trim()].filter(Boolean);
  const itens = mesmosItens(parecer, base) ? '' : informados.join('; ');
  return [fundamentacao, itens && `Itens do edital: ${itens}`].filter(Boolean);
}

export function podeRegistrarAgora(votacao: VotacaoDto | null): boolean {
  return Boolean(votacao?.apuracao && votacao.minhaParticipacao.podeRegistrarParecer);
}

/** O edital só é citado no parecer desfavorável: no favorável, a API recusa os itens. */
export function levaItensDoEdital(votacao: VotacaoDto | null): boolean {
  return votacao?.apuracao?.sentido.codigo === SentidoDoMotivoCodigo.DESFAVORAVEL;
}

interface ReferenciasDoParecer {
  /** Os motivos do sentido apurado. */
  readonly motivos: ReadonlySet<string>;
  readonly itemRecusado: boolean;
}

/** Todos os problemas juntos, para a pessoa resolver de uma vez. */
export function problemasDoParecer(
  parecer: ParecerEmPreparo,
  { motivos, itemRecusado }: ReferenciasDoParecer,
): ErrosDoParecerFinal {
  return {
    motivoId: erroDoMotivo(parecer.motivoId, motivos),
    fundamentacao: erroDaJustificativa(parecer.fundamentacao, TAMANHO_MAXIMO_DO_TEXTO),
    itensDoEdital: erroDosItens(itemRecusado),
  };
}

/**
 * Os itens vão vazios quando o campo não está em tela: um parecer desfavorável devolvido pode dar
 * lugar a uma votação favorável.
 */
export function pedidoDoParecer(
  parecer: ParecerEmPreparo,
  votacao: VotacaoDto,
): PedidoDeParecerDaVotacaoDto {
  const { motivoId, fundamentacao } = parecer;
  return {
    numeroDaVotacao: votacao.numeroDaVotacao,
    motivoId,
    fundamentacao: fundamentacao.trim(),
    itensDoEdital: levaItensDoEdital(votacao) ? parecer.itensDoEdital : [],
  };
}

/**
 * O parecer final em tela. Segue o registrado enquanto a pessoa não altera nada; alterado, é
 * conservado mesmo que o registrado mude, e nada é reenviado sem ela.
 */
@Injectable()
export class PreenchimentoDoParecerFinal {
  private readonly leitura = inject(LeituraDaVotacao);
  private readonly alterado = signal<ParecerAlterado | null>(null);
  /** O que ficou para copiar depois de o cadastro sair da tela. */
  private readonly paraCopiar = signal<readonly string[] | null>(null);
  /** O que estava em tela no último envio. */
  private enviado: ParecerEmPreparo | null = null;
  readonly temMudanca = computed(() => {
    const alterado = this.alterado();
    return alterado !== null && !mesmoParecer(alterado.parecer, alterado.base);
  });
  /** O texto e os itens que só existem na tela, um por linha. */
  readonly escrito = computed<readonly string[]>(() => {
    const alterado = this.alterado();
    return this.paraCopiar() ?? (alterado ? escritoPelaPessoa(alterado) : []);
  });

  /** A devolução seguida de nova decisão deixa o escrito diante de outra votação. */
  readonly votacaoMudou = computed(() => {
    const emTela = this.leitura.votacao()?.numeroDaVotacao;
    const alteradoNa = this.alterado()?.numeroDaVotacao;
    if (!this.temMudanca() || alteradoNa === undefined || emTela === undefined) return false;
    return alteradoNa !== emTela;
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
    const { base = registrado, numeroDaVotacao = this.leitura.votacao()?.numeroDaVotacao } =
      this.alterado() ?? {};
    this.alterado.set({ parecer, base, numeroDaVotacao });
  }

  /** O que está em tela vai no envio e, daí em diante, nenhuma releitura escreve nos campos. */
  marcarEnvio(registrado: ParecerEmPreparo): void {
    const { base = registrado } = this.alterado() ?? {};
    const numeroDaVotacao = this.leitura.votacao()?.numeroDaVotacao;
    this.enviado = this.emTela(registrado);
    this.alterado.set({ parecer: this.enviado, base, numeroDaVotacao });
  }

  /**
   * A consulta mostrou o envio gravado: o enviado passa a ser o ponto de partida, sem mudar o que
   * está em tela. `true` quando a pessoa mudou algo depois do envio.
   */
  confirmarPelaConsulta(): boolean {
    const alterado = this.alterado();
    if (!alterado || !this.enviado) return false;
    // O que ainda estava em digitação não foi enviado e segue por enviar.
    const base = { ...this.enviado, itemEmDigitacao: '' };
    this.alterado.set({ ...alterado, base });
    return !mesmoParecer(alterado.parecer, this.enviado);
  }

  descartar(): void {
    this.enviado = null;
    this.alterado.set(null);
    this.paraCopiar.set(null);
  }

  /** O acesso ao cadastro terminou: fica só o que a pessoa escreveu. */
  descartarOsDados(): void {
    const escrito = this.escrito();
    this.descartar();
    this.paraCopiar.set(escrito);
  }
}
