import {
  OBRIGATORIEDADE_NUNCA,
  OBRIGATORIEDADE_QUANDO,
  OBRIGATORIEDADE_SEMPRE,
  deClausulasDoWire,
  resumoDaRegra,
  termosEmOrdem,
  type ConteudoDoFormulario,
  type DadoEscolhivel,
  type TermoDisponivel,
  type TermoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

/** O termo exigido como a consulta o lê: o que o processo fixou, não o que o cadastro tem de mais novo. */
export interface TermoNaConsulta {
  readonly codigo: string;
  readonly nome: string;
  readonly versao: string;
  readonly aceite: string;
  /** A condição de exibição; nulo quando o termo aparece sempre. */
  readonly condicao: string | null;
}

type DadosParaLeitura = ReadonlyMap<string, DadoEscolhivel> | null;

function versaoFixada(termo: TermoDoFormulario, disponivel: TermoDisponivel | undefined): string {
  const { versaoId } = termo.termo;
  const rotulo = disponivel?.versoes.find((versao) => versao.versaoId === versaoId)?.rotulo;
  return rotulo ?? `Versão fixada (identificador ${versaoId})`;
}

function aceiteDe(termo: TermoDoFormulario, dados: DadosParaLeitura): string {
  const { tipo, predicado } = termo.regras.obrigatoriedade;
  if (tipo === OBRIGATORIEDADE_SEMPRE) return 'obrigatório';
  if (tipo === OBRIGATORIEDADE_NUNCA) return 'opcional';
  if (tipo !== OBRIGATORIEDADE_QUANDO) return 'opcional';
  return `obrigatório quando ${resumoDaRegra(deClausulasDoWire(predicado), dados)}`;
}

function condicaoDeExibicao(termo: TermoDoFormulario, dados: DadosParaLeitura): string | null {
  const condicoes = deClausulasDoWire(termo.regras.exibicao);
  return condicoes.length === 0 ? null : resumoDaRegra(condicoes, dados);
}

function termoLido(
  termo: TermoDoFormulario,
  disponiveis: readonly TermoDisponivel[],
  dados: DadosParaLeitura,
): TermoNaConsulta {
  const disponivel = disponiveis.find((item) => item.termoId === termo.termo.termoId);
  return {
    codigo: termo.codigo,
    nome: disponivel?.nome ?? termo.codigo,
    versao: versaoFixada(termo, disponivel),
    aceite: aceiteDe(termo, dados),
    condicao: condicaoDeExibicao(termo, dados),
  };
}

/**
 * Os termos que o formulário exige, na ordem gravada. O nome vem do cadastro; sem ele (a leitura
 * falhou ou o termo saiu do cadastro), o código do termo no formulário ocupa o lugar.
 */
export function termosNaConsulta(
  conteudo: ConteudoDoFormulario,
  disponiveis: readonly TermoDisponivel[],
  dados: DadosParaLeitura,
): readonly TermoNaConsulta[] {
  return termosEmOrdem(conteudo).map((termo) => termoLido(termo, disponiveis, dados));
}
