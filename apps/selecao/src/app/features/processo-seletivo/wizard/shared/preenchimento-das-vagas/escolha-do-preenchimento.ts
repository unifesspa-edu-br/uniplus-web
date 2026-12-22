import type { RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import type { RegraEscolhida } from '../../documento/regra-escolhida';
import type { OpcoesDoPreenchimento } from './opcoes-do-preenchimento';

export interface PreenchimentoEscolhido {
  readonly regraDeOcupacao: RegraEscolhida | null;
  readonly regraDoQuadro: RegraEscolhida | null;
  readonly regraDoMomento: RegraEscolhida | null;
  readonly ordemDeOcupacao: readonly string[];
}

function encontrar(
  regra: RegraEscolhida | null | undefined,
  opcoes: readonly RegraCatalogoDto[],
): RegraCatalogoDto | undefined {
  return opcoes.find((r) => r.codigo === regra?.codigo && r.versao === regra.versao);
}

export function avisoDaRegraDoMomento(
  regraEscolhida: RegraEscolhida | null | undefined,
  opcoesDeMomento: readonly RegraCatalogoDto[],
): string | null {
  return opcoesDeMomento.length > 0 && !encontrar(regraEscolhida, opcoesDeMomento)
    ? 'Escolha a regra do momento do remanejamento. Ela é necessária para publicar.'
    : null;
}

function escolher(
  atual: RegraEscolhida | null,
  opcoes: readonly RegraCatalogoDto[],
  obrigatoria = true,
): RegraEscolhida | null {
  const regra =
    encontrar(atual, opcoes) ?? (obrigatoria && opcoes.length === 1 ? opcoes[0] : undefined);
  return regra ? { codigo: regra.codigo, versao: regra.versao } : null;
}

export function mesmaRegra(a: RegraEscolhida | null, b: RegraEscolhida | null): boolean {
  return a === b || (a !== null && b !== null && a.codigo === b.codigo && a.versao === b.versao);
}

function ordemAberta(atual: readonly string[], conjunto: readonly string[]): readonly string[] {
  return [...new Set([...atual.filter((codigo) => conjunto.includes(codigo)), ...conjunto])];
}

function mudouEscolha(atual: PreenchimentoEscolhido, escolha: PreenchimentoEscolhido): boolean {
  return (
    !mesmaRegra(atual.regraDeOcupacao, escolha.regraDeOcupacao) ||
    !mesmaRegra(atual.regraDoQuadro, escolha.regraDoQuadro) ||
    !mesmaRegra(atual.regraDoMomento, escolha.regraDoMomento) ||
    atual.ordemDeOcupacao.length !== escolha.ordemDeOcupacao.length ||
    atual.ordemDeOcupacao.some((codigo, indice) => codigo !== escolha.ordemDeOcupacao[indice])
  );
}

export function refazerEscolhas(
  atual: PreenchimentoEscolhido,
  opcoes: OpcoesDoPreenchimento,
): { escolha: PreenchimentoEscolhido; mudou: boolean } {
  const regraDeOcupacao = escolher(atual.regraDeOcupacao, opcoes.ocupacao);
  const regraDoQuadro = escolher(atual.regraDoQuadro, opcoes.quadro);
  const regraDoMomento = escolher(atual.regraDoMomento, opcoes.momento, false);
  const ocupacao = encontrar(regraDeOcupacao, opcoes.ocupacao);
  const ordemDeOcupacao =
    ocupacao && ocupacao.ordemDeOcupacao == null
      ? ordemAberta(atual.ordemDeOcupacao, opcoes.conjunto)
      : [];
  const escolha = { regraDeOcupacao, regraDoQuadro, regraDoMomento, ordemDeOcupacao };
  return { escolha, mudou: mudouEscolha(atual, escolha) };
}

function copiarQuadro(quadro: RegraCatalogoDto) {
  return (quadro.quadroDeRemanejamento ?? []).map((linha) => ({
    ...linha,
    destinos: [...linha.destinos],
  }));
}

function montarBloco(
  ocupacao: RegraCatalogoDto,
  quadro: RegraCatalogoDto,
  momento?: RegraCatalogoDto,
) {
  return {
    regraDeOcupacao: { codigo: ocupacao.codigo, versao: ocupacao.versao },
    ordemDeOcupacao: [...(ocupacao.ordemDeOcupacao ?? [])],
    regraDoQuadroDeRemanejamento: { codigo: quadro.codigo, versao: quadro.versao },
    quadroDeRemanejamento: copiarQuadro(quadro),
    ...(momento && {
      regraDoMomentoDoRemanejamento: { codigo: momento.codigo, versao: momento.versao },
    }),
  };
}

export function blocoDoPreenchimento(
  escolha: PreenchimentoEscolhido,
  opcoes: OpcoesDoPreenchimento,
) {
  const ocupacao = encontrar(escolha.regraDeOcupacao, opcoes.ocupacao);
  const quadro = encontrar(escolha.regraDoQuadro, opcoes.quadro);
  const momento = encontrar(escolha.regraDoMomento, opcoes.momento);
  // A gravação do quadro aberto depende da decisão sobre as linhas do cadastro.
  if (!ocupacao?.ordemDeOcupacao || !quadro?.quadroDeRemanejamento) return null;
  if (escolha.regraDoMomento && !momento) return null;
  return montarBloco(ocupacao, quadro, momento);
}
