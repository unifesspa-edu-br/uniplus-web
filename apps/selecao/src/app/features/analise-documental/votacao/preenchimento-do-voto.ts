import { Injectable, computed, inject, signal } from '@angular/core';
import {
  type ItemDeConferenciaDto,
  type PedidoDeVotoDto,
  type SentidoDoMotivoCodigo,
  type VotacaoDto,
  type VotoDto,
  SituacaoDaVotacaoCodigo,
} from '@uniplus/shared-data/selecao';

import type { RespostasDaConferencia } from '../cadastro/conferencia';
import { TAMANHO_MAXIMO_DO_TEXTO } from '../../comum-das-bancas/regras-do-parecer';
import { LeituraDaVotacao } from './leitura-da-votacao';
import type { ErrosDoVoto } from './recusas-da-votacao';

export interface VotoEmPreparo {
  readonly sentido: SentidoDoMotivoCodigo | '';
  readonly marcacoes: RespostasDaConferencia;
  readonly observacao: string;
}

interface VotoAlterado {
  readonly voto: VotoEmPreparo;
  /** A votação que estava em tela quando a pessoa começou a alterar. */
  readonly numeroDaVotacao: number;
  /** A observação registrada nesse momento: igual a ela, a pessoa não a escreveu agora. */
  readonly observacaoDeOrigem: string;
}

const SEM_VOTO: VotoEmPreparo = { sentido: '', marcacoes: {}, observacao: '' };

function doVotoRegistrado(voto: VotoDto | null | undefined): VotoEmPreparo {
  if (!voto) return SEM_VOTO;
  const marcadas = voto.marcacoes.map(({ chave, resposta }) => [chave, resposta] as const);
  return {
    sentido: voto.sentido.codigo,
    marcacoes: Object.fromEntries(marcadas),
    observacao: voto.observacao,
  };
}

function mesmoVoto(a: VotoEmPreparo, b: VotoEmPreparo): boolean {
  const chaves = Object.keys({ ...a.marcacoes, ...b.marcacoes });
  return (
    a.sentido === b.sentido &&
    a.observacao.trim() === b.observacao.trim() &&
    chaves.every((chave) => a.marcacoes[chave] === b.marcacoes[chave])
  );
}

export function podeVotarAgora(votacao: VotacaoDto | null): boolean {
  return (
    votacao?.situacao.codigo === SituacaoDaVotacaoCodigo.ABERTA &&
    votacao.minhaParticipacao.podeVotar
  );
}

/** A observação acompanha todo voto; vai sem os espaços das pontas. */
function erroDaObservacao(observacao: string): string {
  const { length } = observacao.trim();
  if (length === 0) return 'Informe a observação do voto.';
  return length > TAMANHO_MAXIMO_DO_TEXTO
    ? `A observação pode ter no máximo ${TAMANHO_MAXIMO_DO_TEXTO.toLocaleString('pt-BR')} caracteres.`
    : '';
}

/** Todos os problemas juntos, para a pessoa resolver de uma vez. */
export function problemasDoVoto(
  voto: VotoEmPreparo,
  itens: readonly ItemDeConferenciaDto[],
): ErrosDoVoto {
  const semMarcacao = itens.filter((item) => !voto.marcacoes[item.chave]);
  return {
    sentido: voto.sentido ? '' : 'Escolha o sentido do voto.',
    observacao: erroDaObservacao(voto.observacao),
    marcacoes: Object.fromEntries(semMarcacao.map((item) => [item.chave, 'Marque este item.'])),
  };
}

function temProblema({ sentido, observacao, marcacoes }: ErrosDoVoto): boolean {
  return Boolean(sentido || observacao) || Object.keys(marcacoes).length > 0;
}

function marcacoesDoPedido(
  respostas: RespostasDaConferencia,
  itens: readonly ItemDeConferenciaDto[],
): PedidoDeVotoDto['marcacoes'] {
  return itens.flatMap(({ chave }) => {
    const resposta = respostas[chave];
    return resposta ? [{ chave, resposta }] : [];
  });
}

/** O corpo do envio; nulo enquanto há problema no preenchimento. */
export function pedidoDoVoto(
  voto: VotoEmPreparo,
  itens: readonly ItemDeConferenciaDto[],
  numeroDaVotacao: number,
): PedidoDeVotoDto | null {
  if (!voto.sentido || temProblema(problemasDoVoto(voto, itens))) return null;
  return {
    numeroDaVotacao,
    sentido: voto.sentido,
    marcacoes: marcacoesDoPedido(voto.marcacoes, itens),
    observacao: voto.observacao.trim(),
  };
}

/**
 * O voto em tela. Segue o que está registrado enquanto a pessoa não altera nada; alterado, é
 * conservado mesmo que a votação mude, e nada é reenviado sem ela.
 */
@Injectable()
export class PreenchimentoDoVoto {
  private readonly leitura = inject(LeituraDaVotacao);
  private readonly alterado = signal<VotoAlterado | null>(null);
  /** O que ficou para copiar depois de o cadastro sair da tela. */
  private readonly paraCopiar = signal<string | null>(null);
  /** O que estava em tela no último envio. */
  private enviado: VotoEmPreparo | null = null;
  private readonly registrado = computed(() =>
    doVotoRegistrado(this.leitura.votacao()?.minhaParticipacao.meuVoto),
  );
  readonly voto = computed(() => this.alterado()?.voto ?? this.registrado());
  readonly temMudanca = computed(() => {
    const alterado = this.alterado();
    return alterado !== null && !mesmoVoto(alterado.voto, this.registrado());
  });
  /** O preenchido difere do registrado e ainda se pode enviar. */
  readonly porEnviar = computed(() => this.temMudanca() && podeVotarAgora(this.leitura.votacao()));
  readonly votacaoMudou = computed(() => {
    const emTela = this.leitura.votacao()?.numeroDaVotacao;
    const alteradoNa = this.alterado()?.numeroDaVotacao;
    if (!this.temMudanca() || alteradoNa === undefined || emTela === undefined) return false;
    return alteradoNa !== emTela;
  });
  /** O que a pessoa escreveu e só existe na tela. */
  readonly observacaoNaoEnviada = computed(() => this.paraCopiar() ?? this.observacaoEscrita());

  alterar(mudanca: Partial<VotoEmPreparo>): void {
    const {
      numeroDaVotacao = this.leitura.votacao()?.numeroDaVotacao,
      observacaoDeOrigem = this.registrado().observacao,
    } = this.alterado() ?? {};
    if (numeroDaVotacao === undefined) return;
    const voto = { ...this.voto(), ...mudanca };
    this.alterado.set({ voto, numeroDaVotacao, observacaoDeOrigem });
  }

  /** O que está em tela vai no envio e, daí em diante, nenhuma releitura escreve nos campos. */
  marcarEnvio(): void {
    const numeroDaVotacao = this.leitura.votacao()?.numeroDaVotacao;
    if (numeroDaVotacao === undefined) return;
    const { observacaoDeOrigem = this.registrado().observacao } = this.alterado() ?? {};
    this.enviado = this.voto();
    this.alterado.set({ voto: this.enviado, numeroDaVotacao, observacaoDeOrigem });
  }

  /**
   * A consulta mostrou o envio gravado: o enviado passa a ser o ponto de partida, sem mudar o que
   * está em tela. `true` quando a pessoa mudou algo depois do envio.
   */
  confirmarPelaConsulta(): boolean {
    const alterado = this.alterado();
    if (!alterado || !this.enviado) return false;
    const observacaoDeOrigem = this.enviado.observacao.trim();
    this.alterado.set({ ...alterado, observacaoDeOrigem });
    return !mesmoVoto(alterado.voto, this.enviado);
  }

  descartar(): void {
    this.enviado = null;
    this.alterado.set(null);
    this.paraCopiar.set(null);
  }

  /** O acesso ao cadastro terminou: fica só a observação que a pessoa escreveu. */
  descartarOsDados(): void {
    const observacao = this.observacaoNaoEnviada();
    this.descartar();
    this.paraCopiar.set(observacao);
  }

  private observacaoEscrita(): string {
    const alterado = this.alterado();
    if (!alterado || !this.temMudanca()) return '';
    const escrita = alterado.voto.observacao.trim();
    const semNovidade = [alterado.observacaoDeOrigem, this.registrado().observacao];
    return semNovidade.includes(escrita) ? '' : escrita;
  }
}
