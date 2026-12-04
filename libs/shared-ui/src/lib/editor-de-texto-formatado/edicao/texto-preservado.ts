import { ehRecusa, recusar, type Recusa } from './motivo-da-recusa';
import {
  lerTexto,
  type BlocoDoTexto,
  type TrechoDoTexto,
} from '@uniplus/shared-ui/texto-formatado';

function trechosVisiveis(trechos: TrechoDoTexto[], ignorarLinks = false): string {
  return trechos
    .map((trecho) => {
      if (trecho.tipo === 'quebraDeLinha') return '\n';
      if ('texto' in trecho) return trecho.texto;
      const conteudo = trechosVisiveis(trecho.trechos, ignorarLinks);
      return trecho.tipo === 'link' && !ignorarLinks
        ? `${conteudo}\u0000${trecho.endereco}\u0000`
        : conteudo;
    })
    .join('');
}

function blocoVisivel(bloco: BlocoDoTexto, ignorarLinks = false): string {
  if ('trechos' in bloco) return trechosVisiveis(bloco.trechos, ignorarLinks);
  if (bloco.tipo === 'naoAceito') return bloco.texto;
  if (bloco.tipo === 'destaque') return blocosVisiveis(bloco.blocos, ignorarLinks);
  if (bloco.tipo === 'lista')
    return bloco.itens.map((item) => blocosVisiveis(item, ignorarLinks)).join('');
  return [bloco.cabecalho, ...bloco.linhas]
    .flat()
    .map((item) => trechosVisiveis(item, ignorarLinks))
    .join('');
}

function blocosVisiveis(blocos: BlocoDoTexto[], ignorarLinks = false): string {
  return blocos.map((bloco) => blocoVisivel(bloco, ignorarLinks)).join('');
}

export function textoPreservado(antes: string, depois: string, ignorarLinks = false): boolean {
  return (
    blocosVisiveis(lerTexto(antes).blocos, ignorarLinks) ===
    blocosVisiveis(lerTexto(depois).blocos, ignorarLinks)
  );
}

export function insercaoVisivelPreservada(antes: string, depois: string, inicio: number): boolean {
  let marcador = 'UNIPLUSINSERCAOPADRAO';
  while (antes.includes(marcador)) marcador += 'X';
  const identificado = depois.slice(0, inicio) + marcador + depois.slice(inicio + 5);
  const visivel = blocosVisiveis(lerTexto(identificado).blocos);
  const partes = visivel.split(marcador);
  return (
    partes.length === 2 &&
    partes.join('') === blocosVisiveis(lerTexto(antes).blocos) &&
    partes.join('texto') === blocosVisiveis(lerTexto(depois).blocos)
  );
}

function textoLiteral(texto: string): string {
  return texto.replace(/\[((?:\\.|[^\]\\])*)\]\([^)]*\)/g, (_, rotulo: string) =>
    rotulo.replace(/\\([\\[\]*_`])/g, '$1').replace(/&amp;/g, '&'),
  );
}

function palavrasDoBloco(bloco: BlocoDoTexto): string {
  if ('trechos' in bloco) return trechosVisiveis(bloco.trechos, true);
  if (bloco.tipo === 'naoAceito') return textoLiteral(bloco.texto);
  if (bloco.tipo === 'destaque') return palavrasDosBlocos(bloco.blocos);
  if (bloco.tipo === 'lista') return bloco.itens.map(palavrasDosBlocos).join(' ');
  return [bloco.cabecalho, ...bloco.linhas]
    .flat()
    .map((celula) => trechosVisiveis(celula, true))
    .join(' ');
}

function palavrasDosBlocos(blocos: BlocoDoTexto[]): string {
  return blocos.map(palavrasDoBloco).join(' ');
}

export function palavrasPreservadas(antes: string, depois: string, isencao = ''): boolean {
  const normalizar = (texto: string) => {
    const citacao = texto.replace(/^[ \t]*>.*$/gm, textoLiteral);
    return palavrasDosBlocos(lerTexto(citacao).blocos)
      .replaceAll(isencao || '\u0000', '')
      .replace(/\s+/g, ' ')
      .trim();
  };
  return normalizar(antes) === normalizar(depois);
}

export function preservarPalavras<T extends { texto: string }>(
  estado: T,
  resultado: T,
): T | Recusa {
  return resultado.texto !== estado.texto && palavrasPreservadas(estado.texto, resultado.texto)
    ? resultado
    : recusar('mudaria-as-palavras');
}

function caracteresDoBloco(bloco: BlocoDoTexto): string {
  if ('trechos' in bloco) return trechosVisiveis(bloco.trechos, true).trim();
  if (bloco.tipo === 'naoAceito') return textoLiteral(bloco.texto).trim();
  if (bloco.tipo === 'destaque') return caracteresDosBlocos(bloco.blocos);
  if (bloco.tipo === 'lista') return bloco.itens.map(caracteresDosBlocos).join('');
  return [bloco.cabecalho, ...bloco.linhas]
    .flat()
    .map((celula) => trechosVisiveis(celula, true).trim())
    .join('');
}

function caracteresDosBlocos(blocos: BlocoDoTexto[]): string {
  return blocos.map(caracteresDoBloco).join('');
}

type EstadoComSelecao = { texto: string; inicio: number; fim: number };

export function preservarEnter<T extends EstadoComSelecao>(estado: T, resultado: T): T {
  if (estado.inicio !== estado.fim) return estado;
  const tamanho = resultado.texto.length - estado.texto.length;
  const insercao = resultado.texto.slice(estado.inicio, estado.inicio + tamanho);
  const removido =
    resultado.texto.slice(0, estado.inicio) + resultado.texto.slice(estado.inicio + tamanho);
  if (!/^\r?\n(?:[ \t]*(?:>[ \t]?)?[ \t]*(?:[-*+]|\d+[.)])[ \t]+)?$/.test(insercao)) {
    const preservado = preservarPalavras(estado, resultado);
    return ehRecusa(preservado) ? estado : preservado;
  }
  return removido === estado.texto &&
    caracteresVisiveis(estado.texto) === caracteresVisiveis(resultado.texto)
    ? resultado
    : estado;
}

function caracteresVisiveis(texto: string): string {
  return caracteresDosBlocos(lerTexto(texto).blocos);
}
