import { ehRecusa, recusar, type Recusa } from './motivo-da-recusa';
import type { Alternancia } from './estado-da-formatacao';
import { alternarBloco, retirarMarca } from './alternar-formatacao';
import { alternarLinhas } from './alternar-linhas';
import { fimDoPrefixo, formatarLinhas } from './prefixos-de-bloco';
import { separarBlocoInserido } from './separar-bloco-inserido';
import { selecaoDeBlocosSegura, selecaoSegura } from './segmentos-de-marca';
import { marcaSelecionada, selecaoCortaMarca } from './estado-da-formatacao';
import {
  insercaoVisivelPreservada,
  palavrasPreservadas,
  textoPreservado,
} from './texto-preservado';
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

function envolver(estado: EstadoDeEdicao, marca: string): EstadoDeEdicao | Recusa {
  const selecao = estado.texto.slice(estado.inicio, estado.fim);
  if (!selecao) return envolverVazio(estado, marca);
  const insercao = formatarLinhas(estado, (texto) => marca + texto + marca, true);
  if (insercao === selecao) return recusar('sem-conteudo');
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

function linhasDoDestaque(conteudo: string, quebra: string): string {
  return conteudo
    .split(/\r?\n/)
    .map((linha) => `> ${linha}`)
    .join(quebra);
}

function inserirDestaque(
  estado: EstadoDeEdicao,
  tipo: TipoDeDestaque,
  padrao = 'Escreva aqui.',
): EstadoDeEdicao {
  const [inicio, fim] = limitesDasLinhas(estado);
  const quebra = estado.texto.includes('\r\n') ? '\r\n' : '\n';
  const conteudo = estado.texto.slice(inicio, fim) || padrao;
  const linhas = linhasDoDestaque(conteudo, quebra);
  const insercao = `> [!${tipo.toUpperCase()}]${quebra}${linhas}`;
  return inserirBloco(estado, inicio, fim, insercao);
}

function inserirBloco(estado: EstadoDeEdicao, inicio: number, fim: number, texto: string) {
  return separarBlocoInserido(
    substituir(estado, inicio, fim, texto),
    inicio,
    inicio + texto.length,
  );
}

const MARCADOR = 'UNIPLUSCONTEUDOPADRAO';
const TABELA = '| Coluna 1 | Coluna 2 |\n| --- | --- |\n| Texto | Texto |';

function inserirTabela(estado: EstadoDeEdicao, padrao = false): EstadoDeEdicao {
  const selecao = estado.texto.slice(estado.inicio, estado.fim);
  const inicio = /[|\r\n]/.test(selecao) ? estado.fim : estado.inicio;
  const quebra = estado.texto.includes('\r\n') ? '\r\n' : '\n';
  const modelo = padrao
    ? TABELA.replace('Texto', 'UNIPLUSCELULA').replace(/Coluna [12]|Texto/g, MARCADOR)
    : TABELA;
  const tabela = modelo.replace(/\n/g, quebra);
  const insercao =
    inicio === estado.inicio && selecao
      ? tabela.replace(padrao ? 'UNIPLUSCELULA' : 'Texto', () => selecao)
      : tabela.replace('UNIPLUSCELULA', MARCADOR);
  return inserirBloco(estado, inicio, estado.fim, insercao);
}

function selecionaPrefixo(estado: EstadoDeEdicao): boolean {
  const [inicio] = limitesDasLinhas(estado);
  if (estado.inicio !== inicio) return false;
  const fim = fimDoPrefixo(estado.texto.slice(inicio).split(/[\r\n]/, 1)[0]);
  return fim > 0 && estado.fim >= inicio + fim;
}

function alternarTrecho(estado: EstadoDeEdicao, tamanho: number): EstadoDeEdicao | Recusa {
  const retirada = retirarMarca(estado, tamanho);
  if (retirada) return retirada;
  if (!selecaoSegura(estado)) return recusar('corta-formatacao');
  const adjacente =
    /[*\\]/.test(estado.texto[estado.inicio - 1] ?? '') || estado.texto[estado.fim] === '*';
  if (adjacente && !marcaSelecionada(estado, tamanho === 1 ? 2 : 1))
    return recusar('caractere-vizinho');
  return envolver(estado, '*'.repeat(tamanho));
}

function alternarDestaque(
  estado: EstadoDeEdicao,
  comando: 'negrito' | 'italico',
): EstadoDeEdicao | Recusa {
  if (estado.inicio !== estado.fim && !estado.texto.slice(estado.inicio, estado.fim).trim())
    return recusar('sem-conteudo');
  const tamanho = comando === 'negrito' ? 2 : 1;
  const blocos =
    /[|\r\n]/.test(estado.texto.slice(estado.inicio, estado.fim)) || selecionaPrefixo(estado);
  if (!blocos) return alternarTrecho(estado, tamanho);
  const retirada = retirarMarca(estado, tamanho);
  if (retirada) return retirada;
  if (!selecaoDeBlocosSegura(estado)) return recusar('corta-formatacao');
  return alternarLinhas(estado, tamanho) ?? envolver(estado, '*'.repeat(tamanho));
}

export function aplicarComando(
  estado: EstadoDeEdicao,
  comando: Exclude<ComandoDeFormatacao, 'link'>,
): EstadoDeEdicao | Recusa {
  if (comando === 'negrito' || comando === 'italico') return aplicarMarca(estado, comando);
  if (estado.texto.includes(MARCADOR)) return recusar('trecho-reservado');
  const resultado = executarEstrutura(estado, comando, false);
  const verificacao = executarEstrutura(estado, comando, true);
  return palavrasPreservadas(estado.texto, verificacao.texto, MARCADOR)
    ? resultado
    : recusar('mudaria-as-palavras');
}

function executarEstrutura(
  estado: EstadoDeEdicao,
  comando: Exclude<ComandoDeFormatacao, 'negrito' | 'italico' | 'link'>,
  padrao: boolean,
): EstadoDeEdicao {
  if (comando === 'tabela') return inserirTabela(estado, padrao);
  if (ehBloco(comando)) return alternarBloco(estado, comando);
  return inserirDestaque(estado, comando, padrao ? MARCADOR : 'Escreva aqui.');
}

export function preservarEstado(
  estado: EstadoDeEdicao,
  resultado: EstadoDeEdicao,
): EstadoDeEdicao | Recusa {
  return textoPreservado(estado.texto, resultado.texto) ? resultado : recusar('mudaria-o-texto');
}

function aplicarMarca(
  estado: EstadoDeEdicao,
  comando: 'negrito' | 'italico',
): EstadoDeEdicao | Recusa {
  const resultado = alternarDestaque(estado, comando);
  if (ehRecusa(resultado)) return resultado;
  if (insercaoPadrao(estado, resultado, comando))
    return preservarInsercao(estado, resultado, comando);
  const preservado = preservarEstado(estado, resultado);
  if (ehRecusa(preservado) && selecaoCortaMarca(estado)) return recusar('corta-formatacao');
  return preservado;
}

function preservarInsercao(
  estado: EstadoDeEdicao,
  resultado: EstadoDeEdicao,
  comando: 'negrito' | 'italico',
): EstadoDeEdicao | Recusa {
  const tamanho = comando === 'negrito' ? 2 : 1;
  return insercaoVisivelPreservada(estado.texto, resultado.texto, estado.inicio + tamanho)
    ? resultado
    : recusar('mudaria-o-texto');
}

function insercaoPadrao(
  estado: EstadoDeEdicao,
  resultado: EstadoDeEdicao,
  comando: 'negrito' | 'italico',
): boolean {
  if (estado.inicio !== estado.fim) return false;
  const marca = comando === 'negrito' ? '**' : '*';
  const esperado = estado.texto.slice(0, estado.inicio) + marca + 'texto' + marca;
  return resultado.texto === esperado + estado.texto.slice(estado.inicio);
}

function ehBloco(comando: ComandoDeFormatacao): comando is Alternancia {
  return ['numerada', 'lista', 'titulo', 'subtitulo'].includes(comando);
}
