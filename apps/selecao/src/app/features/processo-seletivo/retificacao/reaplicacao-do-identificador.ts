import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { definirIdentificadorLegivel } from '../wizard/documento/edicoes/identificacao.edicao';

export function reaplicarIdentificador(
  atual: DocumentoDaConfiguracao,
  anterior: DocumentoDaConfiguracao | undefined,
  editado: DocumentoDaConfiguracao | null,
): DocumentoDaConfiguracao {
  const valor = editado?.identificacao?.identificadorLegivel;
  if (
    !valor ||
    anterior?.identificacao?.identificadorLegivel ||
    atual.identificacao?.identificadorLegivel
  )
    return atual;
  return definirIdentificadorLegivel(atual, valor);
}

export function identificadorSubstituido(
  anterior: DocumentoDaConfiguracao | undefined,
  atual: DocumentoDaConfiguracao,
  editado: DocumentoDaConfiguracao | null,
): { identificadorDescartado?: string } {
  const valor = editado?.identificacao?.identificadorLegivel;
  const publicado = atual.identificacao?.identificadorLegivel;
  return !anterior?.identificacao?.identificadorLegivel && valor && publicado && valor !== publicado
    ? { identificadorDescartado: valor }
    : {};
}
