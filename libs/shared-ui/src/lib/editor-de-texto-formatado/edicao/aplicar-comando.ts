import { formatarLinhas } from './prefixos-de-bloco';
import { separarBlocoInserido } from './separar-bloco-inserido';
import type { TipoDeDestaque } from '@uniplus/shared-ui/texto-formatado';

export interface EstadoDeEdicao {
  texto: string;
  inicio: number;
  fim: number;
}
export type ComandoDeFormatacao =
  | 'negrito'
  | 'italico'
  | 'titulo'
  | 'subtitulo'
  | 'lista'
  | 'numerada'
  | 'tabela'
  | 'link'
  | TipoDeDestaque;

function substituir(
  estado: EstadoDeEdicao,
  inicio: number,
  fim: number,
  insercao: string,
): EstadoDeEdicao {
  return {
    texto: estado.texto.slice(0, inicio) + insercao + estado.texto.slice(fim),
    inicio: inicio + insercao.length,
    fim: inicio + insercao.length,
  };
}

function envolver(estado: EstadoDeEdicao, marca: string): EstadoDeEdicao {
  const selecao = estado.texto.slice(estado.inicio, estado.fim);
  if (!selecao.trim()) return envolverVazio(estado, marca);
  const insercao = formatarLinhas(estado, (texto) => marca + texto + marca, true);
  if (insercao === selecao) return estado;
  const resultado = substituir(estado, estado.inicio, estado.fim, insercao);
  const inicio = estado.inicio + insercao.indexOf(marca) + marca.length;
  const fim = estado.inicio + insercao.lastIndexOf(marca);
  return { ...resultado, inicio, fim };
}

function envolverVazio(estado: EstadoDeEdicao, marca: string): EstadoDeEdicao {
  const resultado = substituir(estado, estado.inicio, estado.inicio, `${marca}texto${marca}`);
  return {
    ...resultado,
    inicio: estado.inicio + marca.length,
    fim: estado.inicio + marca.length + 5,
  };
}

function limitesDasLinhas(estado: EstadoDeEdicao): [number, number] {
  const inicio = estado.inicio === 0 ? 0 : estado.texto.lastIndexOf('\n', estado.inicio - 1) + 1;
  const fimDaSelecao =
    estado.fim > estado.inicio && estado.texto[estado.fim - 1] === '\n'
      ? estado.fim - 1
      : estado.fim;
  const proxima = estado.texto.indexOf('\n', fimDaSelecao);
  return [
    inicio,
    proxima < 0 ? estado.texto.length : proxima - (estado.texto[proxima - 1] === '\r' ? 1 : 0),
  ];
}

function prefixar(estado: EstadoDeEdicao, prefixo: (indice: number) => string): EstadoDeEdicao {
  const [inicio, fim] = limitesDasLinhas(estado);
  const linhas = estado.texto.slice(inicio, fim).split(/\r?\n/);
  const quebra = estado.texto.includes('\r\n') ? '\r\n' : '\n';
  const insercao = linhas.map((linha, i) => prefixo(i) + linha).join(quebra);
  const resultado = {
    ...substituir(estado, inicio, fim, insercao),
    inicio,
    fim: inicio + insercao.length,
  };
  return separarBlocoInserido(resultado, inicio, inicio + insercao.length);
}

function inserirLink(estado: EstadoDeEdicao): EstadoDeEdicao {
  const selecao = estado.texto.slice(estado.inicio, estado.fim);
  if (/[\r\n]/.test(selecao)) return estado;
  const endereco = 'https://endereco.exemplo.br';
  if (!selecao.trim()) {
    const resultado = substituir(estado, estado.inicio, estado.inicio, `[texto](${endereco})`);
    return { ...resultado, inicio: estado.inicio + 8, fim: estado.inicio + 8 + endereco.length };
  }
  const insercao = formatarLinhas(estado, (texto) => `[${texto}](${endereco})`);
  if (insercao === selecao) return estado;
  const resultado = substituir(estado, estado.inicio, estado.fim, insercao);
  const inicio = estado.inicio + insercao.indexOf(`](${endereco})`) + 2;
  return { ...resultado, inicio, fim: inicio + endereco.length };
}

function linhasDoDestaque(conteudo: string, quebra: string): string {
  return conteudo
    .split(/\r?\n/)
    .map((linha) => `> ${linha}`)
    .join(quebra);
}

function inserirDestaque(estado: EstadoDeEdicao, tipo: TipoDeDestaque): EstadoDeEdicao {
  const [inicio, fim] = limitesDasLinhas(estado);
  const quebra = estado.texto.includes('\r\n') ? '\r\n' : '\n';
  const conteudo = estado.texto.slice(inicio, fim) || 'Escreva aqui.';
  const linhas = linhasDoDestaque(conteudo, quebra);
  const insercao = `> [!${tipo.toUpperCase()}]${quebra}${linhas}`;
  return separarBlocoInserido(
    substituir(estado, inicio, fim, insercao),
    inicio,
    inicio + insercao.length,
  );
}

const PREFIXOS: Partial<Record<ComandoDeFormatacao, string>> = {
  titulo: '# ',
  subtitulo: '## ',
  lista: '- ',
};
const TABELA = '| Coluna 1 | Coluna 2 |\n| --- | --- |\n| Texto | Texto |';

function inserirTabela(estado: EstadoDeEdicao): EstadoDeEdicao {
  const selecao = estado.texto.slice(estado.inicio, estado.fim);
  const inicio = /[|\r\n]/.test(selecao) ? estado.fim : estado.inicio;
  const quebra = estado.texto.includes('\r\n') ? '\r\n' : '\n';
  const tabela = TABELA.replace(/\n/g, quebra);
  const insercao =
    inicio === estado.inicio && selecao ? tabela.replace('Texto', () => selecao) : tabela;
  return separarBlocoInserido(
    substituir(estado, inicio, estado.fim, insercao),
    inicio,
    inicio + insercao.length,
  );
}

export function aplicarComando(
  estado: EstadoDeEdicao,
  comando: ComandoDeFormatacao,
): EstadoDeEdicao {
  if (comando === 'negrito' || comando === 'italico')
    return envolver(estado, comando === 'negrito' ? '**' : '*');
  if (comando === 'link') return inserirLink(estado);
  if (comando === 'tabela') return inserirTabela(estado);
  if (comando === 'numerada') return prefixar(estado, (i) => `${i + 1}. `);
  if (PREFIXOS[comando]) return prefixar(estado, () => PREFIXOS[comando] ?? '');
  return inserirDestaque(estado, comando as TipoDeDestaque);
}
