import type { DocumentoAvaliado } from './documentos-avaliados';
import type { DocumentoNaTela, ItemDeComprovacao } from './regras-de-documentos';
import { ehEscolha, textoDaUnidade } from './textos-das-regras-de-documentos';

/** O que mudou num documento pedido, ou numa escolha entre documentos, de uma avaliação para outra. */
export interface MudancaNaLista {
  /** A exigência e a pessoa ou, na escolha, o grupo dela. */
  readonly id: string;
  readonly tipo: 'PASSOU' | 'DEIXOU' | 'MUDOU_A_ESCOLHA';
  readonly escolha: boolean;
  /** O nome do documento e o da pessoa; na escolha, as alternativas. */
  readonly texto: string;
}

/** Monta a estrutura de regras dos documentos com os integrantes que o formulário tem agora. */
export type MontagemDasRegras = (
  documentos: readonly DocumentoAvaliado[],
) => readonly ItemDeComprovacao[];

/**
 * O que mudou entre duas listas de documentos: cada documento fora de escolha, por integrante quando se
 * repete, e cada escolha inteira. A escolha que continua só muda quando muda o conteúdo dela — as
 * exigências e os integrantes, não o nome que eles têm na tela, que muda quando outro integrante sai. A
 * primeira avaliação não é mudança.
 *
 * As duas listas são montadas com os integrantes de agora. Assim, o que era de quem a pessoa tirou do
 * formulário fica fora das duas: foi ela quem tirou, e não há o que lhe dizer.
 */
export function mudancasNaLista(
  anteriores: readonly DocumentoAvaliado[] | null,
  atuais: readonly DocumentoAvaliado[] | null,
  emRegras: MontagemDasRegras,
): readonly MudancaNaLista[] {
  if (anteriores === null || atuais === null) return [];
  const antes = unidadesPorId(emRegras(anteriores));
  const depois = unidadesPorId(emRegras(atuais));
  return [...oQueEntrou(antes, depois), ...oQueSaiu(antes, depois)];
}

function unidadesPorId(regras: readonly ItemDeComprovacao[]): ReadonlyMap<string, Unidade> {
  return new Map(regras.flatMap(unidades).map((u) => [u.id, u]));
}

function oQueEntrou(
  antes: ReadonlyMap<string, Unidade>,
  depois: ReadonlyMap<string, Unidade>,
): readonly MudancaNaLista[] {
  return [...depois.values()].flatMap((atual) => {
    const anterior = antes.get(atual.id);
    if (!anterior) return [mudanca('PASSOU', atual)];
    return anterior.conteudo === atual.conteudo ? [] : [mudanca('MUDOU_A_ESCOLHA', atual)];
  });
}

function oQueSaiu(
  antes: ReadonlyMap<string, Unidade>,
  depois: ReadonlyMap<string, Unidade>,
): readonly MudancaNaLista[] {
  return [...antes.values()].filter((u) => !depois.has(u.id)).map((u) => mudanca('DEIXOU', u));
}

function mudanca(tipo: MudancaNaLista['tipo'], { id, escolha, texto }: Unidade): MudancaNaLista {
  return { id, tipo, escolha, texto };
}

/**
 * O que se compara: um documento pedido, ou uma escolha em que algo já é pedido. O conteúdo identifica
 * a estrutura e as exigências de cada integrante, sem o texto.
 */
interface Unidade {
  readonly id: string;
  readonly escolha: boolean;
  readonly texto: string;
  readonly conteudo: string;
}

function unidades(elemento: ItemDeComprovacao): readonly Unidade[] {
  if (elemento.forma === 'DOCUMENTO') return unidadesDoDocumento(elemento.documento);
  if (!ehEscolha(elemento)) return elemento.itens.flatMap(unidades);
  return algoPedido(elemento) ? [unidadeDaEscolha(elemento)] : [];
}

function unidadesDoDocumento(documento: DocumentoNaTela): readonly Unidade[] {
  return documento.exigidas.map((exigencia) => ({
    id: exigencia.chave,
    escolha: false,
    texto: exigencia.texto,
    conteudo: exigencia.chave,
  }));
}

function unidadeDaEscolha(elemento: Exclude<ItemDeComprovacao, { forma: 'DOCUMENTO' }>): Unidade {
  return {
    id: elemento.chave,
    escolha: true,
    texto: textoDaUnidade(elemento).texto,
    conteudo: conteudoDe(elemento),
  };
}

/** A estrutura da regra com as exigências de cada regra de documento — as do item juntado, uma por integrante. */
function conteudoDe(elemento: ItemDeComprovacao): string {
  if (elemento.forma === 'DOCUMENTO') return chavesDoDocumento(elemento.documento).join('+');
  return `${elemento.forma}${elemento.minimo}(${elemento.itens.map(conteudoDe).join(',')})`;
}

/** As chaves `exigência:ocorrência` da regra de documento: as do item juntado, ou a dela. */
function chavesDoDocumento(documento: DocumentoNaTela): readonly string[] {
  return documento.juntado ? documento.exigidas.map((e) => e.chave) : [documento.chave];
}

function algoPedido(elemento: ItemDeComprovacao): boolean {
  return elemento.forma === 'DOCUMENTO'
    ? elemento.documento.exigido
    : elemento.itens.some(algoPedido);
}
