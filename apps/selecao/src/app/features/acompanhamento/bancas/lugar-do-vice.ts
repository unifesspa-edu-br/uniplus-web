import type {
  ComposicaoDaBancaDto,
  DesignacaoDaComposicaoDto,
  SubstituicaoNaBancaDto,
} from '@uniplus/shared-data/selecao';
import { FuncaoNaBancaCodigo, TitularidadeNaBancaCodigo } from '@uniplus/shared-data/selecao';

import { ehPresidencia } from './opcoes-da-substituicao';
import {
  designacaoDe,
  estaDesignada,
  substituicaoAindaTemEfeito,
  substituicaoEmCurso,
} from './situacao-da-composicao';

/** Trecho de uma substituição da presidência em que o lugar do vice está sem substituto. */
export interface LugarDoViceSemSubstituto {
  readonly vice: DesignacaoDaComposicaoDto;
  readonly inicio: string;
  readonly fim: string;
}

interface Periodo {
  readonly inicio: number;
  readonly fim: number;
}

const MINUTO = 60_000;

function periodoDe(substituicao: SubstituicaoNaBancaDto): Periodo {
  return {
    inicio: Date.parse(substituicao.iniciadaEm),
    fim: Date.parse(substituicao.encerradaEm),
  };
}

// O formulário informa o período em minutos. Arredondar para dentro do trecho evita que o período
// preenchido invada uma substituição encerrada no meio de um minuto, o que a API recusa.
function emMinutosInteiros({ inicio, fim }: Periodo): Periodo {
  return {
    inicio: Math.ceil(inicio / MINUTO) * MINUTO,
    fim: Math.floor(fim / MINUTO) * MINUTO,
  };
}

/** Os trechos do período que nenhuma cobertura alcança, inclusive os vazios. */
function trechosSemCobertura(periodo: Periodo, coberturas: readonly Periodo[]): Periodo[] {
  const trechos: Periodo[] = [];
  let livreDesde = periodo.inicio;
  for (const cobertura of [...coberturas].sort((a, b) => a.inicio - b.inicio)) {
    trechos.push({ inicio: livreDesde, fim: Math.min(cobertura.inicio, periodo.fim) });
    livreDesde = Math.max(livreDesde, cobertura.fim);
  }
  return [...trechos, { inicio: livreDesde, fim: periodo.fim }];
}

function substituicoesDe(
  composicao: ComposicaoDaBancaDto,
  designacaoId: string,
): readonly SubstituicaoNaBancaDto[] {
  // A cancelada antes de começar tem o fim igual ao início e não cobre trecho algum.
  return composicao.substituicoes.filter(
    (item) =>
      item.designacaoSubstituidaId === designacaoId &&
      Date.parse(item.encerradaEm) > Date.parse(item.iniciadaEm),
  );
}

function trechosDaSubstituicao(
  composicao: ComposicaoDaBancaDto,
  daPresidencia: SubstituicaoNaBancaDto,
): readonly (Periodo & { readonly vice: DesignacaoDaComposicaoDto })[] {
  const vice = designacaoDe(composicao, daPresidencia.designacaoSubstitutaId);
  if (vice === undefined || !estaDesignada(vice)) return [];
  const coberturas = substituicoesDe(composicao, vice.designacaoId).map(periodoDe);
  return trechosSemCobertura(periodoDe(daPresidencia), coberturas)
    .map(emMinutosInteiros)
    .map((trecho) => ({ ...trecho, vice }));
}

function substituicoesDaPresidencia(
  composicao: ComposicaoDaBancaDto,
): readonly SubstituicaoNaBancaDto[] {
  return composicao.substituicoes.filter(
    (item) =>
      ehPresidencia(composicao, item.designacaoSubstituidaId) &&
      substituicaoAindaTemEfeito(composicao, item),
  );
}

/**
 * O primeiro trecho, ainda por terminar, em que quem substitui a presidência não tem substituto no
 * próprio lugar. Devolve `null` quando as substituições da presidência que ainda valem estão
 * cobertas.
 */
export function periodoSemSubstitutoDoVice(
  composicao: ComposicaoDaBancaDto,
): LugarDoViceSemSubstituto | null {
  const agora = Date.parse(composicao.consultadaEm);
  const [primeiro] = substituicoesDaPresidencia(composicao)
    .flatMap((item) => trechosDaSubstituicao(composicao, item))
    .filter((trecho) => trecho.fim > trecho.inicio && trecho.fim > agora)
    .sort((a, b) => a.inicio - b.inicio);
  if (primeiro === undefined) return null;
  return {
    vice: primeiro.vice,
    inicio: new Date(primeiro.inicio).toISOString(),
    fim: new Date(primeiro.fim).toISOString(),
  };
}

/**
 * As substituições do lugar do vice que continuam valendo se a substituição da presidência for
 * encerrada: as do próprio vice no mesmo período, que ainda têm efeito.
 */
export function substituicoesQueSeguemNoLugarDoVice(
  composicao: ComposicaoDaBancaDto,
  daPresidencia: SubstituicaoNaBancaDto,
): readonly SubstituicaoNaBancaDto[] {
  const alvo = periodoDe(daPresidencia);
  return substituicoesDe(composicao, daPresidencia.designacaoSubstitutaId)
    .filter((item) => substituicaoAindaTemEfeito(composicao, item))
    .filter((item) => periodoDe(item).inicio < alvo.fim && alvo.inicio < periodoDe(item).fim)
    .sort((a, b) => periodoDe(a).inicio - periodoDe(b).inicio);
}

function estaSubstituidaSemSubstituir(
  composicao: ComposicaoDaBancaDto,
  designacaoId: string,
): boolean {
  const emCurso = composicao.substituicoes.filter((item) => substituicaoEmCurso(composicao, item));
  return (
    emCurso.some((item) => item.designacaoSubstituidaId === designacaoId) &&
    !emCurso.some((item) => item.designacaoSubstitutaId === designacaoId)
  );
}

function ehViceDisponivel(
  composicao: ComposicaoDaBancaDto,
  designacao: DesignacaoDaComposicaoDto,
): boolean {
  const { vigenteAte } = designacao;
  return (
    designacao.funcao.codigo === FuncaoNaBancaCodigo.VICE_PRESIDENCIA &&
    designacao.titularidade.codigo === TitularidadeNaBancaCodigo.TITULAR &&
    estaDesignada(designacao) &&
    (vigenteAte === null || Date.parse(vigenteAte) > Date.parse(composicao.consultadaEm)) &&
    !estaSubstituidaSemSubstituir(composicao, designacao.designacaoId)
  );
}

/**
 * A composição confirmada não tem quem assuma a presidência: falta vice titular designado, a
 * designação dele já terminou ou ele está ausente, substituído sem estar na presidência.
 */
export function semViceDisponivel(composicao: ComposicaoDaBancaDto): boolean {
  return (
    composicao.designacoes.some(estaDesignada) &&
    !composicao.designacoes.some((item) => ehViceDisponivel(composicao, item))
  );
}
