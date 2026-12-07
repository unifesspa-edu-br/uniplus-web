import { formatarDataBr } from './data-br.util';

export type NaturezaDaCorrecao = 'retificacao' | 'errata';

export function avisoDePublicacaoCorrigida(
  natureza: NaturezaDaCorrecao,
  titulo: string,
): { aviso: string; semDocumento: string } {
  const aviso = natureza === 'retificacao' ? `Retificado por ${titulo}` : `Teve errata: ${titulo}`;
  return {
    aviso,
    semDocumento: `${aviso}. O documento de ${titulo} está em processamento.`,
  };
}

export function avisoDePublicacaoSubstituida(data: string): string {
  return `Publicado novamente em ${formatarDataBr(data, 'short')}`;
}
