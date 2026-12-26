import {
  chaveDaExigencia,
  type DocumentoAvaliado,
  QUANTIDADE_MINIMA_DE_ITENS,
} from './documentos-avaliados';
import type { ContagemDosObrigatorios } from './documentos-que-faltam';
import { apontaODocumento, ehCampoDeDocumento } from './envio-de-documentos';
import type { GrupoApresentado } from './formulario-do-candidato.model';
import { titulosDasOcorrencias } from './interpretador/ocorrencia-do-candidato';
import {
  chaveDeTodos,
  documentosDosItens,
  type ItemDeComprovacao,
  nivelDaRepeticao,
  type Ocorrencias,
  regrasDeDocumentos,
  tituloDoDocumento,
} from './regras-de-documentos';

/** Os documentos de uma pessoa da lista, com a estrutura de regras que vale só para ela. */
export interface DocumentosDaPessoa {
  readonly ocorrenciaId: string;
  readonly titulo: string;
  readonly regras: readonly ItemDeComprovacao[];
}

export interface DocumentosPorPessoa {
  readonly pessoas: readonly DocumentosDaPessoa[];
  /**
   * O que não é de uma pessoa só: o documento sem pessoa indicada, o de pessoas ainda não informadas
   * e o da escolha única que vale para várias.
   */
  readonly semPessoa: readonly ItemDeComprovacao[];
}

/**
 * Os documentos pedidos, separados pela pessoa a que se ligam, na ordem em que o formulário as lista.
 * Cada documento fica num lugar só.
 */
export function documentosPorPessoa(
  documentos: readonly DocumentoAvaliado[],
  gruposDoFormulario: readonly GrupoApresentado[],
  ocorrencias: Ocorrencias,
): DocumentosPorPessoa {
  const nomes = nomesDasPessoas(gruposDoFormulario, ocorrencias);
  const emRegras = (lista: readonly DocumentoAvaliado[]) =>
    regrasDeDocumentos(lista, gruposDoFormulario, ocorrencias);
  const deUmaPessoa = documentos.filter((d) => ehDeUmaPessoaSo(d, nomes));
  const pessoas = [...nomes].flatMap(([ocorrenciaId, titulo]) => {
    const dela = deUmaPessoa.filter((d) => d.ocorrenciaId === ocorrenciaId).map(desdeARepeticao);
    return dela.length === 0 ? [] : [{ ocorrenciaId, titulo, regras: emRegras(dela) }];
  });
  return { pessoas, semPessoa: emRegras(documentos.filter((d) => !deUmaPessoa.includes(d))) };
}

/** As regras na ordem em que a tela as mostra: o que não é de uma pessoa só e, depois, o de cada uma. */
export function regrasNaOrdemDaTela({
  semPessoa,
  pessoas,
}: DocumentosPorPessoa): readonly ItemDeComprovacao[] {
  return [...semPessoa, ...pessoas.flatMap((pessoa) => pessoa.regras)];
}

/**
 * As mesmas listas, sem o texto da situação no documento de que alguma exigência não tem situação
 * conhecida: é o caso da retirada de um arquivo que a avaliação ainda não considera.
 */
export function semSituacaoDesconhecida(
  { semPessoa, pessoas }: DocumentosPorPessoa,
  situacoes: Readonly<Record<string, unknown>>,
): DocumentosPorPessoa {
  const conhecida = (item: ItemDeComprovacao) => comSituacaoConhecida(item, situacoes);
  return {
    semPessoa: semPessoa.map(conhecida),
    pessoas: pessoas.map((pessoa) => ({ ...pessoa, regras: pessoa.regras.map(conhecida) })),
  };
}

function comSituacaoConhecida(
  item: ItemDeComprovacao,
  situacoes: Readonly<Record<string, unknown>>,
): ItemDeComprovacao {
  if (item.forma !== 'DOCUMENTO') {
    return { ...item, itens: item.itens.map((i) => comSituacaoConhecida(i, situacoes)) };
  }
  const desconhecida = item.documento.exigidas.some(({ chave }) => !(chave in situacoes));
  return desconhecida ? { ...item, documento: { ...item.documento, situacao: null } } : item;
}

/**
 * O nome de cada documento com a pessoa de quem se pede, na ordem em que a tela os mostra. O item que
 * junta os integrantes guarda, aqui, um nome por integrante.
 */
export function titulosNaOrdemDaLista(
  documentos: readonly DocumentoAvaliado[],
  gruposDoFormulario: readonly GrupoApresentado[],
  ocorrencias: Ocorrencias,
): ReadonlyMap<DocumentoAvaliado, string> {
  const porPessoa = documentosPorPessoa(documentos, gruposDoFormulario, ocorrencias);
  const itens = documentosDosItens(regrasNaOrdemDaTela(porPessoa));
  const posicao = new Map(itens.map((item, i) => [item.chave, i]));
  const posicaoDe = (d: DocumentoAvaliado): number =>
    posicao.get(chaveDaExigencia(d)) ?? posicao.get(chaveDeTodos(d)) ?? itens.length;
  const titulos = [...documentos]
    .sort((a, b) => posicaoDe(a) - posicaoDe(b))
    .flatMap((d) => tituloDoDocumento(d, gruposDoFormulario, ocorrencias));
  return new Map(titulos);
}

/** O nome de cada pessoa informada, pela ocorrência dela. */
function nomesDasPessoas(
  gruposDoFormulario: readonly GrupoApresentado[],
  ocorrencias: Ocorrencias,
): ReadonlyMap<string, string> {
  return new Map(
    gruposDoFormulario.flatMap((grupo) => {
      const lista = ocorrencias[grupo.codigo] ?? [];
      const respostas = lista.map((o) => o.respostas);
      const nomes = titulosDasOcorrencias(grupo, respostas);
      return lista.map((o, i) => [o.id, nomes[i]] as const);
    }),
  );
}

/** Onde a repetição por pessoa começa: no primeiro grupo que a declara ou, sem ele, no documento. */
function inicioDaRepeticao(documento: DocumentoAvaliado): number {
  const nivel = nivelDaRepeticao(documento);
  return nivel < 0 ? documento.grupos.length : nivel;
}

/** A escolha acima da repetição é feita uma vez para várias pessoas: o documento não é de uma só. */
function ehDeUmaPessoaSo(
  documento: DocumentoAvaliado,
  pessoas: ReadonlyMap<string, string>,
): boolean {
  const acima = documento.grupos.slice(0, inicioDaRepeticao(documento));
  return (
    pessoas.has(documento.ocorrenciaId ?? '') &&
    !acima.some((grupo) => grupo.forma.codigo === QUANTIDADE_MINIMA_DE_ITENS)
  );
}

/** No grupo da pessoa ficam só os grupos da repetição para dentro; os de fora juntam as pessoas. */
function desdeARepeticao(documento: DocumentoAvaliado): DocumentoAvaliado {
  return { ...documento, grupos: documento.grupos.slice(inicioDaRepeticao(documento)) };
}

/** Se o campo aponta um documento do grupo desta pessoa, ainda que não exigido. */
export function temODocumento(
  { ocorrenciaId, regras }: DocumentosDaPessoa,
  campo: string,
): boolean {
  return (
    ehCampoDeDocumento(campo) &&
    documentosDosItens(regras).some(({ chave }) =>
      apontaODocumento(campo, { exigenciaId: chave.split(':')[0], ocorrenciaId }),
    )
  );
}

/** "Marina: faltam 3 de 7, 1 em verificação"; sem contagem ou sem nada a dizer, só o nome. */
export function tituloDoGrupoDaPessoa(
  nome: string,
  contagem: ContagemDosObrigatorios | null,
): string {
  if (contagem === null) return nome;
  const { total, emVerificacao, recusados } = contagem;
  const partes = [
    total > 0 ? textoDosObrigatorios(contagem) : '',
    emVerificacao > 0 ? `${emVerificacao} em verificação` : '',
    recusados > 0 ? `${recusados} ${recusados === 1 ? 'recusado' : 'recusados'}` : '',
  ].filter(Boolean);
  return partes.length === 0 ? nome : `${nome}: ${partes.join(', ')}`;
}

/** Sem nada a enviar, o enviado pode ser menos que o total: há o que já não se envia. */
function textoDosObrigatorios({ total, enviados, faltam }: ContagemDosObrigatorios): string {
  if (faltam > 0) return `${faltam === 1 ? 'falta' : 'faltam'} ${faltam} de ${total}`;
  return `${enviados} de ${total} ${total === 1 ? 'enviado' : 'enviados'}`;
}
