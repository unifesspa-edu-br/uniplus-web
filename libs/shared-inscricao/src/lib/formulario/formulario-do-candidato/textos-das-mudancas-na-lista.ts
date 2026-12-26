import type { EscolhaPedida, MudancaNaLista } from './mudancas-na-lista-de-documentos';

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

function passouASer({ escolha, texto, obrigatorio }: MudancaNaLista): string {
  return escolha
    ? passouAPedirDaEscolha(escolha, obrigatorio)
    : `Passou a ser ${etiqueta(obrigatorio)}: ${texto}`;
}

/** A escolha é entre os documentos, não sobre enviar: a frase diz se o envio é obrigatório. */
function passouAPedirDaEscolha(escolha: EscolhaPedida, obrigatorio: boolean): string {
  const { alternativas } = escolha;
  return obrigatorio
    ? `Passou a ser obrigatório enviar ${quantos(escolha)}, à sua escolha: ${alternativas}`
    : `Agora você pode enviar, se quiser, ${quantos(escolha)}: ${alternativas}`;
}

function quantos({ minimo, soDocumentos }: EscolhaPedida): string {
  const [um, oQue] = soDocumentos ? ['um', 'destes documentos'] : ['uma', 'destas opções'];
  return `${minimo === 1 ? um : minimo} ${oQue}`;
}

function mudouAEscolha(escolha: EscolhaPedida, obrigatorio: boolean): string {
  const { minimo, soDocumentos, alternativas } = escolha;
  const oQue = soDocumentos
    ? 'Mudaram os documentos entre os quais'
    : 'Mudaram as opções entre as quais';
  const um = soDocumentos ? 'um' : 'uma';
  const podeEscolher = minimo > 1 ? `você pode escolher ${minimo}` : 'você pode escolher';
  const voce = obrigatorio ? `você deve escolher ${minimo > 1 ? minimo : um}` : podeEscolher;
  return `${oQue} ${voce} (${etiqueta(obrigatorio)}): ${alternativas}`;
}

const FRASES: Record<MudancaNaLista['tipo'], (mudanca: MudancaNaLista) => string> = {
  PASSOU: ({ escolha, texto, obrigatorio }) =>
    escolha
      ? passouAPedirDaEscolha(escolha, obrigatorio)
      : `Passou a ser pedido: ${texto} (${etiqueta(obrigatorio)})`,
  DEIXOU: ({ texto }) => `Deixou de ser pedido: ${texto}`,
  FICOU_OBRIGATORIO: passouASer,
  FICOU_FACULTATIVO: passouASer,
  CONTINUA: ({ texto, obrigatorio }) => `Continua pedido: ${texto} (${etiqueta(obrigatorio)})`,
  // Só a escolha muda de conteúdo e continua a mesma unidade.
  MUDOU_A_ESCOLHA: ({ escolha, texto, obrigatorio }) =>
    escolha ? mudouAEscolha(escolha, obrigatorio) : texto,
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
