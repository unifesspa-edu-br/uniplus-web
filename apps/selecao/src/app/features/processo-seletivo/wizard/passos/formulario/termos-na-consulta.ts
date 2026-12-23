import type { FormularioDto } from '@uniplus/shared-data/selecao';
import {
  OBRIGATORIEDADE_QUANDO,
  deClausulasDoWire,
  resumoDaRegra,
  termosEmOrdem,
  type ConteudoDoFormulario,
  type DadoEscolhivel,
  type PredicadoNoWire,
  type TermoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

import { obrigatoriedadeDe } from './leitura-do-formulario';

/** O termo exigido como a consulta o lê: o que o processo fixou, e não o que o cadastro tem hoje. */
export interface TermoNaConsulta {
  readonly codigo: string;
  readonly nome: string;
  readonly versao: string;
  readonly aceite: string;
  /** A condição de exibição; nulo quando o termo aparece sempre. */
  readonly condicao: string | null;
}

type DadosParaLeitura = ReadonlyMap<string, DadoEscolhivel> | null;

/** A versão do termo com o nome e o número que o processo copiou do cadastro ao exigi-la. */
export type VersaoFixada = FormularioDto['termos'][number]['termo'];

/** Sem o catálogo de dados, a condição se diz sem os nomes dos dados. */
function regraEmTexto(predicado: PredicadoNoWire, dados: DadosParaLeitura): string {
  return dados === null
    ? 'as condições da regra forem atendidas'
    : resumoDaRegra(deClausulasDoWire(predicado), dados);
}

function aceiteDe(termo: TermoDoFormulario, dados: DadosParaLeitura): string {
  const { tipo, predicado } = termo.regras.obrigatoriedade;
  if (tipo !== OBRIGATORIEDADE_QUANDO) return obrigatoriedadeDe(tipo);
  return `obrigatório quando ${regraEmTexto(predicado, dados)}`;
}

function condicaoDeExibicao(termo: TermoDoFormulario, dados: DadosParaLeitura): string | null {
  const { exibicao } = termo.regras;
  return deClausulasDoWire(exibicao).length === 0 ? null : regraEmTexto(exibicao, dados);
}

function termoLido(
  termo: TermoDoFormulario,
  fixadas: readonly VersaoFixada[],
  dados: DadosParaLeitura,
): TermoNaConsulta {
  const fixada = fixadas.find((versao) => versao.versaoId === termo.termo.versaoId);
  return {
    codigo: termo.codigo,
    nome: fixada?.conteudo.nome ?? termo.codigo,
    versao: fixada ? `Versão ${fixada.versaoNumero}` : 'Versão ainda não lida do processo',
    aceite: aceiteDe(termo, dados),
    condicao: condicaoDeExibicao(termo, dados),
  };
}

/**
 * Os termos que o formulário exige, na ordem gravada, com o nome e a versão lidos do processo. Sem
 * essa leitura, o código do termo no formulário ocupa o lugar do nome.
 */
export function termosNaConsulta(
  conteudo: ConteudoDoFormulario,
  fixadas: readonly VersaoFixada[],
  dados: DadosParaLeitura,
): readonly TermoNaConsulta[] {
  return termosEmOrdem(conteudo).map((termo) => termoLido(termo, fixadas, dados));
}
