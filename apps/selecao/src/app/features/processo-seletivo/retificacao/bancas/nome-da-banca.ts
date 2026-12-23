import type { TipoBancaDto } from '@uniplus/shared-data/configuracao';
import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import { SEM_NOME_NO_CATALOGO } from '../nome-da-fase';

export function nomeDaBanca(
  banca: DocumentoDaConfiguracaoBanca | undefined,
  tipos: readonly TipoBancaDto[],
  rotulos: ReadonlyMap<string, string>,
): string {
  const tipo = tipos.find((opcao) => opcao.codigo.codigo === banca?.tipoBancaCodigo);
  const nome =
    tipo?.codigo.rotulo ??
    banca?.tipoBancaNome ??
    rotulos.get(banca?.tipoBancaCodigo ?? '') ??
    SEM_NOME_NO_CATALOGO;
  return nome.toLocaleLowerCase('pt-BR').startsWith('banca') ? nome : `Banca ${nome}`;
}
