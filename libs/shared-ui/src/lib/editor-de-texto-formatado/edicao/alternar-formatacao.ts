import { separarBlocoInserido } from './separar-bloco-inserido';
import type { EstadoDeEdicao } from './aplicar-comando';
import {
  formatacaoAtiva,
  linhasSelecionadas,
  marcaSelecionada,
  prefixo,
  type Alternancia,
} from './estado-da-formatacao';

export function retirarMarca(estado: EstadoDeEdicao, tamanho: number): EstadoDeEdicao | undefined {
  const marca = marcaSelecionada(estado, tamanho);
  if (!marca) return undefined;
  const { inicio, fim } = marca;
  const texto =
    estado.texto.slice(0, inicio) +
    estado.texto.slice(inicio + tamanho, fim) +
    estado.texto.slice(fim + tamanho);
  const ajustar = (posicao: number) => Math.max(inicio, Math.min(posicao - tamanho, fim - tamanho));
  return { texto, inicio: ajustar(estado.inicio), fim: ajustar(estado.fim) };
}

function novoPrefixo(comando: Alternancia, indice: number): string {
  if (comando === 'numerada') return `${indice + 1}. `;
  return { titulo: '# ', subtitulo: '## ', lista: '- ', negrito: '', italico: '' }[comando];
}

type Transformacao = {
  estado: EstadoDeEdicao;
  inicio: number;
  deslocamento: number;
  novoInicio: number;
  novoFim: number;
  desligar: boolean;
  comando: Alternancia;
};

function transformarLinha(dados: Transformacao, linha: string, indice: number): string {
  if (indice % 2) {
    dados.deslocamento += linha.length;
    return linha;
  }
  const anterior = prefixo(linha);
  const proximo = dados.desligar ? '' : novoPrefixo(dados.comando, indice / 2);
  const posicao = dados.inicio + dados.deslocamento;
  dados.novoInicio += ajustarPosicao(dados.estado.inicio, posicao, anterior.length, proximo.length);
  dados.novoFim += ajustarPosicao(dados.estado.fim, posicao, anterior.length, proximo.length);
  dados.deslocamento += linha.length;
  return proximo + linha.slice(anterior.length);
}

function criarTransformacao(
  estado: EstadoDeEdicao,
  inicio: number,
  comando: Alternancia,
): Transformacao {
  return {
    estado,
    inicio,
    deslocamento: 0,
    novoInicio: estado.inicio,
    novoFim: estado.fim,
    desligar: formatacaoAtiva(estado, comando),
    comando,
  };
}

export function alternarBloco(estado: EstadoDeEdicao, comando: Alternancia): EstadoDeEdicao {
  const [inicio, fim] = linhasSelecionadas(estado);
  const dados = criarTransformacao(estado, inicio, comando);
  const alteradas = estado.texto
    .slice(inicio, fim)
    .split(/(\r?\n)/)
    .map((linha, i) => transformarLinha(dados, linha, i))
    .join('');
  return finalizarBloco(dados, fim, alteradas);
}

function finalizarBloco(dados: Transformacao, fim: number, alteradas: string): EstadoDeEdicao {
  const { estado, inicio } = dados;
  const resultado = {
    texto: estado.texto.slice(0, inicio) + alteradas + estado.texto.slice(fim),
    inicio: dados.novoInicio,
    fim: dados.novoFim,
  };
  return dados.desligar
    ? resultado
    : separarBlocoInserido(resultado, inicio, inicio + alteradas.length);
}

function ajustarPosicao(
  posicao: number,
  inicio: number,
  removidos: number,
  inseridos: number,
): number {
  if (posicao < inicio) return 0;
  return inseridos - Math.min(removidos, posicao - inicio);
}
