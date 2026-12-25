import type { ArquivosDaPublicacao } from '@uniplus/shared-data/envio-de-documentos';

/**
 * O que impede de publicar: o que falta nos arquivos e, quando o tipo exige um ato corrigido, a
 * falta de um documento publicado que possa ser o corrigido.
 */
export function impedimentosDaPublicacao(
  arquivos: Pick<ArquivosDaPublicacao, 'impedimentos'>,
  semAtoParaCorrigir: boolean,
): readonly string[] {
  return [
    ...arquivos.impedimentos(),
    ...(semAtoParaCorrigir
      ? ['Não há documento publicado que possa ser corrigido por este tipo.']
      : []),
  ];
}
