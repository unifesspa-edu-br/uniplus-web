import { MOTIVO_DA_PROTECAO_PENDENTE } from '@uniplus/shared-inscricao/formulario';
import type { UiComboboxGroup } from '@uniplus/shared-ui/components';
import type { DocumentoDefinicao, DocumentoGrupo } from '../../../processo-seletivo.models';

export function opcoesDeDocumentosDaFase(
  grupos: readonly DocumentoGrupo[],
  indisponiveis: ReadonlySet<string>,
  aguardandoProtecao: ReadonlySet<string>,
): readonly UiComboboxGroup[] {
  return grupos
    .map((grupo) => ({
      label: grupo.label,
      options: grupo.docs
        .filter((documento) => !indisponiveis.has(documento.id))
        .map((documento) => opcaoDoDocumento(documento, aguardandoProtecao)),
    }))
    .filter((grupo) => grupo.options.length > 0);
}

function opcaoDoDocumento(documento: DocumentoDefinicao, aguardandoProtecao: ReadonlySet<string>) {
  return aguardandoProtecao.has(documento.id)
    ? {
        value: documento.id,
        label: `${documento.nome} — ${MOTIVO_DA_PROTECAO_PENDENTE}`,
        disabled: true,
      }
    : { value: documento.id, label: documento.nome };
}
