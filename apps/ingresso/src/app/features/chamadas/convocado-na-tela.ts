import type {
  ConvocadoDaPropostaDto,
  ModalidadeDaPropostaDto,
} from '@uniplus/shared-data/ingresso';

export interface ConvocadoNaTela {
  readonly numeroInscricao: string;
  readonly cpf: string | null;
  readonly nome: string | null;
  readonly nota: string;
  readonly ordem: number | null;
  /** Nulo quando a conta não vê, ou o processo não tem o FADA. */
  readonly fada: string | null;
  readonly concorre: readonly string[];
  readonly convocacao: string;
  /** Só quando a vaga veio de outra modalidade. */
  readonly vagaDeOrigem: string | null;
  readonly convocadoPara: string;
}

const porExtenso = ({ codigo, nome }: ModalidadeDaPropostaDto): string => `${codigo} — ${nome}`;

/** A API manda só os campos que a conta pode ver; o que não veio não aparece. */
export function convocadoNaTela(convocado: ConvocadoDaPropostaDto): ConvocadoNaTela {
  return {
    numeroInscricao: convocado.numeroInscricao ?? '',
    cpf: convocado.cpfMascarado ?? null,
    nome: convocado.nome ?? null,
    nota: convocado.notaFinal?.replace('.', ',') ?? '',
    ordem: convocado.ordemDeClassificacao ?? null,
    fada: fadaDe(convocado.solicitouFada),
    concorre: (convocado.modalidadesConcorridas ?? []).map(porExtenso),
    ...modalidadesDe(convocado),
    convocadoPara: convocado.tipo?.rotulo ?? '',
  };
}

function fadaDe(solicitou: boolean | null | undefined): string | null {
  if (solicitou === null || solicitou === undefined) return null;
  return solicitou ? 'Solicitou' : 'Não solicitou';
}

function modalidadesDe({ modalidadeDaConvocacao, modalidadeDaVaga }: ConvocadoDaPropostaDto) {
  const convocacao = modalidadeDaConvocacao ? porExtenso(modalidadeDaConvocacao) : '';
  const remanejada = modalidadeDaVaga && modalidadeDaVaga.codigo !== modalidadeDaConvocacao?.codigo;
  return { convocacao, vagaDeOrigem: remanejada ? porExtenso(modalidadeDaVaga) : null };
}
