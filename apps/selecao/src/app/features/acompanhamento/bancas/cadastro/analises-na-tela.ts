import {
  SituacaoDaBancaCodigo,
  type AnaliseComBancasDto,
  type BancaDaAnaliseDto,
  type LocalDaBanca,
  type LocalDaFase,
  type PeriodoDeTrabalhoDto,
} from '@uniplus/shared-data/selecao';
import { instanteLegivelComSegundos } from '@uniplus/shared-utils';

import type { AnaliseDasBancas, BancaDaAnalise } from './analise-das-bancas';
import { regrasDoEdital } from './descricao-das-regras';
import {
  foraDoCronograma,
  periodoPorExtenso,
  type PeriodoDoCronograma,
} from './periodo-do-cronograma';
import { textoForaDoCronograma } from './textos-do-cadastro';

export function horarioPorExtenso(
  { numeroDaChamada, iniciaEm, terminaEm }: PeriodoDeTrabalhoDto,
  cronograma: PeriodoDoCronograma,
): string {
  const chamada = numeroDaChamada === null ? '' : `Chamada ${numeroDaChamada}: `;
  const horario = `${chamada}${instanteLegivelComSegundos(iniciaEm)} a ${instanteLegivelComSegundos(terminaEm)}`;
  const fora = foraDoCronograma(iniciaEm, terminaEm, cronograma);
  if (!fora) return horario;
  return `${horario}. ${textoForaDoCronograma(periodoPorExtenso(cronograma))}`;
}

function localDa({ local, localDoEdital }: BancaDaAnaliseDto): string {
  if (local !== null) return local;
  return localDoEdital === null ? 'Não informado' : `${localDoEdital} (local do edital)`;
}

function cadastroDa(banca: BancaDaAnaliseDto, local: LocalDaBanca): BancaDaAnalise['cadastro'] {
  const periodosDeTrabalho = banca.periodosDeTrabalho.map(
    ({ numeroDaChamada, iniciaEm, terminaEm }) => ({
      ...(numeroDaChamada !== null && { numeroDaChamada }),
      iniciaEm,
      terminaEm,
    }),
  );
  const dados = { nome: banca.nome ?? '', local: banca.local, periodosDeTrabalho };
  return { local, dados, revisao: banca.etag };
}

/** Onde as bancas de uma análise ficam, como ela se chama e o recorte que julgam. */
interface AnaliseSituada {
  readonly rotulo: string;
  readonly local: Omit<LocalDaBanca, 'bancaId'>;
  readonly recorte: readonly string[];
  readonly periodo: PeriodoDoCronograma;
}

function bancaNaTela(banca: BancaDaAnaliseDto, analise: AnaliseSituada): BancaDaAnalise {
  const local = { ...analise.local, bancaId: banca.bancaId };
  // Sem nome próprio, a banca do edital se chama pelo tipo e pelo número.
  const nome = banca.nome ?? `${analise.rotulo} ${banca.numero}`;
  return {
    identificacao: { nome, recorte: analise.recorte, local },
    cadastro: cadastroDa(banca, local),
    local: localDa(banca),
    horarios: banca.periodosDeTrabalho.map((faixa) => horarioPorExtenso(faixa, analise.periodo)),
    situacao: banca.situacao.rotulo,
    encerrada: banca.situacao.codigo === SituacaoDaBancaCodigo.ENCERRADA,
  };
}

/** A fase e a etapa sempre aparecem; as modalidades, só para separar análises que se repetem. */
function tituloDa(analise: AnaliseComBancasDto, analises: readonly AnaliseComBancasDto[]): string {
  const etapa = analise.nomeDaEtapa === null ? '' : `, etapa ${analise.nomeDaEtapa}`;
  const repete = analises.some(
    (outra) =>
      outra !== analise && outra.rotulo === analise.rotulo && outra.etapaId === analise.etapaId,
  );
  const modalidades = repete ? ` (${analise.modalidades.join(', ')})` : '';
  return `${analise.rotulo} — ${analise.nomeDaFase}${etapa}${modalidades}`;
}

function entrevistaDa(analise: AnaliseComBancasDto): AnaliseDasBancas['entrevista'] {
  if (!analise.temEntrevista) return null;
  return {
    duracaoEmMinutos: analise.duracaoDaEntrevistaEmMinutos,
    toleranciaDeAtrasoDaPessoaCandidataEmMinutos:
      analise.toleranciaDeAtrasoDaPessoaCandidataEmMinutos,
    toleranciaDeAtrasoDaBancaEmMinutos: analise.toleranciaDeAtrasoDaBancaEmMinutos,
    antecedenciaMinimaDeAvisoEmHoras: analise.antecedenciaMinimaDeAvisoEmHoras,
    discussaoGravada: analise.discussaoGravada,
    revisao: analise.etagDosParametrosDaEntrevista,
  };
}

function listaDa(analise: AnaliseComBancasDto): AnaliseDasBancas['lista'] {
  return {
    emVigor: analise.listaDeConferencia ?? null,
    aviso: analise.avisoDaListaDeConferencia ?? null,
    julgaRecurso: analise.julgaRecurso,
    revisao: analise.etagDaListaDeConferencia,
  };
}

function periodoDa(analise: AnaliseComBancasDto): PeriodoDoCronograma {
  return { inicio: analise.inicioDoPeriodo, fim: analise.fimDoPeriodo };
}

function situacaoDa({ unidade, aceitaOutraBanca, faltaSegundaBanca }: AnaliseComBancasDto) {
  return { unidade: `${unidade.sigla} — ${unidade.nome}`, aceitaOutraBanca, faltaSegundaBanca };
}

function situar(analise: AnaliseComBancasDto, fase: LocalDaFase): AnaliseSituada {
  const local = { ...fase, etapaId: analise.etapaId };
  const { rotulo, categorias: recorte } = analise;
  return { rotulo, local, recorte, periodo: periodoDa(analise) };
}

/** O que a unidade define para a análise inteira, e não para cada banca. */
function definidoPelaUnidade(analise: AnaliseComBancasDto) {
  return { entrevista: entrevistaDa(analise), lista: listaDa(analise) };
}

/** O que o painel precisa para pedir uma mudança na análise. */
function identificacaoDa(analise: AnaliseComBancasDto) {
  const { bancaDeclaradaId, etapaId, podeAlterar } = analise;
  const organizadaEmChamadas = analise.faseOrganizadaEmChamadas;
  return { bancaDeclaradaId, etapaId, podeAlterar, organizadaEmChamadas };
}

function bancasNaTela({ bancas }: AnaliseComBancasDto, situada: AnaliseSituada) {
  return bancas.map((banca) => bancaNaTela(banca, situada));
}

function analiseNaTela(
  analise: AnaliseComBancasDto,
  fase: LocalDaFase,
  nomesDosAtos: ReadonlyMap<string, string>,
) {
  const situada = situar(analise, fase);
  return {
    ...identificacaoDa(analise),
    periodo: situada.periodo,
    regras: regrasDoEdital(analise, nomesDosAtos),
    bancas: bancasNaTela(analise, situada),
    ...definidoPelaUnidade(analise),
    ...situacaoDa(analise),
  };
}

/** As análises de uma fase como os painéis as mostram, com as regras do edital de cada uma. */
export function analisesNaTela(
  analises: readonly AnaliseComBancasDto[],
  fase: LocalDaFase,
  nomesDosAtos: ReadonlyMap<string, string>,
): readonly AnaliseDasBancas[] {
  return analises.map((analise) => ({
    ...analiseNaTela(analise, fase, nomesDosAtos),
    titulo: tituloDa(analise, analises),
  }));
}
