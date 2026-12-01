import {
  OrigemCandidatosCodigo,
  type LeiauteDoInepDto,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import type { WizardDraft } from '../../processo-seletivo.models';

/** O dado cujas opções são as edições do ENEM que o processo aceita. */
export const DADO_DA_EDICAO_DO_ENEM = 'EDICOES_DO_ENEM';
export const DADO_DAS_EDICOES_DO_ENEM = 'EDICOES_DO_ENEM';

/**
 * O processo declara as edições quando a nota vem do ENEM e o candidato se inscreve nele: é na
 * inscrição que ele escolhe a edição. O processo que só importa o resultado não as declara.
 */
export function declaraEdicoesDoEnem(draft: WizardDraft): boolean {
  return (
    draft.classificacao.baseadoEmEnem &&
    draft.identificacao.origemCandidatos === OrigemCandidatosCodigo.INSCRICAO_PROPRIA
  );
}

export function rotuloDaEdicao(ano: string): string {
  return `ENEM ${ano}`;
}

/** A configuração recebida conserva a ordem das opções. */
export function configuracaoDasEdicoesDoEnemDe(dto: ProcessoSeletivoDto) {
  return dto.opcoesDosDados?.find((dado) => dado.dadoCodigo === DADO_DAS_EDICOES_DO_ENEM);
}

export function edicoesDoEnemDe(dto: ProcessoSeletivoDto): readonly string[] {
  return configuracaoDasEdicoesDoEnemDe(dto)?.opcoes.map((opcao) => opcao.codigo) ?? [];
}

export function maximoDeEdicoesDoEnemDe(dto: ProcessoSeletivoDto): number | null {
  return configuracaoDasEdicoesDoEnemDe(dto)?.quantidadeMaximaDeEscolhas ?? null;
}

/** O ano digitado como edição a acrescentar, ou o motivo da recusa. */
export function anoDaEdicao(
  texto: string,
  declaradas: readonly string[],
  leiautes: readonly LeiauteDoInepDto[],
): { readonly ano: string } | { readonly recusa: string } {
  const ano = texto.trim();
  if (!/^\d{4}$/.test(ano)) return { recusa: 'Informe o ano com 4 algarismos.' };
  if (declaradas.includes(ano)) return { recusa: 'Esta edição já está na lista.' };
  if (!leiautes.some((leiaute) => cobreAno(leiaute, Number(ano))))
    return { recusa: 'Nenhum leiaute de retorno atende esta edição.' };
  return { ano };
}

function cobreAno(leiaute: LeiauteDoInepDto, ano: number): boolean {
  return (
    leiaute.primeiraEdicaoAtendida != null &&
    ano >= leiaute.primeiraEdicaoAtendida &&
    (leiaute.ultimaEdicaoAtendida == null || ano <= leiaute.ultimaEdicaoAtendida)
  );
}

/** O processo declara edições que o servidor ainda não tem: a lista do rascunho difere da gravada, inclusive só na ordem, que o servidor guarda. */
export function edicoesPorGravar(draft: WizardDraft, gravadas: readonly string[] | null): boolean {
  return (
    declaraEdicoesDoEnem(draft) &&
    (gravadas === null || !mesmaLista(draft.classificacao.edicoesEnem, gravadas))
  );
}

function mesmaLista(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((ano, indice) => ano === b[indice]);
}

/** As edições em ordem crescente, que é a ordem em que o candidato as vê. */
export function comEdicao(declaradas: readonly string[], ano: string): readonly string[] {
  return [...declaradas, ano].sort();
}

export function comoOpcoesDasEdicoes(
  anos: readonly string[],
): { readonly codigo: string; readonly rotulo: string }[] {
  return anos.map((ano) => ({ codigo: ano, rotulo: rotuloDaEdicao(ano) }));
}
