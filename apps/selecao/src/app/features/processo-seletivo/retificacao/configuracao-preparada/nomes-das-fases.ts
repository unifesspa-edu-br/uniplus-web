import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { SEM_NOME_NO_CATALOGO } from '../nome-da-fase';

/** O nome de cada tipo de fase, por código. O nome da versão publicada vale mais que o do cadastro. */
export function nomesDosTiposDeFase(
  cadastro: readonly TipoFaseDto[],
  publicado: DocumentoDaConfiguracao | undefined,
): ReadonlyMap<string, string> {
  const nomes = new Map(cadastro.map((tipo) => [tipo.codigo, tipo.nome]));
  for (const { tipoFaseCodigo, tipoFaseNome } of publicado?.cronograma?.fases ?? [])
    if (tipoFaseNome?.trim()) nomes.set(tipoFaseCodigo, tipoFaseNome);
  return nomes;
}

/** O arquivo identifica o tipo da fase só pelo código: esta cópia, usada para mostrar, traz o nome. */
export function comNomesDasFases(
  documento: DocumentoDaConfiguracao,
  nomes: ReadonlyMap<string, string>,
): DocumentoDaConfiguracao {
  const fases = documento.cronograma?.fases ?? [];
  if (fases.every((fase) => fase.tipoFaseNome?.trim())) return documento;
  const fasesComNome = fases.map((fase) => ({
    ...fase,
    tipoFaseNome:
      fase.tipoFaseNome?.trim() || (nomes.get(fase.tipoFaseCodigo) ?? SEM_NOME_NO_CATALOGO),
  }));
  return { ...documento, cronograma: { ...documento.cronograma, fases: fasesComNome } };
}
