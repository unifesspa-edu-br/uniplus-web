import type { DocumentoAvaliado } from './documentos-avaliados';
import { QUANTIDADE_MINIMA_DE_ITENS } from './documentos-avaliados';
import type { ContagemDosObrigatorios } from './documentos-que-faltam';
import { apontaODocumento, ehCampoDeDocumento } from './envio-de-documentos';
import type { GrupoApresentado } from './formulario-do-candidato.model';
import { titulosDasOcorrencias } from './interpretador/ocorrencia-do-candidato';
import type { OcorrenciaSimulada } from './interpretador/regras-do-formulario';
import {
  documentosDosItens,
  type ItemDeComprovacao,
  nivelDaRepeticao,
  regrasDeDocumentos,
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

type Ocorrencias = Readonly<Record<string, readonly OcorrenciaSimulada[]>>;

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
