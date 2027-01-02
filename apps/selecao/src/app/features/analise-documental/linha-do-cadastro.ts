import {
  SituacaoDoCadastroCodigo,
  type CadastroDaBancaDto,
  type ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';
import { hojeNoFusoInstitucional } from '@uniplus/shared-utils';

import type { PessoaDasPreAnalises } from './devolucao-da-pre-analise/pessoa-das-pre-analises';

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
  readonly reenvioParaRever: boolean;
  readonly marcavel: boolean;
  /** Quem está com o cadastro o abre; quem conduz a banca, ou vota nela, abre qualquer um. */
  readonly podeAbrir: boolean;
  /** O que o link das pré-análises leva à página delas; nulo quando a linha não o oferece. */
  readonly preAnalises: PessoaDasPreAnalises | null;
  /** Como o botão e as mensagens citam o cadastro: a pessoa, a modalidade e a chamada. */
  readonly descricao: string;
  readonly modalidadeEChamada: string;
  readonly nomeDoBotao: string;
  readonly impedimento: string | null;
  readonly reserva: string | null;
  readonly reservadaAOutraPessoa: boolean;
}

export const NOME_NAO_DISPONIVEL = 'nome não disponível';
export const CADASTRO_DISPONIVEL = 'Disponível';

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
    ...textosDoCadastro(cadastro, leitura.trabalho),
    disponivel,
    reenvioParaRever: cadastro.temReenvioParaRever === true,
    marcavel: ehMarcavel(cadastro),
    podeAbrir: podeAbrirOCadastro(cadastro, leitura),
    preAnalises: preAnalisesDaLinha(cadastro, leitura),
    impedimento: disponivel ? impedimentoParaAssumir(cadastro.chamada.id, leitura) : null,
  };
}

export function textoDaReserva(
  cadastro: Pick<CadastroDaBancaDto, 'reservado' | 'reservadoAMim' | 'reservadoA'>,
): string | null {
  if (cadastro.reservado !== true) return null;
  if (cadastro.reservadoAMim === true) return 'Reservado a você, que fez a pré-análise.';
  const nomes = cadastro.reservadoA
    ?.map((pessoa) => pessoa.nome?.trim())
    .filter(Boolean)
    .join(', ');
  return nomes
    ? `Reservado a ${nomes}, que fez a pré-análise.`
    : 'Reservado a quem fez a pré-análise.';
}

/** Onde o cadastro se assume, só o abrem quem está com ele e quem conduz a banca. */
function podeAbrirOCadastro(
  { atribuidaAMim }: CadastroDaBancaDto,
  { trabalho, resumo }: LeituraDaLinha,
): boolean {
  return !trabalho.seAssume || atribuidaAMim || podeConduzir(trabalho, resumo);
}

/**
 * As pré-análises se devolvem com o envio aberto, quando o cadastro da análise ainda não abre: quem
 * conduz a banca chega a elas pela lista até o dia em que a análise da chamada começa.
 */
function preAnalisesDaLinha(
  cadastro: CadastroDaBancaDto,
  { resumo, agora }: LeituraDaLinha,
): PessoaDasPreAnalises | null {
  if (resumo?.podeConduzir !== true) return null;
  const comecaEm = resumo.chamadas.find(({ id }) => id === cadastro.chamada.id)?.analiseComecaEm;
  if (!comecaEm || comecaEm <= hojeNoFusoInstitucional(agora)) return null;
  const { descricao } = citacoesDoCadastro(cadastro);
  return { avaliacaoId: cadastro.avaliacaoId, descricao };
}

function textosDoCadastro(cadastro: CadastroDaBancaDto, trabalho: TrabalhoDaBanca) {
  const { avaliacaoId, modalidade, chamada } = cadastro;
  const disponivel = cadastro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL;
  return {
    ...citacoesDoCadastro(cadastro),
    avaliacaoId,
    modalidade: modalidade.nome,
    chamada: chamada.numero ?? 'Não informada',
    situacao: situacaoEmTexto(cadastro, trabalho),
    reserva: disponivel ? textoDaReserva(cadastro) : null,
    reservadaAOutraPessoa:
      disponivel && cadastro.reservado === true && cadastro.reservadoAMim !== true,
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

function situacaoEmTexto(cadastro: CadastroDaBancaDto, trabalho: TrabalhoDaBanca): string {
  if (cadastro.votacao) return situacaoNaLista(cadastro.votacao);
  if (cadastro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL) return CADASTRO_DISPONIVEL;
  const concluido = cadastro.situacao === SituacaoDoCadastroCodigo.CONCLUIDA;
  const situacao = concluido ? 'Concluído' : trabalho.rotuloEmAndamento;
  if (cadastro.atribuidaAMim) return `${situacao}, com você`;
  if (!cadastro.atribuidaA) return situacao;
  return `${situacao}, com ${cadastro.atribuidaA.nome ?? 'pessoa sem nome informado'}`;
}
