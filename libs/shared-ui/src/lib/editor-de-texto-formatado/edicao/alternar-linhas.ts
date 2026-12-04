import type { EstadoDeEdicao } from './aplicar-comando';
import { retirarMarca } from './alternar-formatacao';
import { linhasSelecionadas, marcaSelecionada } from './estado-da-formatacao';
import { separarConteudo } from './prefixos-de-bloco';

function estadosDasLinhas(estado: EstadoDeEdicao): EstadoDeEdicao[] {
  const [inicio, fim] = linhasSelecionadas(estado);
  let posicao = inicio;
  const partes = estado.texto.slice(inicio, fim).split(/(\r?\n)/);
  return partes.flatMap((texto) => {
    const linha = {
      texto,
      inicio: Math.max(0, estado.inicio - posicao),
      fim: Math.min(texto.length, estado.fim - posicao),
    };
    posicao += texto.length;
    return separarConteudo(linha);
  });
}

function alterarLinha(linha: EstadoDeEdicao, tamanho: number, desligar: boolean): EstadoDeEdicao {
  if (!linha.texto.trim() || linha.inicio >= linha.fim) return linha;
  const ativa = marcaSelecionada(linha, tamanho);
  if (desligar) return retirarMarca(linha, tamanho) ?? linha;
  if (ativa) return linha;
  const marca = '*'.repeat(tamanho);
  const texto =
    linha.texto.slice(0, linha.inicio) +
    marca +
    linha.texto.slice(linha.inicio, linha.fim) +
    marca +
    linha.texto.slice(linha.fim);
  return { texto, inicio: linha.inicio + tamanho, fim: linha.fim + tamanho };
}

function textoAlterado(estado: EstadoDeEdicao, alteradas: EstadoDeEdicao[]): string {
  const [inicio, fim] = linhasSelecionadas(estado);
  return (
    estado.texto.slice(0, inicio) +
    alteradas.map((linha) => linha.texto).join('') +
    estado.texto.slice(fim)
  );
}

function posicaoAlterada(
  linhas: EstadoDeEdicao[],
  alteradas: EstadoDeEdicao[],
  inicio: number,
  primeira: boolean,
): number {
  const selecionada = (linha: EstadoDeEdicao) => !!linha.texto.trim() && linha.inicio < linha.fim;
  const indice = primeira
    ? linhas.findIndex(selecionada)
    : linhas.length - 1 - [...linhas].reverse().findIndex(selecionada);
  const deslocamento = alteradas
    .slice(0, indice)
    .reduce((total, linha) => total + linha.texto.length, inicio);
  return deslocamento + (primeira ? alteradas[indice].inicio : alteradas[indice].fim);
}

function montarResultado(
  estado: EstadoDeEdicao,
  linhas: EstadoDeEdicao[],
  alteradas: EstadoDeEdicao[],
): EstadoDeEdicao {
  const [inicio] = linhasSelecionadas(estado);
  return {
    texto: textoAlterado(estado, alteradas),
    inicio: posicaoAlterada(linhas, alteradas, inicio, true),
    fim: posicaoAlterada(linhas, alteradas, inicio, false),
  };
}

export function alternarLinhas(
  estado: EstadoDeEdicao,
  tamanho: number,
): EstadoDeEdicao | undefined {
  const linhas = estadosDasLinhas(estado);
  const selecionadas = linhas.filter((linha) => linha.texto.trim() && linha.inicio < linha.fim);
  if (!selecionadas.some((linha) => marcaSelecionada(linha, tamanho))) return undefined;
  const desligar = selecionadas.every((linha) => marcaSelecionada(linha, tamanho));
  return montarResultado(
    estado,
    linhas,
    linhas.map((linha) => alterarLinha(linha, tamanho, desligar)),
  );
}
