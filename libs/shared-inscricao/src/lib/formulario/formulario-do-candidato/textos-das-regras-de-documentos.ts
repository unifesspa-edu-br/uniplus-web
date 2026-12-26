import { TODOS_OS_ITENS, QUANTIDADE_MINIMA_DE_ITENS } from './documentos-avaliados';
import type { GrupoDeDocumentos, ItemDeComprovacao } from './regras-de-documentos';

/** O grupo em que bastam algumas das alternativas. */
export function ehEscolha(elemento: GrupoDeDocumentos): boolean {
  return elemento.forma === QUANTIDADE_MINIMA_DE_ITENS && elemento.minimo < elemento.itens.length;
}

export interface TextoDaUnidade {
  readonly texto: string;
  /** Junta mais de um item: entre outros, pede delimitação. */
  readonly composto: boolean;
}

/**
 * Como a unidade se diz: o documento pelo nome, o conjunto com "e", a escolha com "ou" — "2 entre A, B
 * e C" quando há quantidade mínima —, com a parte contida em outra delimitada: "RG ou CNH, ou Passaporte".
 */
export function textoDaUnidade(elemento: ItemDeComprovacao): TextoDaUnidade {
  if (elemento.forma === 'DOCUMENTO') return { texto: elemento.documento.rotulo, composto: false };
  const partes = elemento.itens.map(textoDaUnidade);
  if (partes.length === 1) return partes[0];
  if (!ehEscolha(elemento)) return { texto: enumerar(partes), composto: true };
  const { minimo } = elemento;
  const alternativas = textoDasAlternativas(elemento);
  return { texto: minimo > 1 ? `${minimo} entre ${alternativas}` : alternativas, composto: true };
}

/** As alternativas de uma escolha, sem a quantidade: "RG ou CNH"; "A, B e C". */
export function textoDasAlternativas({ itens, minimo }: GrupoDeDocumentos): string {
  const partes = itens.map(textoDaUnidade);
  return minimo > 1 ? enumerar(partes) : juntarComOu(partes);
}

/** Com "e" antes da última parte; entre partes compostas, com ponto e vírgula. */
function enumerar(partes: readonly TextoDaUnidade[]): string {
  const algumComposto = partes.some((p) => p.composto);
  return juntar(partes, algumComposto ? '; ' : ', ', algumComposto ? '; e ' : ' e ');
}

function juntarComOu(partes: readonly TextoDaUnidade[]): string {
  return partes.reduce(
    (dito, parte, i) =>
      i === 0
        ? parte.texto
        : `${dito}${parte.composto || partes[i - 1].composto ? ', ou ' : ' ou '}${parte.texto}`,
    '',
  );
}

function juntar(partes: readonly TextoDaUnidade[], separador: string, ultimo: string): string {
  const textos = partes.map((p) => p.texto);
  return textos.length === 1
    ? textos[0]
    : `${textos.slice(0, -1).join(separador)}${ultimo}${textos.at(-1)}`;
}

/** Se as alternativas do grupo são documentos, e não conjuntos deles. */
export function soDeDocumentos({ itens }: GrupoDeDocumentos): boolean {
  return itens.every((i) => i.forma === 'DOCUMENTO');
}

/** O que a escolha de um grupo diz ao candidato. */
export function textoDoGrupo(elemento: GrupoDeDocumentos): string {
  if (elemento.deCadaIntegrante) return 'De cada integrante:';
  const texto = textoDaEscolha(elemento);
  return elemento.integrante === null ? texto : `${elemento.integrante}: ${texto}`;
}

function textoDaEscolha(elemento: GrupoDeDocumentos): string {
  const total = elemento.itens.length;
  if (elemento.forma === TODOS_OS_ITENS || elemento.minimo >= total) {
    return total === 1 ? 'Envie o documento abaixo:' : 'Envie todos estes documentos, juntos:';
  }
  const soDocumentos = soDeDocumentos(elemento);
  if (elemento.minimo === 1) {
    return soDocumentos
      ? 'Envie um dos documentos abaixo, à sua escolha:'
      : 'Envie uma das opções abaixo, à sua escolha:';
  }
  return soDocumentos
    ? `Envie ${elemento.minimo} dos documentos abaixo, à sua escolha:`
    : `Envie ${elemento.minimo} das opções abaixo, à sua escolha:`;
}
