import {
  SituacaoDoCadastroCodigo,
  type CadastroDaBancaDto,
  type ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';

import { impedimentoParaAssumir } from './regras-para-assumir';

export interface LinhaDoCadastro {
  readonly avaliacaoId: string;
  readonly identificacao: string;
  readonly modalidade: string;
  readonly chamada: number;
  readonly situacao: string;
  readonly disponivel: boolean;
  /** Como as mensagens citam o cadastro; o número da inscrição entra só quando vem. */
  readonly descricao: string;
  readonly nomeDoBotao: string;
  readonly impedimento: string | null;
}

export interface LeituraDaLinha {
  readonly resumo: ResumoDosCadastrosDaBancaDto | null;
  readonly agora: Date;
}

export function linhaDoCadastro(
  cadastro: CadastroDaBancaDto,
  posicao: number,
  leitura: LeituraDaLinha,
): LinhaDoCadastro {
  const disponivel = cadastro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL;
  return {
    ...textosDoCadastro(cadastro, posicao),
    disponivel,
    impedimento: disponivel ? impedimentoParaAssumir(cadastro.chamada.id, leitura) : null,
  };
}

function textosDoCadastro(cadastro: CadastroDaBancaDto, posicao: number) {
  const { avaliacaoId, numeroInscricao, modalidade, chamada } = cadastro;
  return {
    avaliacaoId,
    identificacao: numeroInscricao ?? `Linha ${posicao}`,
    modalidade: modalidade.nome,
    chamada: chamada.numero,
    situacao: situacaoEmTexto(cadastro),
    descricao: descricaoDoCadastro(cadastro),
    nomeDoBotao: nomeDoBotao(cadastro, posicao),
  };
}

function descricaoDoCadastro({ modalidade, chamada, numeroInscricao }: CadastroDaBancaDto): string {
  const inscricao = numeroInscricao ? `, inscrição ${numeroInscricao}` : '';
  return `${modalidade.nome}, chamada ${chamada.numero}${inscricao}`;
}

function nomeDoBotao(cadastro: CadastroDaBancaDto, posicao: number): string {
  return `Assumir o cadastro da linha ${posicao}: ${descricaoDoCadastro(cadastro)}`;
}

function situacaoEmTexto(cadastro: CadastroDaBancaDto): string {
  if (cadastro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL) return 'Disponível';
  if (cadastro.atribuidaAMim) return 'Em análise, com você';
  if (!cadastro.atribuidaA) return 'Em análise';
  return `Em análise, com ${cadastro.atribuidaA.nome ?? 'pessoa sem nome informado'}`;
}
