import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { definirPreenchimentoDasVagas } from '../../wizard/documento/edicoes/preenchimento-das-vagas.edicao';
import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';

type Documento = DocumentoDaConfiguracao;
const aplicarNada = (documento: Documento) => documento;

function semReaplicacao(descartado = false) {
  return { descartado, aplicar: aplicarNada };
}

export function reaplicarPreenchimento(
  base: Documento | undefined,
  novaBase: Documento,
  editado: Documento | null,
) {
  const bloco = editado?.preenchimentoDasVagas;
  if (!base || bloco == null || !versoesDiferentes(base.preenchimentoDasVagas, bloco))
    return semReaplicacao();
  if (versoesDiferentes(base.preenchimentoDasVagas, novaBase.preenchimentoDasVagas))
    return semReaplicacao(true);
  return {
    descartado: false,
    aplicar: (documento: Documento) => definirPreenchimentoDasVagas(documento, bloco),
  };
}
