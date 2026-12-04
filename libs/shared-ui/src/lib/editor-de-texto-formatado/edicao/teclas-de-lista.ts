import type { EstadoDeEdicao } from './aplicar-comando';

const item = /^(\s*)((?:>\s*)?)([-*+]|\d+[.)])([ \t]+)(.*)$/;

function trocar(
  estado: EstadoDeEdicao,
  inicio: number,
  fim: number,
  trecho: string,
): EstadoDeEdicao {
  const texto = estado.texto.slice(0, inicio) + trecho + estado.texto.slice(fim);
  const cursor = inicio + trecho.length;
  return { texto, inicio: cursor, fim: cursor };
}

function inicioDaLinha(texto: string, posicao: number): number {
  return texto.lastIndexOf('\n', posicao - 1) + 1;
}

function fimDaLinha(texto: string, posicao: number): number {
  const fim = texto.indexOf('\n', posicao);
  return fim < 0 ? texto.length : fim > 0 && texto[fim - 1] === '\r' ? fim - 1 : fim;
}

export function emLista(estado: EstadoDeEdicao): boolean {
  const inicio = inicioDaLinha(estado.texto, estado.inicio);
  return item.test(estado.texto.slice(inicio, fimDaLinha(estado.texto, inicio)));
}

function prefixoSeguinte(partes: RegExpMatchArray): string {
  const marcador = partes[3].replace(/^(\d+)/, (numero) => String(Number(numero) + 1));
  return partes[1] + partes[2] + marcador + partes[4];
}

function sairDoItem(
  estado: EstadoDeEdicao,
  inicio: number,
  fim: number,
  partes: RegExpMatchArray,
): EstadoDeEdicao {
  const recuo = partes[1];
  const linha = recuo.length
    ? recuo.slice(0, Math.max(0, recuo.length - 4)) + partes[2] + partes[3] + partes[4]
    : partes[2];
  return trocar(estado, inicio, fim, linha);
}

export function continuarLista(estado: EstadoDeEdicao): EstadoDeEdicao | undefined {
  const inicio = inicioDaLinha(estado.texto, estado.inicio);
  const fim = fimDaLinha(estado.texto, estado.inicio);
  const partes = estado.texto.slice(inicio, fim).match(item);
  if (!partes) return undefined;
  if (!partes[5].trim() && estado.fim <= fim) return sairDoItem(estado, inicio, fim, partes);
  const quebra = estado.texto.includes('\r\n') ? '\r\n' : '\n';
  return trocar(estado, estado.inicio, estado.fim, quebra + prefixoSeguinte(partes));
}

function mudarLinha(linha: string, subir: boolean, anterior: string): string {
  const partes = linha.match(item);
  if (!partes) return linha;
  const recuo = partes[1];
  if (subir && !recuo) return linha;
  const novoRecuo = subir ? recuo.slice(0, Math.max(0, recuo.length - 4)) : recuo + '    ';
  const anteriorItem = anterior.match(item);
  const primeiro = !anteriorItem || anteriorItem[1].length <= recuo.length;
  const marcador = !subir && primeiro ? partes[3].replace(/^\d+/, '1') : partes[3];
  return novoRecuo + partes[2] + marcador + partes[4] + partes[5];
}

function transformarLinhas(linhas: string[], subir: boolean, anterior: string): string[] {
  return linhas.map((linha) => {
    if (/^\r?\n$/.test(linha)) return linha;
    const nova = mudarLinha(linha, subir, anterior);
    anterior = nova;
    return nova;
  });
}

function resultadoNivel(
  estado: EstadoDeEdicao,
  inicio: number,
  fim: number,
  linhas: string[],
): EstadoDeEdicao {
  const trecho = linhas.join('');
  const deslocamento = trecho.length - (fim - inicio);
  const primeiro = linhas[0].length - estado.texto.slice(inicio, fim).split(/\r?\n/)[0].length;
  return {
    texto: estado.texto.slice(0, inicio) + trecho + estado.texto.slice(fim),
    inicio: Math.max(inicio, estado.inicio + primeiro),
    fim: Math.max(inicio, estado.fim + deslocamento),
  };
}

export function mudarNivel(estado: EstadoDeEdicao, subir: boolean): EstadoDeEdicao | undefined {
  const inicio = inicioDaLinha(estado.texto, estado.inicio);
  const ultima =
    estado.fim > estado.inicio && estado.texto[estado.fim - 1] === '\n'
      ? estado.fim - 1
      : estado.fim;
  const fim = fimDaLinha(estado.texto, ultima);
  const linhas = estado.texto.slice(inicio, fim).split(/(\r?\n)/);
  if (!linhas.some((linha) => item.test(linha))) return undefined;
  const anterior = estado.texto
    .slice(inicioDaLinha(estado.texto, Math.max(0, inicio - 1)), Math.max(0, inicio - 1))
    .replace(/\r$/, '');
  return resultadoNivel(estado, inicio, fim, transformarLinhas(linhas, subir, anterior));
}
