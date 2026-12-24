import { SituacaoNoCursoCodigo } from '@uniplus/shared-data/selecao';
import type {
  ModalidadeNoCalculo,
  SituacaoNoCursoDoVocabulario,
} from '@uniplus/shared-data/selecao';
import { type UiSelectOption, opcoesDosCodigos } from '@uniplus/shared-ui/components';
import { codigoComNome } from '@uniplus/shared-utils';

export interface FiltrosDasPessoas {
  readonly situacao: string | null;
  readonly modalidade: string | null;
  readonly remanejadas: boolean;
}

/** O que o endereço traz, antes de ser conferido. */
export interface FiltrosDoEndereco {
  readonly situacao?: string;
  readonly modalidade?: string;
  readonly remanejadas?: string;
}

export function filtrosDoEndereco(endereco: FiltrosDoEndereco): FiltrosDasPessoas {
  return {
    situacao: endereco.situacao || null,
    modalidade: endereco.modalidade || null,
    remanejadas: endereco.remanejadas === 'true',
  };
}

/** Sem a permissão sobre a modalidade, a API só aceita filtrar os eliminados. */
export function opcoesDeSituacao(
  situacoes: readonly SituacaoNoCursoDoVocabulario[],
  podeVerModalidade: boolean,
): readonly UiSelectOption[] {
  const aceitas = podeVerModalidade
    ? situacoes
    : situacoes.filter(({ codigo }) => codigo === SituacaoNoCursoCodigo.ELIMINADA);
  return opcoesDosCodigos(aceitas);
}

export function opcoesDeModalidade(
  modalidades: readonly ModalidadeNoCalculo[],
): readonly UiSelectOption[] {
  return modalidades.map(({ codigo, nome }) => ({
    value: codigo,
    label: codigoComNome(codigo, nome),
  }));
}

/** Há filtro no endereço, ainda que a conta não veja o campo dele. */
export function haFiltro({ situacao, modalidade, remanejadas }: FiltrosDasPessoas): boolean {
  return situacao !== null || modalidade !== null || remanejadas;
}

/** O que os campos pedem ao endereço: campo que a conta não pode usar sai junto. */
export function enderecoDosCampos(
  campos: Required<FiltrosDoEndereco>,
  podeVerModalidade: boolean,
): FiltrosDoEndereco {
  const restritos = podeVerModalidade ? campos : { situacao: campos.situacao };
  return {
    situacao: restritos.situacao || undefined,
    modalidade: 'modalidade' in restritos ? restritos.modalidade || undefined : undefined,
    remanejadas: 'remanejadas' in restritos ? restritos.remanejadas || undefined : undefined,
  };
}
