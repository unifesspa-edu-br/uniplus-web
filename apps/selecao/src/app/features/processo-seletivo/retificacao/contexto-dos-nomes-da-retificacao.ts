import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoExigencia,
} from '@uniplus/shared-data/selecao';
import { fasesDaRetificacao } from './fases-da-retificacao';
import { acrescentarExigenciasAoContexto } from './exigencias/nome-da-exigencia';

export function contextoDosNomes(
  base: DocumentoDaConfiguracao | undefined,
  editado: DocumentoDaConfiguracao | null,
  anteriores: readonly DocumentoDaConfiguracaoExigencia[],
) {
  return acrescentarExigenciasAoContexto(
    { fases: fasesDaRetificacao(base, editado), exigencias: exigenciasDe(base) },
    [...exigenciasDe(editado), ...anteriores],
  );
}

function exigenciasDe(documento: DocumentoDaConfiguracao | null | undefined) {
  return documento?.documentosExigidos?.exigencias ?? [];
}
