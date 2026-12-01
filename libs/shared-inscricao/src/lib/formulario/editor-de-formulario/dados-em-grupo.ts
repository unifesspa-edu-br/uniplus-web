import { type UiComboboxGroup } from '@uniplus/shared-ui/components';
import { MOTIVO_DA_PROTECAO_PENDENTE } from '../editor-de-condicoes/motivo-da-protecao-pendente';
import { type DadoDoFormulario } from './modelo/tipos';

/**
 * Os dados sob um título só: o catálogo não os classifica, e a busca do campo é pelo nome. O dado
 * cuja proteção de dados ainda não foi aprovada aparece indisponível, com o motivo no rótulo.
 */
export function dadosEmGrupo(dados: readonly DadoDoFormulario[]): readonly UiComboboxGroup[] {
  return [{ label: 'Dados do candidato', options: dados.map(opcaoDoDado) }];
}

function opcaoDoDado(dado: DadoDoFormulario) {
  return dado.protecaoAprovada === false
    ? { value: dado.codigo, label: `${dado.nome} — ${MOTIVO_DA_PROTECAO_PENDENTE}`, disabled: true }
    : { value: dado.codigo, label: dado.nome };
}
