import type { ArquivoEnviado, SituacaoDoArquivo } from './envio-de-documentos';

/** O que diz se o arquivo segue com o que a pessoa envia. */
type SituacaoNoEnvio = Pick<ArquivoEnviado, 'situacao' | 'retiradoNaCorrecaoPendente'>;

/** As situações em que o arquivo segue com o que a pessoa envia; recusado ou retirado não segue. */
const SITUACOES_ANEXADAS: ReadonlySet<SituacaoDoArquivo> = new Set([
  'PENDENTE',
  'EM_VERIFICACAO',
  'VERIFICADO',
]);

const SITUACOES_RECUSADAS: ReadonlySet<SituacaoDoArquivo> = new Set([
  'RECUSADO',
  'REENVIO_NECESSARIO',
]);

/** Os documentos com arquivo que a verificação não aceitou, pela chave deles. */
export function chavesComArquivoRecusado(arquivos: readonly ArquivoEnviado[]): ReadonlySet<string> {
  return new Set(
    arquivos
      .filter((a) => !a.retiradoNaCorrecaoPendente && SITUACOES_RECUSADAS.has(a.situacao))
      .map((a) => a.chave),
  );
}

/** Os arquivos que seguem com o que a pessoa envia. */
export function arquivosAnexados<T extends SituacaoNoEnvio>(arquivos: readonly T[]): readonly T[] {
  return arquivos.filter(anexado);
}

/**
 * Quantos documentos de cada pessoa têm arquivo anexado, pela chave dela na lista: é o que deixa de ser
 * enviado quando ela sai. Um documento conta uma vez, qualquer que seja o número de arquivos.
 */
export function documentosAnexadosPorOcorrencia(
  arquivos: readonly ArquivoEnviado[],
): ReadonlyMap<string, number> {
  return contarPorOcorrencia(new Set(arquivosAnexados(arquivos).map((a) => a.chave)));
}

function anexado(arquivo: SituacaoNoEnvio): boolean {
  return !arquivo.retiradoNaCorrecaoPendente && SITUACOES_ANEXADAS.has(arquivo.situacao);
}

/** A chave do documento é a exigência e, quando ele é de uma pessoa da lista, a chave dela. */
function contarPorOcorrencia(chaves: ReadonlySet<string>): ReadonlyMap<string, number> {
  const porOcorrencia = new Map<string, number>();
  for (const chave of chaves) {
    const [, ocorrenciaId] = chave.split(':');
    if (ocorrenciaId) porOcorrencia.set(ocorrenciaId, (porOcorrencia.get(ocorrenciaId) ?? 0) + 1);
  }
  return porOcorrencia;
}
