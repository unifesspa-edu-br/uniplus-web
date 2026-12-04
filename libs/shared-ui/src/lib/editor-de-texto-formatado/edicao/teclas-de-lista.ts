import type { EstadoDeEdicao } from './aplicar-comando';

const item = /^((?:[ \t]*>[ \t]?)?)([ \t]*)([-*+]|\d+[.)])([ \t]+)(.*)$/;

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
  const recuo = partes[2];
  const linha = recuo.length
    ? partes[1] + recuo.slice(0, Math.max(0, recuo.length - 4)) + partes[3] + partes[4]
    : partes[1];
  return trocar(estado, inicio, fim, linha);
}

export function continuarLista(estado: EstadoDeEdicao): EstadoDeEdicao | undefined {
  const inicio = inicioDaLinha(estado.texto, estado.inicio);
  const fim = fimDaLinha(estado.texto, estado.inicio);
  const partes = estado.texto.slice(inicio, fim).match(item);
  if (!partes) return undefined;
  if (!partes[5].trim() && estado.fim <= fim) return sairDoItem(estado, inicio, fim, partes);
  const quebra = estado.texto.includes('\r\n') ? '\r\n' : '\n';
  const conteudo = inicio + partes[0].length - partes[5].length;
  if (estado.inicio === estado.fim && estado.inicio <= conteudo) {
    const resultado = trocar(estado, inicio, inicio, quebra);
    const cursor = estado.inicio + quebra.length;
    return { ...resultado, inicio: cursor, fim: cursor };
  }
  return trocar(estado, estado.inicio, estado.fim, quebra + prefixoSeguinte(partes));
}

function podeRecuar(anterior: string, atual: RegExpMatchArray): boolean {
  const partes = anterior.match(item);
  if (!partes || partes[2].length !== atual[2].length || partes[1] !== atual[1]) return false;
  return partes[3].replace(/^\d+/, '') === atual[3].replace(/^\d+/, '');
}

function mudarLinha(linha: string, subir: boolean, anterior: string): string {
  const partes = linha.match(item);
  if (!partes) return linha;
  const recuo = partes[2];
  if (subir && !recuo) return linha;
  const novoRecuo = subir ? recuo.slice(0, Math.max(0, recuo.length - 4)) : recuo + '    ';
  const anteriorItem = anterior.match(item);
  const primeiro = !anteriorItem || anteriorItem[2].length <= recuo.length;
  const marcador = !subir && primeiro ? partes[3].replace(/^\d+/, '1') : partes[3];
  return partes[1] + novoRecuo + marcador + partes[4] + partes[5];
}

function numerarGrupo(linha: string, nova: string, anterior: string, transformada: string): string {
  const partes = linha.match(item);
  const numero = transformada.match(item)?.[3].match(/^\d+/)?.[0];
  if (!partes || !numero || !/^\d/.test(partes[3]) || !podeRecuar(anterior, partes)) return nova;
  return nova.replace(/^(\s*(?:>\s*)?)\d+/, `$1${Number(numero) + 1}`);
}

function transformarLinhas(linhas: string[], subir: boolean, anterior: string): string[] {
  const anteriores = new Map<number, { linha: string; nova: string }>();
  return linhas.map((linha) => {
    if (!linha.trim()) return linha;
    let nova = mudarLinha(linha, subir, anterior);
    const recuo = linha.match(item)?.[2].length ?? 0;
    const anteriorNivel = anteriores.get(recuo);
    if (!subir && anteriorNivel)
      nova = numerarGrupo(linha, nova, anteriorNivel.linha, anteriorNivel.nova);
    for (const nivel of anteriores.keys()) if (nivel > recuo) anteriores.delete(nivel);
    anteriores.set(recuo, { linha, nova });
    anterior = linha;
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

function linhasAnteriores(texto: string): string[] {
  return texto
    .replace(/\r?\n$/, '')
    .split(/\r?\n/)
    .reverse();
}

function itemAnterior(texto: string, linha: string, inicio: number): string {
  const recuo = linha.match(item)?.[2].length ?? 0;
  let vazias = 0;
  for (const anterior of linhasAnteriores(texto.slice(0, texto.indexOf(linha, inicio)))) {
    if (!anterior.trim() && ++vazias <= 1) continue;
    const partes = anterior.match(item);
    if (!partes) return '';
    if (partes[2].length <= recuo) return anterior;
    vazias = 0;
  }
  return '';
}

function selecaoInvalida(linhas: string[]): boolean {
  return (
    /\r?\n[ \t]*\r?\n[ \t]*\r?\n/.test(linhas.join('')) ||
    linhas.some((linha) => linha.trim() && !item.test(linha))
  );
}

export function mudarNivel(estado: EstadoDeEdicao, subir: boolean): EstadoDeEdicao | undefined {
  const inicio = inicioDaLinha(estado.texto, estado.inicio);
  const ultima =
    estado.fim > estado.inicio && estado.texto[estado.fim - 1] === '\n'
      ? estado.fim - 1
      : estado.fim;
  const fim = fimDaLinha(estado.texto, ultima);
  const linhas = estado.texto.slice(inicio, fim).split(/(\r?\n)/);
  const partes = linhas.find((linha) => item.test(linha))?.match(item);
  if (!partes) return undefined;
  if (!subir && selecaoInvalida(linhas)) return estado;
  const anterior = itemAnterior(estado.texto, partes[0], inicio);
  if (!subir && !podeRecuar(anterior, partes)) return estado;
  return resultadoNivel(estado, inicio, fim, transformarLinhas(linhas, subir, anterior));
}
