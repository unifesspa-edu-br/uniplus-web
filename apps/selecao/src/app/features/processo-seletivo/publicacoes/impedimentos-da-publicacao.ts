import type { ArquivosDaPublicacao } from '@uniplus/shared-data/envio-de-documentos';
import { FALTA_O_TEXTO_DO_RESULTADO } from './publicacao-da-chamada';

/**
 * O que impede de publicar: o que falta nos arquivos e, quando o tipo exige um ato corrigido, a
 * falta de um documento publicado que possa ser o corrigido. No resultado de uma chamada, o
 * documento principal é o texto do resultado, e a falta dele é dita com esse nome.
 */
export function impedimentosDaPublicacao(
  arquivos: Pick<ArquivosDaPublicacao, 'impedimentos' | 'principal'>,
  semAtoParaCorrigir: boolean,
  daChamada = false,
): readonly string[] {
  if (daChamada && arquivos.principal.arquivos().length === 0) return [FALTA_O_TEXTO_DO_RESULTADO];
  return [
    ...arquivos.impedimentos(),
    ...(semAtoParaCorrigir
      ? ['Não há documento publicado que possa ser corrigido por este tipo.']
      : []),
  ];
}
