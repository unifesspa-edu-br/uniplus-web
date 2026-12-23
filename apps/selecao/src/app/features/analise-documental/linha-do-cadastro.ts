import {
  SituacaoDoCadastroCodigo,
  type CadastroDaBancaDto,
  type ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';

import { impedimentoParaAssumir } from './regras-para-assumir';
import type { TrabalhoDaBanca } from './trabalho-da-banca';

export interface LinhaDoCadastro {
  readonly avaliacaoId: string;
  readonly identificacao: string;
  readonly modalidade: string;
  readonly chamada: number | string;
  readonly situacao: string;
  readonly disponivel: boolean;
  readonly reenvioParaRever: boolean;
  readonly marcavel: boolean;
  /** Quem está com o cadastro o abre; quem conduz a banca abre qualquer um. */
  readonly podeAbrir: boolean;
  /** Como o botão e as mensagens citam o cadastro: a posição na página o distingue dos iguais. */
  readonly descricao: string;
  readonly nomeDoBotao: string;
  readonly impedimento: string | null;
}

export interface LeituraDaLinha {
  readonly resumo: ResumoDosCadastrosDaBancaDto | null;
  readonly agora: Date;
  readonly trabalho: TrabalhoDaBanca;
}

/** O cadastro concluído não se atribui nem se redistribui sem antes ser devolvido. */
export function ehMarcavel(cadastro: CadastroDaBancaDto): boolean {
  return cadastro.situacao !== SituacaoDoCadastroCodigo.CONCLUIDA;
}

export function linhaDoCadastro(
  cadastro: CadastroDaBancaDto,
  posicao: number,
  leitura: LeituraDaLinha,
): LinhaDoCadastro {
  const disponivel = cadastro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL;
  return {
    ...textosDoCadastro(cadastro, posicao, leitura.trabalho),
    disponivel,
    reenvioParaRever: cadastro.temReenvioParaRever === true,
    marcavel: ehMarcavel(cadastro),
    podeAbrir: cadastro.atribuidaAMim || podeConduzir(leitura),
    impedimento: disponivel ? impedimentoParaAssumir(cadastro.chamada.id, leitura) : null,
  };
}

export function podeConduzir({ trabalho, resumo }: Omit<LeituraDaLinha, 'agora'>): boolean {
  return trabalho.distribui && resumo?.podeConduzir === true;
}

function textosDoCadastro(
  cadastro: CadastroDaBancaDto,
  posicao: number,
  trabalho: TrabalhoDaBanca,
) {
  const { avaliacaoId, modalidade, chamada } = cadastro;
  return {
    avaliacaoId,
    modalidade: modalidade.nome,
    chamada: chamada.numero ?? 'Não informada',
    situacao: situacaoEmTexto(cadastro, trabalho),
    ...nomesDaLinha(cadastro, posicao),
  };
}

function nomesDaLinha({ modalidade, chamada }: CadastroDaBancaDto, posicao: number) {
  const daChamada = chamada.numero === undefined ? '' : `, chamada ${chamada.numero}`;
  const descricao = `linha ${posicao}, ${modalidade.nome}${daChamada}`;
  return {
    identificacao: `Linha ${posicao}`,
    descricao,
    nomeDoBotao: `Assumir o cadastro da ${descricao}`,
  };
}

function situacaoEmTexto(cadastro: CadastroDaBancaDto, trabalho: TrabalhoDaBanca): string {
  if (cadastro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL) return 'Disponível';
  const concluido = cadastro.situacao === SituacaoDoCadastroCodigo.CONCLUIDA;
  const situacao = concluido ? 'Concluído' : trabalho.rotuloEmAndamento;
  if (cadastro.atribuidaAMim) return `${situacao}, com você`;
  if (!cadastro.atribuidaA) return situacao;
  return `${situacao}, com ${cadastro.atribuidaA.nome ?? 'pessoa sem nome informado'}`;
}
