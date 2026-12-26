import type { MudancaNaLista } from './mudancas-na-lista-de-documentos';

export const TITULO_DAS_MUDANCAS = 'A lista de documentos mudou';

/** O que o leitor de tela ouve das mudanças na lista de documentos: as mesmas frases do aviso visível. */
export function anuncioDasMudancas(mudancas: readonly MudancaNaLista[]): string {
  return mudancas
    .flatMap((mudanca) => [`${textoDaMudanca(mudanca)}.`, textoDoArquivo(mudanca)])
    .filter((frase) => frase !== null)
    .join(' ');
}

/** O que mudou, com o nome do documento e o da pessoa, sem ponto final. */
export function textoDaMudanca(mudanca: MudancaNaLista): string {
  return FRASES[mudanca.tipo](mudanca);
}

const FRASES: Record<MudancaNaLista['tipo'], (mudanca: MudancaNaLista) => string> = {
  // Na escolha, a palavra vem antes: depois das alternativas, pareceria valer só para a última.
  PASSOU: ({ escolha, texto, obrigatorio }) =>
    escolha
      ? `Passou a ser pedido, à sua escolha (${etiqueta(obrigatorio)}): ${texto}`
      : `Passou a ser pedido: ${texto} (${etiqueta(obrigatorio)})`,
  DEIXOU: ({ texto }) => `Deixou de ser pedido: ${texto}`,
  FICOU_OBRIGATORIO: ({ texto }) => `Passou a ser obrigatório: ${texto}`,
  FICOU_FACULTATIVO: ({ texto }) => `Passou a ser facultativo: ${texto}`,
  CONTINUA: ({ texto, obrigatorio }) => `Continua pedido: ${texto} (${etiqueta(obrigatorio)})`,
  MUDOU_A_ESCOLHA: ({ texto }) => `Mudou a escolha: ${texto}`,
};

/** A mesma palavra da etiqueta do documento na lista. */
function etiqueta(obrigatorio: boolean): string {
  return obrigatorio ? 'obrigatório' : 'facultativo';
}

/** O que houve com o arquivo já anexado; nulo quando não há o que dizer. */
export function textoDoArquivo({ arquivo, obrigatorio }: MudancaNaLista): string | null {
  if (arquivo === null) return null;
  if (arquivo === 'MANTIDO') return 'O arquivo anexado antes foi mantido.';
  const orientacao = obrigatorio
    ? 'É preciso anexar de novo.'
    : 'Se quiser enviá-lo, anexe de novo.';
  return `O arquivo anexado antes não vale para este pedido. ${orientacao}`;
}
