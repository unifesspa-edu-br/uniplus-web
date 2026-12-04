import { fimDoPrefixo } from './prefixos-de-bloco';
import type { EstadoDeEdicao } from './aplicar-comando';

type Segmento = {
  inicio: number;
  fim: number;
  protegido: boolean;
  tipo?: 'codigo' | 'imagem' | 'abre-link' | 'fecha-link';
};

function fimDestino(texto: string, inicio: number): number {
  let nivel = 1;
  let angular = texto[inicio] === '<';
  for (let i = inicio; i < texto.length; i++) {
    if (texto[i] === '\\') i++;
    else if (texto[i] === '>') angular = false;
    else if (!angular && texto[i] === '(') nivel++;
    else if (!angular && texto[i] === ')' && --nivel === 0) return i + 1;
  }
  return -1;
}

function fimCodigo(texto: string, inicio: number): number {
  const marca = texto.slice(inicio).match(/^`+/)?.[0] ?? '';
  const padrao = new RegExp(`(?<!\x60)${marca}(?!\x60)`, 'g');
  padrao.lastIndex = inicio + marca.length;
  const fim = padrao.exec(texto);
  return fim ? fim.index + marca.length : inicio + marca.length;
}

function adicionar(partes: Segmento[], inicio: number, fim: number, protegido = false): void {
  if (fim > inicio) partes.push({ inicio, fim, protegido });
}

function link(texto: string, inicio: number): [number, number] | undefined {
  const fim = texto.indexOf('](', inicio + 1);
  if (fim < 0 || texto.slice(inicio, fim).includes('\n')) return undefined;
  const destino = fimDestino(texto, fim + 2);
  return destino < 0 ? undefined : [fim, destino];
}

function partesDaLinha(texto: string, inicio: number, fim: number): Segmento[] {
  const partes: Segmento[] = [];
  const posicao = inicio + fimDoPrefixo(texto.slice(inicio, fim));
  adicionar(partes, inicio, posicao, true);
  partes.push(...partesDoConteudo(texto, posicao, fim));
  return partes;
}

function partesDoConteudo(texto: string, inicio: number, fim: number): Segmento[] {
  const partes: Segmento[] = [];
  let anterior = inicio;
  for (let posicao = inicio; posicao < fim; posicao++) {
    const especial = limite(texto, posicao, fim);
    if (!especial) continue;
    adicionar(partes, anterior, posicao);
    partes.push(especial);
    anterior = especial.fim;
    posicao = anterior - 1;
  }
  adicionar(partes, anterior, fim);
  return partes;
}

function limite(texto: string, inicio: number, fim: number): Segmento | undefined {
  if (texto[inicio] === '\\') return { inicio, fim: Math.min(inicio + 2, fim), protegido: true };
  if (texto[inicio] === '`')
    return {
      inicio,
      fim: fimCodigo(texto, inicio),
      protegido: true,
      tipo: 'codigo',
    };
  if (texto[inicio] === '|') return { inicio, fim: inicio + 1, protegido: true };
  return limiteDeLink(texto, inicio, fim);
}

function limiteDeLink(texto: string, inicio: number, fim: number): Segmento | undefined {
  const imagem = texto[inicio] === '!' && texto[inicio + 1] === '[';
  const abertura = imagem ? inicio + 1 : inicio;
  const destino = texto[abertura] === '[' ? link(texto, abertura) : undefined;
  if (destino && destino[1] <= fim)
    return { inicio, fim: destino[1], protegido: imagem, tipo: imagem ? 'imagem' : undefined };
  return undefined;
}

function expandirLink(texto: string, parte: Segmento): Segmento[] {
  if (parte.protegido || texto[parte.inicio] !== '[') return [parte];
  const destino = link(texto, parte.inicio);
  if (!destino) return [parte];
  return [
    { inicio: parte.inicio, fim: parte.inicio + 1, protegido: true, tipo: 'abre-link' },
    ...partesDaLinha(texto, parte.inicio + 1, destino[0]),
    { inicio: destino[0], fim: destino[1], protegido: true, tipo: 'fecha-link' },
  ];
}

function acrescentarLinha(partes: Segmento[], texto: string, inicio: number, linha: string): void {
  const fim = inicio + linha.length;
  const livre = Math.max(inicio, partes.at(-1)?.fim ?? 0);
  if (livre >= fim) return;
  if (/^[\r\n]+$/.test(linha)) adicionar(partes, livre, fim, true);
  else if (livre === inicio) partes.push(...partesDaLinha(texto, inicio, fim));
  else partes.push(...partesDoConteudo(texto, livre, fim));
}

export function segmentos(texto: string): Segmento[] {
  const partes: Segmento[] = [];
  let inicio = 0;
  for (const linha of texto.split(/(\r\n|\r|\n)/)) {
    acrescentarLinha(partes, texto, inicio, linha);
    inicio += linha.length;
  }
  return juntarParagrafos(
    texto,
    partes.flatMap((parte) => expandirLink(texto, parte)),
  );
}

export function linhaSemPrefixo(texto: string, posicao: number): boolean {
  const inicio =
    Math.max(texto.lastIndexOf('\n', posicao - 1), texto.lastIndexOf('\r', posicao - 1)) + 1;
  const linha = texto.slice(inicio).split(/[\r\n]/, 1)[0];
  return (
    !!linha.trim() &&
    !fimDoPrefixo(linha) &&
    !/^(?: {4}|\t|\s*(?:\||`{3,}|~{3,}|(?:[-*_]\s*){3,}|={2,}\s*$))/.test(linha)
  );
}

function juntarParagrafos(texto: string, partes: Segmento[]): Segmento[] {
  const resultado: Segmento[] = [];
  for (let i = 0; i < partes.length; i++) {
    const atual = partes[i];
    const anterior = resultado[resultado.length - 1];
    const proximo = partes[i + 1];
    if (podeJuntar(texto, anterior, atual, proximo)) {
      anterior.fim = proximo.fim;
      i++;
    } else resultado.push({ ...atual });
  }
  return resultado;
}

function podeJuntar(
  texto: string,
  anterior: Segmento,
  atual: Segmento,
  proximo: Segmento,
): boolean {
  if (!anterior || !proximo || anterior.protegido || proximo.protegido) return false;
  if (!/^(?:\r\n|\n|\r)$/.test(texto.slice(atual.inicio, atual.fim))) return false;
  return linhaSemPrefixo(texto, anterior.inicio) && linhaSemPrefixo(texto, proximo.inicio);
}

export function selecaoSegura(estado: EstadoDeEdicao): boolean {
  const partes = segmentos(estado.texto);
  const tocadas = partes.filter((p) => estado.inicio < p.fim && estado.fim > p.inicio);
  if (estado.inicio === estado.fim)
    return !partes.some((p) => p.protegido && estado.inicio > p.inicio && estado.inicio < p.fim);
  return selecaoContemSegmentos(estado, partes, tocadas);
}

function selecaoContemSegmentos(
  estado: EstadoDeEdicao,
  partes: Segmento[],
  tocadas: Segmento[],
): boolean {
  const linksCompletos = obterLinksCompletos(estado, partes);
  return tocadas.every((parte) => {
    if (!parte.protegido || linksCompletos.includes(parte)) return true;
    return (
      (parte.tipo === 'codigo' || parte.tipo === 'imagem') &&
      estado.inicio <= parte.inicio &&
      estado.fim >= parte.fim
    );
  });
}

function obterLinksCompletos(estado: EstadoDeEdicao, partes: Segmento[]): Segmento[] {
  return partes
    .filter((p) => p.tipo === 'abre-link')
    .map((abertura) => {
      const fechamento = partes.find((p) => p.tipo === 'fecha-link' && p.inicio > abertura.inicio);
      return fechamento && estado.inicio <= abertura.inicio && estado.fim >= fechamento.fim
        ? [abertura, fechamento]
        : [];
    })
    .flat();
}

export function selecaoDeBlocosSegura(estado: EstadoDeEdicao): boolean {
  const partes = segmentos(estado.texto);
  const tocadas = partes.filter((parte) => {
    if (!parte.protegido || estado.inicio >= parte.fim || estado.fim <= parte.inicio) return false;
    const texto = estado.texto.slice(parte.inicio, parte.fim);
    const inicioLinha = parte.inicio === 0 || /[\r\n]/.test(estado.texto[parte.inicio - 1]);
    return !/^[\r\n|]+$/.test(texto) && !(inicioLinha && fimDoPrefixo(texto) === texto.length);
  });
  return selecaoContemSegmentos(estado, partes, tocadas);
}
