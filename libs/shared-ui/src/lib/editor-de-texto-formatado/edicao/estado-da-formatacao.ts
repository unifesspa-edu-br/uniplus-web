import type { EstadoDeEdicao } from './aplicar-comando';

export type Alternancia = 'negrito' | 'italico' | 'titulo' | 'subtitulo' | 'lista' | 'numerada';
type Marca = { inicio: number; fim: number; tamanho: number };

function marcas(texto: string): Marca[] {
  const pilha: { inicio: number; tamanho: number }[] = [];
  const resultado: Marca[] = [];
  for (let i = 0; i < texto.length; i++) {
    if (texto[i] !== '*' || (i > 0 && texto[i - 1] === '\\')) continue;
    let fim = i;
    while (texto[fim] === '*') fim++;
    const anterior = texto[i - 1] ?? ' ';
    const seguinte = texto[fim] ?? ' ';
    processarMarcas({ pilha, resultado }, { inicio: i, quantidade: fim - i, anterior, seguinte });
    i = fim - 1;
  }
  return resultado;
}

type Leitura = { pilha: { inicio: number; tamanho: number }[]; resultado: Marca[] };
type Grupo = { inicio: number; quantidade: number; anterior: string; seguinte: string };

function processarMarcas(leitura: Leitura, grupo: Grupo): void {
  let { inicio, quantidade } = grupo;
  if (!/\s/.test(grupo.anterior))
    ({ inicio, quantidade } = fecharMarcas(leitura, inicio, quantidade));
  if (!/\s/.test(grupo.seguinte)) abrirMarcas(leitura.pilha, inicio, quantidade);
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
  const inicio = estado.inicio ? estado.texto.lastIndexOf('\n', estado.inicio - 1) + 1 : 0;
  const fim = estado.texto.indexOf('\n', estado.fim);
  const linha = estado.texto.slice(inicio, fim < 0 ? undefined : fim);
  return marcas(linha)
    .map((m) => ({ ...m, inicio: m.inicio + inicio, fim: m.fim + inicio }))
    .filter((m) => m.tamanho === tamanho && contemSelecao(m, estado))
    .sort((a, b) => b.inicio - a.inicio)[0];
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
