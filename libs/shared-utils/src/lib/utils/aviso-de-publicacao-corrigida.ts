export type NaturezaDaCorrecao = 'retificacao' | 'errata';

export function avisoDePublicacaoCorrigida(
  natureza: NaturezaDaCorrecao,
  titulo: string,
): { aviso: string; documentoEmProcessamento: string } {
  return {
    aviso: natureza === 'retificacao' ? `Retificado por ${titulo}` : `Teve errata: ${titulo}`,
    documentoEmProcessamento: `O documento de ${titulo} está em processamento.`,
  };
}

export function avisoDePublicacaoSubstituida(data: string): string {
  return `Publicado novamente em ${data}`;
}
