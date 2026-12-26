import {
  SituacaoDoCadastroCodigo,
  type CadastroDaBancaDto,
  type ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';

import { impedimentoParaAssumir } from './regras-para-assumir';
import { podeConduzir, type TrabalhoDaBanca } from './trabalho-da-banca';
import { situacaoNaLista } from './votacao/textos-da-votacao';

export interface LinhaDoCadastro {
  readonly avaliacaoId: string;
  /** A pessoa candidata, pelo número da inscrição e pelo nome de exibição. */
  readonly identificacao: string;
  readonly modalidade: string;
  readonly chamada: number | string;
  readonly situacao: string;
  readonly disponivel: boolean;
  readonly marcavel: boolean;
  /** Quem está com o cadastro o abre; quem conduz a banca, ou vota nela, abre qualquer um. */
  readonly podeAbrir: boolean;
  /** Como o botão e as mensagens citam o cadastro: a pessoa, a modalidade e a chamada. */
  readonly descricao: string;
  readonly modalidadeEChamada: string;
  readonly nomeDoBotao: string;
  readonly impedimento: string | null;
}

export const NOME_NAO_DISPONIVEL = 'nome não disponível';

export interface LeituraDaLinha {
  readonly resumo: ResumoDosCadastrosDaBancaDto | null;
  readonly agora: Date;
  readonly trabalho: TrabalhoDaBanca;
}

/** O cadastro concluído não se atribui nem se redistribui. */
export function ehMarcavel(cadastro: CadastroDaBancaDto): boolean {
  return cadastro.situacao !== SituacaoDoCadastroCodigo.CONCLUIDA;
}

export function linhaDoCadastro(
  cadastro: CadastroDaBancaDto,
  leitura: LeituraDaLinha,
): LinhaDoCadastro {
  const disponivel = cadastro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL;
  return {
    ...textosDoCadastro(cadastro),
    disponivel,
    marcavel: ehMarcavel(cadastro),
    podeAbrir: podeAbrirOCadastro(cadastro, leitura),
    impedimento: disponivel ? impedimentoParaAssumir(cadastro.chamada.id, leitura) : null,
  };
}

/** Onde o cadastro se assume, só o abrem quem está com ele e quem conduz a banca. */
function podeAbrirOCadastro(
  { atribuidaAMim }: CadastroDaBancaDto,
  { trabalho, resumo }: LeituraDaLinha,
): boolean {
  return !trabalho.seAssume || atribuidaAMim || podeConduzir(trabalho, resumo);
}

function textosDoCadastro(cadastro: CadastroDaBancaDto) {
  const { avaliacaoId, modalidade, chamada } = cadastro;
  return {
    ...citacoesDoCadastro(cadastro),
    avaliacaoId,
    modalidade: modalidade.nome,
    chamada: chamada.numero ?? 'Não informada',
    situacao: situacaoEmTexto(cadastro),
  };
}

/** Como as mensagens e o botão citam o cadastro, na lista e na página dele. */
export function citacoesDoCadastro(
  cadastro: Pick<CadastroDaBancaDto, 'numeroInscricao' | 'nome' | 'modalidade' | 'chamada'>,
) {
  const { numeroInscricao, modalidade, chamada } = cadastro;
  const nome = cadastro.nome ?? NOME_NAO_DISPONIVEL;
  const daChamada = chamada.numero === undefined ? '' : `, chamada ${chamada.numero}`;
  const modalidadeEChamada = `${modalidade.nome}${daChamada}`;
  const descricao = `inscrição ${numeroInscricao}, ${nome}, ${modalidadeEChamada}`;
  return {
    identificacao: `Inscrição ${numeroInscricao}, ${nome}`,
    descricao,
    modalidadeEChamada,
    nomeDoBotao: `Assumir o cadastro da ${descricao}`,
  };
}

function situacaoEmTexto(cadastro: CadastroDaBancaDto): string {
  if (cadastro.votacao) return situacaoNaLista(cadastro.votacao);
  if (cadastro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL) return 'Disponível';
  const concluido = cadastro.situacao === SituacaoDoCadastroCodigo.CONCLUIDA;
  const situacao = concluido ? 'Concluído' : 'Em análise';
  if (cadastro.atribuidaAMim) return `${situacao}, com você`;
  if (!cadastro.atribuidaA) return situacao;
  return `${situacao}, com ${cadastro.atribuidaA.nome ?? 'pessoa sem nome informado'}`;
}
