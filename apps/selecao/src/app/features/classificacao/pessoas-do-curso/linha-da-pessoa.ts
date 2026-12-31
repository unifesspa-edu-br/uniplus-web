import type {
  EliminacaoNaEdicaoDto,
  ModalidadeDaPessoaNoCalculoDto,
  PessoaDoCalculoDto,
  VagaDaPessoaNoCalculoDto,
} from '@uniplus/shared-data/selecao';
import { codigoComNome, formatarNumeroPtBr } from '@uniplus/shared-utils';

const CASAS_DA_NOTA = 4;

/** O que a tabela escreve de uma pessoa; `null` quando não há o que escrever na célula. */
export interface LinhaDaPessoa {
  readonly id: string;
  readonly posicao: string;
  readonly empate: string | null;
  readonly numeroInscricao: string;
  readonly nome: string | null;
  readonly nota: string;
  readonly notaSemAcrescimo: string | null;
  readonly opcao: string;
  readonly situacao: string;
  readonly eliminacoes: readonly string[];
  readonly modalidades: readonly string[];
  readonly vaga: string | null;
  readonly colocacoes: readonly string[];
  readonly desempate: readonly string[];
}

export const nota = (valor: number | null): string =>
  valor === null ? 'Sem nota' : formatarNumeroPtBr(valor, CASAS_DA_NOTA);

const modalidade = ({ codigo, nome }: ModalidadeDaPessoaNoCalculoDto): string =>
  codigoComNome(codigo, nome);

function vagaOcupada({
  modalidadeDaVaga,
  modalidadeUtilizada,
  remanejada,
}: VagaDaPessoaNoCalculoDto) {
  const vaga = modalidade(modalidadeDaVaga);
  if (!remanejada) return vaga;
  return `${vaga} (vaga remanejada, ocupada por ${modalidade(modalidadeUtilizada)})`;
}

export function eliminacao({ edicao, causas, zeroPorAusencia }: EliminacaoNaEdicaoDto): string {
  const motivos = causas.map(({ descricao }) => descricao).join('; ');
  const origem = zeroPorAusencia ? '. O zero da Redação vem da ausência na prova' : '';
  return `ENEM ${edicao}: ${motivos}${origem}`;
}

/** Com a modalidade escolhida, a coluna mostra só a colocação nela. */
function colocacoesNaEspera(pessoa: PessoaDoCalculoDto, escolhida: string | null) {
  const colocacoes = pessoa.colocacoesNaListaDeEspera ?? [];
  if (escolhida === null) {
    return colocacoes.map((c) => `${c.colocacao}º em ${c.modalidade.codigo}`);
  }
  return colocacoes.filter((c) => c.modalidade.codigo === escolhida).map((c) => `${c.colocacao}º`);
}

type CriterioDeDesempate = Pick<NonNullable<PessoaDoCalculoDto['desempate']>, 'rotulo' | 'area'>;

export function desempates({
  desempate,
}: {
  readonly desempate?: CriterioDeDesempate | null;
}): readonly string[] {
  if (!desempate) return [];
  const area = desempate.area ? ` (${desempate.area.rotulo})` : '';
  return [`${desempate.rotulo}${area}`];
}

/** Sem a situação, que exige permissão própria, a linha diz só se houve eliminação. */
function situacaoDaPessoa({ situacao, eliminada }: PessoaDoCalculoDto): string {
  if (situacao) return situacao.rotulo;
  return `Eliminação: ${eliminada ? 'sim' : 'não'}`;
}

export function notasDa({
  notaFinal,
  notaSemAcrescimo,
  acrescimoAplicado,
}: Pick<PessoaDoCalculoDto, 'notaFinal' | 'notaSemAcrescimo' | 'acrescimoAplicado'>) {
  const semAcrescimo = acrescimoAplicado && notaSemAcrescimo !== null ? notaSemAcrescimo : null;
  return {
    nota: nota(notaFinal),
    notaSemAcrescimo: semAcrescimo === null ? null : nota(semAcrescimo),
  };
}

export function colocacaoDa({
  posicao,
  empateSemCriterio,
}: Pick<PessoaDoCalculoDto, 'posicao' | 'empateSemCriterio'>) {
  return {
    posicao: posicao === null ? 'Sem posição' : `${posicao}º`,
    empate: empateSemCriterio === null ? null : `Empate sem critério nº ${empateSemCriterio}`,
  };
}

function identificacaoDa(pessoa: PessoaDoCalculoDto) {
  const { inscricaoId, numeroInscricao, nome, opcao } = pessoa;
  return {
    id: inscricaoId,
    ...colocacaoDa(pessoa),
    numeroInscricao: numeroInscricao ?? 'Sem número',
    nome: nome ?? null,
    opcao: `${opcao}ª`,
  };
}

export function linhaDaPessoa(
  pessoa: PessoaDoCalculoDto,
  modalidadeEscolhida: string | null,
): LinhaDaPessoa {
  return {
    ...identificacaoDa(pessoa),
    ...notasDa(pessoa),
    situacao: situacaoDaPessoa(pessoa),
    eliminacoes: pessoa.causasDaEliminacao.map(eliminacao),
    modalidades: (pessoa.modalidades ?? []).map(modalidade),
    vaga: pessoa.vaga ? vagaOcupada(pessoa.vaga) : null,
    colocacoes: colocacoesNaEspera(pessoa, modalidadeEscolhida),
    desempate: desempates(pessoa),
  };
}
