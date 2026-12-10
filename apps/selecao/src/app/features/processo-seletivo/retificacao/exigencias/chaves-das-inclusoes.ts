import type { DocumentoDaConfiguracaoRegraDeComprovacao } from '@uniplus/shared-data/selecao';
import type { RegraDeComprovacao } from '../../wizard/modelos/exigencias.models';

export function identificadoresDasInclusoes(regras: readonly RegraDeComprovacao[]): Set<string> {
  return new Set(
    regras.flatMap((regra) => [
      ...(regra.forma === 'DOCUMENTO' && regra.documento ? [regra.identificadorNoRascunho] : []),
      ...identificadoresDasInclusoes(regra.itens ?? []),
    ]),
  );
}

export function chavesDasInclusoes(
  regras: readonly RegraDeComprovacao[],
  convertidas: readonly DocumentoDaConfiguracaoRegraDeComprovacao[],
): ReadonlyMap<string, string> {
  const chaves = new Map<string, string>();
  regras.forEach((regra, indice) => registrarChaves(chaves, regra, convertidas[indice]));
  return chaves;
}

function registrarChaves(
  chaves: Map<string, string>,
  regra: RegraDeComprovacao,
  convertida: DocumentoDaConfiguracaoRegraDeComprovacao | undefined,
): void {
  if (!convertida) return;
  if (regra.forma === 'DOCUMENTO' && regra.documento && convertida.exigenciaChave)
    chaves.set(regra.identificadorNoRascunho, convertida.exigenciaChave);
  chavesDasInclusoes(regra.itens ?? [], convertida.itens ?? []).forEach((chave, identificador) =>
    chaves.set(identificador, chave),
  );
}
