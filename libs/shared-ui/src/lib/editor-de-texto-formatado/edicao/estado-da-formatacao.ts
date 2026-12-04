import type { EstadoDeEdicao } from './aplicar-comando';
import { linhaSemPrefixo, segmentos } from './segmentos-de-marca';

export type Alternancia = 'negrito' | 'italico' | 'titulo' | 'subtitulo' | 'lista' | 'numerada';
type Marca = { inicio: number; fim: number; tamanho: number };

function marcas(texto: string): Marca[] {
  let pilha: { inicio: number; tamanho: number }[] = [];
  let externa: typeof pilha | undefined;
  const resultado: Marca[] = [];
  for (const parte of segmentos(texto)) {
    if (parte.tipo === 'abre-link') {
      externa = pilha;
      pilha = [];
    } else if (parte.tipo === 'fecha-link') pilha = externa ?? [];
    else if (ehSeparadorDeCelula(texto, parte) || separaBlocos(texto, parte)) pilha = [];
    else if (!parte.protegido) lerMarcas(texto, parte.inicio, parte.fim, { pilha, resultado });
  }
  return resultado;
}

function separaBlocos(texto: string, parte: { inicio: number; fim: number }): boolean {
  const trecho = texto.slice(parte.inicio, parte.fim);
  if (!/^(?:\r\n|\r|\n)$/.test(trecho)) return false;
  return !linhaSemPrefixo(texto, parte.inicio) || !linhaSemPrefixo(texto, parte.fim);
}

function ehSeparadorDeCelula(texto: string, parte: { inicio: number; fim: number }): boolean {
  const inicioLinha = texto.lastIndexOf('\n', parte.inicio - 1) + 1;
  return (
    texto.slice(parte.inicio, parte.fim) === '|' &&
    /^\s*\|/.test(texto.slice(inicioLinha, parte.inicio + 1))
  );
}

function lerMarcas(texto: string, inicio: number, limite: number, leitura: Leitura): void {
  for (let i = inicio; i < limite; i++) {
    if (texto[i] !== '*') continue;
    let fim = i;
    while (fim < limite && texto[fim] === '*') fim++;
    const anterior = texto[i - 1] ?? ' ';
    const seguinte = texto[fim] ?? ' ';
    processarMarcas(leitura, { inicio: i, quantidade: fim - i, anterior, seguinte });
    i = fim - 1;
  }
}

type Leitura = { pilha: { inicio: number; tamanho: number }[]; resultado: Marca[] };
type Grupo = { inicio: number; quantidade: number; anterior: string; seguinte: string };

function processarMarcas(leitura: Leitura, grupo: Grupo): void {
  let { inicio, quantidade } = grupo;
  if (podeFechar(grupo)) ({ inicio, quantidade } = fecharMarcas(leitura, inicio, quantidade));
  if (podeAbrir(grupo)) abrirMarcas(leitura.pilha, inicio, quantidade);
}

function pontuacao(caractere: string): boolean {
  return /[\p{P}\p{S}]/u.test(caractere);
}

function podeAbrir(grupo: Grupo): boolean {
  const { anterior, seguinte } = grupo;
  return (
    !/\s/u.test(seguinte) && (!pontuacao(seguinte) || /\s/u.test(anterior) || pontuacao(anterior))
  );
}

function podeFechar(grupo: Grupo): boolean {
  const { anterior, seguinte } = grupo;
  return (
    !/\s/u.test(anterior) && (!pontuacao(anterior) || /\s/u.test(seguinte) || pontuacao(seguinte))
  );
}

function fecharMarcas(
  leitura: Leitura,
  inicio: number,
  quantidade: number,
): { inicio: number; quantidade: number } {
  const abertura = leitura.pilha[leitura.pilha.length - 1];
  if (!abertura || abertura.tamanho > quantidade) return { inicio, quantidade };
  leitura.pilha.pop();
  leitura.resultado.push({ ...abertura, fim: inicio });
  return fecharMarcas(leitura, inicio + abertura.tamanho, quantidade - abertura.tamanho);
}

function abrirMarcas(
  pilha: { inicio: number; tamanho: number }[],
  inicio: number,
  n: number,
): void {
  if (n % 2) pilha.push({ inicio: inicio++, tamanho: 1 });
  n -= n % 2;
  while (n >= 2) {
    pilha.push({ inicio, tamanho: 2 });
    inicio += 2;
    n -= 2;
  }
}

export function marcaSelecionada(estado: EstadoDeEdicao, tamanho: number): Marca | undefined {
  return marcas(estado.texto)
    .filter((m) => m.tamanho === tamanho && contemSelecao(m, estado))
    .sort((a, b) => b.inicio - a.inicio)[0];
}

export function selecaoCortaMarca(estado: EstadoDeEdicao): boolean {
  if (estado.inicio === estado.fim) return false;
  return marcas(estado.texto).some((marca) => {
    const dentro = (posicao: number) =>
      posicao > marca.inicio && posicao < marca.fim + marca.tamanho;
    return dentro(estado.inicio) !== dentro(estado.fim);
  });
}

function contemSelecao(marca: Marca, estado: EstadoDeEdicao): boolean {
  if (estado.inicio === estado.fim)
    return estado.inicio >= marca.inicio + marca.tamanho && estado.fim <= marca.fim;
  return estado.inicio >= marca.inicio && estado.fim <= marca.fim + marca.tamanho;
}

export function linhasSelecionadas(estado: EstadoDeEdicao): [number, number] {
  const inicio = estado.inicio ? estado.texto.lastIndexOf('\n', estado.inicio - 1) + 1 : 0;
  const posicao =
    estado.fim > estado.inicio && estado.texto[estado.fim - 1] === '\n'
      ? estado.fim - 1
      : estado.fim;
  const fim = estado.texto.indexOf('\n', posicao);
  return [inicio, fim < 0 ? estado.texto.length : fim];
}

export function prefixo(linha: string): string {
  return linha.match(/^(?:#{1,2} |[-] |\d+\. )/)?.[0] ?? '';
}

export function temPrefixo(linha: string, comando: Alternancia): boolean {
  const atual = prefixo(linha);
  if (comando === 'numerada') return /^\d+\. $/.test(atual);
  return (
    atual ===
    ({ titulo: '# ', subtitulo: '## ', lista: '- ' } as Partial<Record<Alternancia, string>>)[
      comando
    ]
  );
}

export function formatacaoAtiva(estado: EstadoDeEdicao, comando: Alternancia): boolean {
  if (comando === 'negrito' || comando === 'italico')
    return !!marcaSelecionada(estado, comando === 'negrito' ? 2 : 1);
  const [inicio, fim] = linhasSelecionadas(estado);
  return estado.texto
    .slice(inicio, fim)
    .split(/\r?\n/)
    .every((linha) => temPrefixo(linha, comando));
}
