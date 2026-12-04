import type { EstadoDeEdicao } from './aplicar-comando';

type Formatador = (texto: string) => string;

export function fimDoPrefixo(linha: string): number {
  let fim = 0;
  let prefixo: RegExpMatchArray | null;
  while ((prefixo = linha.slice(fim).match(/^[ \t]*(?:>[ \t]*|(?:[-+*]|\d+[.)]|#{1,6})[ \t]+)/))) {
    fim += prefixo[0].length;
  }
  if (/^\[!(?:INFORMACAO|ERRO|ATENCAO|SUCESSO)\][ \t]*$/i.test(linha.slice(fim)))
    return linha.length;
  return fim;
}

function formatarLinha(linha: string, limite: number, formatar: Formatador): string {
  const anterior = linha.slice(0, limite);
  const trecho = linha.slice(limite);
  return (
    anterior +
    trecho.replace(/^(\s*)(.*?)(\s*)$/, (_, antes: string, texto: string, depois: string) =>
      texto ? antes + formatar(texto) + depois : trecho,
    )
  );
}

function formatarTabela(linha: string, completa: string, formatar: Formatador): string {
  if (/^\|[\s|:-]+\|?\s*$/.test(completa) && /-/.test(completa)) return linha;
  return linha
    .split(/((?<!\\)\|)/)
    .map((celula) => (celula === '|' ? celula : formatarLinha(celula, 0, formatar)))
    .join('');
}

function formatarParte(
  estado: EstadoDeEdicao,
  linha: string,
  fmt: Formatador,
  tabela: boolean,
): string {
  if (/^[\r\n]+$/.test(linha)) return linha;
  const inicio = estado.inicio === 0 ? 0 : estado.texto.lastIndexOf('\n', estado.inicio - 1) + 1;
  const completa = estado.texto.slice(inicio).split(/[\r\n]/, 1)[0];
  const conteudo = completa.slice(fimDoPrefixo(completa));
  const limite = Math.max(0, inicio + completa.length - conteudo.length - estado.inicio);
  if (tabela && conteudo.startsWith('|'))
    return linha.slice(0, limite) + formatarTabela(linha.slice(limite), conteudo, fmt);
  return formatarLinha(linha, limite, fmt);
}

export function formatarLinhas(
  estado: EstadoDeEdicao,
  formatar: Formatador,
  tabela = false,
): string {
  let posicao = estado.inicio;
  const linhas = estado.texto.slice(estado.inicio, estado.fim).split(/(\r\n|\r|\n)/);
  return linhas
    .map((linha) => {
      const resultado = formatarParte({ ...estado, inicio: posicao }, linha, formatar, tabela);
      posicao += linha.length;
      return resultado;
    })
    .join('');
}

function partesDaLinha(texto: string): string[] {
  const fim = fimDoPrefixo(texto);
  const conteudo = texto.slice(fim);
  if (!conteudo.startsWith('|') || /^\|[\s|:-]+\|?\s*$/.test(conteudo))
    return [texto.slice(0, fim), conteudo];
  return [texto.slice(0, fim), ...conteudo.split(/((?<!\\)\|)/)];
}

export function separarConteudo(estado: EstadoDeEdicao): EstadoDeEdicao[] {
  let posicao = 0;
  return partesDaLinha(estado.texto).map((texto, indice) => {
    const inicio = Math.max(0, estado.inicio - posicao, texto.search(/\S|$/));
    const fim = Math.min(texto.trimEnd().length, estado.fim - posicao);
    posicao += texto.length;
    if (!indice || texto === '|' || /^\|[\s|:-]+\|?\s*$/.test(texto))
      return { texto, inicio: 0, fim: 0 };
    return { texto, inicio, fim };
  });
}
