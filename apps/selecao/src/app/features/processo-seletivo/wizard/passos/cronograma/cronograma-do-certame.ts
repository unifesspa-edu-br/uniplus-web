import type { TipoFaseDto, PrecedenciaFaseDto } from '@uniplus/shared-data/configuracao';

import type { EtapaPontuada, FaseDoCronograma } from '../../processo-seletivo.models';
import { descreverFase, type ExigenciasDaFase } from '../../shared/descricao-da-fase';
import { problemasDaFase, type AtoDoCatalogo } from '../fase/configuracao-da-fase';
import {
  problemasDasExigencias,
  type ExigenciaDeclarada,
} from './conferencia-das-exigencias-declaradas';
import { problemasDasEtapas } from './problemas-das-etapas';
import {
  instanteDe,
  periodoInvertido,
  violacoesDePrecedencia,
  type ViolacaoDePrecedencia,
} from './precedencia-de-fases';
import { repetidos } from '../../shared/repetidos';
import type { TipoDeEtapaDoCatalogo } from './regras-da-etapa';

/** Os catálogos e as edições do exame declaradas pelo processo que a conferência do cronograma consulta. */
export interface CatalogosDaConferencia {
  readonly fasePorId: ReadonlyMap<string, TipoFaseDto>;
  readonly precedencias: readonly PrecedenciaFaseDto[];
  readonly atoPorCodigo: ReadonlyMap<string, AtoDoCatalogo>;
  /** As edições do ENEM que o processo declara, em texto, como a Fórmula as guarda. */
  readonly edicoesDoEnem: readonly string[];
  readonly nomeDaBanca: (tipoBancaId: string) => string;
  readonly tipoDaEtapa: (tipoEtapaOrigemId: string) => TipoDeEtapaDoCatalogo | undefined;
}

/** O cronograma como o operador o declarou, com o que a conferência precisa para julgá-lo. */
export interface CronogramaConferido {
  readonly fases: readonly FaseDoCronograma[];
  readonly etapas: readonly EtapaPontuada[];
  readonly exigencias: readonly ExigenciaDeclarada[];
  readonly catalogos: CatalogosDaConferencia;
}

/**
 * O que impede a gravação, na ordem em que quem preenche resolve: primeiro o
 * que falta declarar, depois o que está incoerente entre si.
 *
 * Só entra aqui o que a tela consegue afirmar com o que tem em mãos. Teto de
 * vagas, vigência de ato e unicidade de código no servidor continuam sendo dele
 * — repetir a conferência aqui daria duas fontes para a mesma regra, e a que
 * ficasse desatualizada recusaria o que o servidor aceita.
 */
export function problemasDoCronograma({
  fases,
  etapas,
  exigencias,
  catalogos,
}: CronogramaConferido): readonly string[] {
  if (fases.length === 0) return ['O cronograma precisa de ao menos uma fase.'];
  return conferirCronograma({ fases, etapas, exigencias, catalogos });
}

function conferirCronograma(cronograma: CronogramaConferido): readonly string[] {
  const { fases, etapas, exigencias, catalogos } = cronograma;
  return [
    ...problemasDePosicaoDasFases(fases),
    ...fases.flatMap((fase) => problemasDaFaseDoCronograma(fase, catalogos)),
    ...problemasDasEtapas(fases, etapas, catalogos.fasePorId, catalogos.tipoDaEtapa),
    ...problemasDasJanelasDasEtapas(fases, etapas, catalogos.fasePorId),
    ...problemasDasExigencias(exigencias),
    ...avisosDePrecedencia(fases, catalogos),
  ];
}

function problemasDePosicaoDasFases(fases: readonly FaseDoCronograma[]): readonly string[] {
  const problemas: string[] = [];
  if (repetidos(fases.map((fase) => fase.tipoFaseId)).length > 0) {
    problemas.push('Cada tipo de fase entra uma vez só no cronograma.');
  }
  if (repetidos(fases.map((fase) => fase.ordem)).length > 0) {
    problemas.push('Duas fases não podem ocupar a mesma posição na linha do tempo.');
  }
  return problemas;
}

/** A resolução da tela usa os atributos congelados antes do catálogo. */
function problemasDaFaseDoCronograma(
  fase: FaseDoCronograma,
  catalogos: CatalogosDaConferencia,
): readonly string[] {
  const { nome, exigencias } = descreverFase(fase, catalogos.fasePorId);
  const declarados = problemasDeclaradosDaFase(fase, catalogos, nome);
  if (exigencias === null) return declarados;
  return [...problemasDaJanelaDaFase(fase, nome, exigencias), ...declarados];
}

/** Confere as declarações que o passo carrega e a gravação substitui por inteiro. */
function problemasDeclaradosDaFase(
  fase: FaseDoCronograma,
  catalogos: CatalogosDaConferencia,
  nome: string,
): readonly string[] {
  return problemasDaFase(fase, catalogos.atoPorCodigo, catalogos.edicoesDoEnem).map(
    (declarado) => `Na fase ${nome}: ${declarado.mensagem} Corrija em Configuração por fase.`,
  );
}

/**
 * O que falta do período que o tipo de fase exige. O Fim da fase que não publica resultado
 * definitivo só é exigido na publicação do processo, e por isso não impede gravar o rascunho.
 */
function periodoQueFalta(
  fase: FaseDoCronograma,
  { janelaObrigatoria, fimObrigatorio }: ExigenciasDaFase,
): readonly string[] {
  if (!janelaObrigatoria) return [];
  return [
    ...(fase.inicio === null ? ['início'] : []),
    ...(fase.fim === null && !fimObrigatorio ? ['fim'] : []),
  ];
}

function problemasDaJanelaDaFase(
  fase: FaseDoCronograma,
  nome: string,
  exigencias: ExigenciasDaFase,
): readonly string[] {
  const problemas: string[] = [];
  const faltando = periodoQueFalta(fase, exigencias);
  if (faltando.length > 0) {
    problemas.push(`A fase ${nome} precisa de data e hora de ${faltando.join(' e de ')}.`);
  }
  return problemas;
}

/** Os avisos de precedência citam as fases pelo nome que a pessoa vê na tela, nunca pelo código. */
function avisosDePrecedencia(
  fases: readonly FaseDoCronograma[],
  { fasePorId, precedencias }: CatalogosDaConferencia,
): readonly string[] {
  const nomes = new Map(fases.map((fase) => [fase.codigo, descreverFase(fase, fasePorId).nome]));
  const nomeDe = (codigo: string): string => nomes.get(codigo) ?? codigo;
  return violacoesDePrecedencia(fases, precedencias).map((violacao) =>
    textoDaViolacao(violacao, nomeDe),
  );
}

function textoDaViolacao(
  { antecessora, sucessora, motivo }: ViolacaoDePrecedencia,
  nomeDe: (codigo: string) => string,
): string {
  const [nomeAntecessora, nomeSucessora] = [nomeDe(antecessora), nomeDe(sucessora)];
  if (motivo === 'ordem') {
    return `${nomeAntecessora} precisa vir antes de ${nomeSucessora} na linha do tempo.`;
  }
  if (motivo === 'mesmoMomento') return textoDoMesmoMomento(nomeAntecessora, nomeSucessora);
  return `${nomeAntecessora} não pode se sobrepor a ${nomeSucessora}: o cadastro exige que uma termine antes da outra começar.`;
}

function textoDoMesmoMomento(antecessora: string, sucessora: string): string {
  return (
    `A fase ${antecessora} vem antes da fase ${sucessora} no cadastro de precedência, e as duas ` +
    'estão marcadas para acontecer no mesmo momento. Retire a marca "No mesmo momento da anterior" ' +
    'que junta as duas ou separe-as na ordem do cronograma.'
  );
}

/**
 * A janela própria da etapa: coerente consigo mesma, e cabendo na janela da fase.
 *
 * A etapa não precisa declarar datas — em branco ela acontece na janela da fase, e é isso que a
 * dica do campo promete ao operador. Declarada, a janela da etapa é um REFINAMENTO da janela da
 * fase: a prova e a entrevista caem em dias diferentes, mas ambas dentro da avaliação. Uma etapa
 * que começasse antes da fase ou terminasse depois dela desmentiria o cronograma que o edital
 * publica.
 *
 * As bordas coincidentes passam: a etapa pode começar no instante em que a fase começa e
 * terminar no instante em que ela termina — refinar não obriga a encolher.
 *
 * Fase sem janela declarada não é conferida: não há o que conter, e exigir data da fase por
 * causa da etapa inventaria uma obrigação que o cadastro não faz. A etapa nesse caso responde
 * só pela própria coerência.
 */
function problemasDasJanelasDasEtapas(
  fases: readonly FaseDoCronograma[],
  etapas: readonly EtapaPontuada[],
  fasePorId: ReadonlyMap<string, TipoFaseDto>,
): readonly string[] {
  const faseDoCodigo = new Map(fases.map((fase) => [fase.codigo, fase]));

  return etapas.flatMap((etapa) =>
    problemasDaJanelaDaEtapa(etapa, faseDoCodigo.get(etapa.faseCodigo), fasePorId),
  );
}

/** Os dois extremos de uma janela em instantes; `null` onde o campo está em branco. */
interface JanelaEmInstantes {
  readonly inicio: number | null;
  readonly fim: number | null;
}

function emInstantes(inicio: string | null, fim: string | null): JanelaEmInstantes {
  return {
    inicio: inicio === null || inicio === '' ? null : instanteDe(inicio),
    fim: fim === null || fim === '' ? null : instanteDe(fim),
  };
}

function problemasDaJanelaDaEtapa(
  etapa: EtapaPontuada,
  fase: FaseDoCronograma | undefined,
  fasePorId: ReadonlyMap<string, TipoFaseDto>,
): readonly string[] {
  const janela = emInstantes(etapa.inicio, etapa.fim);
  if (janela.inicio === null && janela.fim === null) return [];
  const nome = etapa.nome.trim() === '' ? 'sem nome' : `"${etapa.nome.trim()}"`;
  if (periodoInvertido(etapa.inicio, etapa.fim)) {
    return [`Na etapa ${nome}, o fim não pode vir antes do início.`];
  }
  if (fase === undefined) return [];
  return problemasDeJanelaForaDaFase(nome, janela, fase, fasePorId);
}

function problemasDeJanelaForaDaFase(
  nomeDaEtapa: string,
  etapa: JanelaEmInstantes,
  faseDoCronograma: FaseDoCronograma,
  fasePorId: ReadonlyMap<string, TipoFaseDto>,
): readonly string[] {
  const fase = emInstantes(faseDoCronograma.inicio, faseDoCronograma.fim);
  // O período invertido da fase é recusado pela API: barrar a etapa aqui impediria o envio.
  if (periodoInvertido(faseDoCronograma.inicio, faseDoCronograma.fim)) return [];
  const nomeDaFase = descreverFase(faseDoCronograma, fasePorId).nome;
  return problemasDosLimitesDaJanela(nomeDaEtapa, etapa, fase, nomeDaFase);
}

const JANELA_DEVE_CABER = 'A janela da etapa precisa caber na da fase.';

function problemasDosLimitesDaJanela(
  nomeDaEtapa: string,
  etapa: JanelaEmInstantes,
  fase: JanelaEmInstantes,
  nomeDaFase: string,
): readonly string[] {
  return [
    ...problemasDoInicioDaEtapa(nomeDaEtapa, etapa, fase, nomeDaFase),
    ...problemasDoFimDaEtapa(nomeDaEtapa, etapa, fase, nomeDaFase),
  ];
}

function problemasDoInicioDaEtapa(
  nomeDaEtapa: string,
  etapa: JanelaEmInstantes,
  fase: JanelaEmInstantes,
  nomeDaFase: string,
): readonly string[] {
  if (etapa.inicio !== null && fase.inicio !== null && etapa.inicio < fase.inicio) {
    return [`A etapa ${nomeDaEtapa} começa antes da fase ${nomeDaFase}. ${JANELA_DEVE_CABER}`];
  }
  return [];
}

function problemasDoFimDaEtapa(
  nomeDaEtapa: string,
  etapa: JanelaEmInstantes,
  fase: JanelaEmInstantes,
  nomeDaFase: string,
): readonly string[] {
  if (etapa.fim !== null && fase.fim !== null && etapa.fim > fase.fim) {
    return [`A etapa ${nomeDaEtapa} termina depois da fase ${nomeDaFase}. ${JANELA_DEVE_CABER}`];
  }
  return [];
}
