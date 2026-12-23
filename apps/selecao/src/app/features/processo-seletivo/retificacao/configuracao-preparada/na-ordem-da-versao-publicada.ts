import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

type Documento = DocumentoDaConfiguracao;
type Lista<T> = readonly T[] | null | undefined;

/**
 * Devolve o documento do arquivo com a distribuição de vagas e os tipos de deficiência na ordem da
 * versão publicada. A API compara essas duas listas por posição, e a mesma lista em outra ordem
 * seria lida como mudança. Lista com códigos diferentes ou repetidos fica como veio.
 */
export function naOrdemDaVersaoPublicada(publicado: Documento, arquivo: Documento): Documento {
  return comTiposDeDeficienciaEmOrdem(publicado, comDistribuicaoEmOrdem(publicado, arquivo));
}

function comDistribuicaoEmOrdem(publicado: Documento, arquivo: Documento): Documento {
  if (!arquivo.distribuicaoVagas) return arquivo;
  const distribuicaoVagas = naOrdemDe(
    publicado.distribuicaoVagas,
    arquivo.distribuicaoVagas,
    (item) => item.ofertaCursoCodigo,
  );
  return { ...arquivo, distribuicaoVagas };
}

function comTiposDeDeficienciaEmOrdem(publicado: Documento, arquivo: Documento): Documento {
  if (!arquivo.atendimento?.tiposDeficiencia) return arquivo;
  const tiposDeficiencia = naOrdemDe(
    publicado.atendimento?.tiposDeficiencia,
    arquivo.atendimento.tiposDeficiencia,
    (item) => item.tipoDeficienciaCodigo,
  );
  return { ...arquivo, atendimento: { ...arquivo.atendimento, tiposDeficiencia } };
}

function naOrdemDe<T>(
  publicada: Lista<T>,
  recebida: readonly T[],
  codigo: (item: T) => string,
): readonly T[] {
  const itens = new Map(recebida.map((item) => [codigo(item), item]));
  const ordem = [...new Set((publicada ?? []).map(codigo))];
  const semRepeticao = itens.size === recebida.length && ordem.length === publicada?.length;
  if (!semRepeticao || itens.size !== ordem.length) return recebida;
  const ordenada = ordem.flatMap((chave) => itens.get(chave) ?? []);
  return ordenada.length === recebida.length ? ordenada : recebida;
}
