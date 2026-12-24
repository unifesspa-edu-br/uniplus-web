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
  readonly chamada: number | string;
  readonly situacao: string;
  readonly disponivel: boolean;
  /**
   * Como o botão e o aviso de envio sem confirmação citam o cadastro: a posição na página o
   * distingue dos iguais.
   */
  readonly descricao: string;
  /** Como a confirmação o cita: a releitura que vem com ela muda as posições. */
  readonly modalidadeEChamada: string;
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
  const { avaliacaoId, modalidade, chamada } = cadastro;
  return {
    ...citacoesDoCadastro(cadastro, posicao),
    avaliacaoId,
    identificacao: `Linha ${posicao}`,
    modalidade: modalidade.nome,
    chamada: chamada.numero ?? 'Não informada',
    situacao: situacaoEmTexto(cadastro),
  };
}

function citacoesDoCadastro({ modalidade, chamada }: CadastroDaBancaDto, posicao: number) {
  const daChamada = chamada.numero === undefined ? '' : `, chamada ${chamada.numero}`;
  const modalidadeEChamada = `${modalidade.nome}${daChamada}`;
  const descricao = `linha ${posicao}, ${modalidadeEChamada}`;
  return { descricao, modalidadeEChamada, nomeDoBotao: `Assumir o cadastro da ${descricao}` };
}

function situacaoEmTexto(cadastro: CadastroDaBancaDto): string {
  if (cadastro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL) return 'Disponível';
  if (cadastro.atribuidaAMim) return 'Em análise, com você';
  if (!cadastro.atribuidaA) return 'Em análise';
  return `Em análise, com ${cadastro.atribuidaA.nome ?? 'pessoa sem nome informado'}`;
}
