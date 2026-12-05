import type { EstadoDeEdicao } from './aplicar-comando';
import { ehRecusa, recusar, type Recusa } from './motivo-da-recusa';
import { rotuloSimples, temFormatacaoInline } from '@uniplus/shared-ui/texto-formatado';
import { palavrasPreservadas } from './texto-preservado';
import { separarConteudo } from './prefixos-de-bloco';

export function recusaDoLink(estado: EstadoDeEdicao): Recusa | undefined {
  return /[\r\n]/.test(estado.texto.slice(estado.inicio, estado.fim))
    ? recusar('link-em-varias-linhas')
    : undefined;
}

export function selecionarConteudo(estado: EstadoDeEdicao): EstadoDeEdicao {
  if (estado.inicio === estado.fim) return estado;
  const inicio = estado.texto.lastIndexOf('\n', estado.inicio - 1) + 1;
  const fim = estado.texto.indexOf('\n', estado.fim);
  const texto = estado.texto.slice(inicio, fim < 0 ? undefined : fim);
  const partes = separarConteudo({
    texto,
    inicio: estado.inicio - inicio,
    fim: estado.fim - inicio,
  });
  return primeiroConteudo(estado, partes, inicio);
}

function primeiroConteudo(
  estado: EstadoDeEdicao,
  partes: EstadoDeEdicao[],
  posicao: number,
): EstadoDeEdicao {
  for (const parte of partes) {
    if (parte.inicio < parte.fim)
      return { ...estado, inicio: posicao + parte.inicio, fim: posicao + parte.fim };
    posicao += parte.texto.length;
  }
  return estado;
}

export function criarLink(
  estado: EstadoDeEdicao,
  texto: string,
  endereco: string,
): EstadoDeEdicao | Recusa {
  const selecao = estado.texto.slice(estado.inicio, estado.fim);
  const padrao = !!selecao && texto === rotuloSimples(selecao);
  if (!padrao && !selecaoAceita(estado, selecao, endereco)) return recusar('rotulo-do-link');
  const rotulo = obterRotulo(selecao, texto, endereco, padrao);
  const resultado = inserirLink(estado, rotulo, endereco);
  return padrao && !palavrasPreservadas(estado.texto, resultado.texto)
    ? recusar('rotulo-do-link')
    : resultado;
}

function inserirLink(estado: EstadoDeEdicao, rotulo: string, endereco: string): EstadoDeEdicao {
  return {
    texto:
      estado.texto.slice(0, estado.inicio) +
      `[${rotulo}](${endereco})` +
      estado.texto.slice(estado.fim),
    inicio: estado.inicio + 1,
    fim: estado.inicio + 1 + rotulo.length,
  };
}

function obterRotulo(selecao: string, texto: string, endereco: string, padrao: boolean): string {
  return padrao && temFormatacaoInline(selecao)
    ? selecao
    : (texto || endereco).replace(/&/g, '&amp;').replace(/[\\[\]*_`|]/g, '\\$&');
}

function selecaoAceita(estado: EstadoDeEdicao, selecao: string, endereco: string): boolean {
  return !selecao || !ehRecusa(criarLink(estado, rotuloSimples(selecao), endereco));
}
