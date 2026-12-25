import {
  SituacaoDaBancaCodigo,
  type AnaliseComBancasDto,
  type BancaDaAnaliseDto,
  type LocalDaBanca,
  type PeriodoDeTrabalhoDto,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { instanteLegivelComSegundos } from '@uniplus/shared-utils';

import type { AnaliseDasBancas, BancaDaAnalise } from './analise-das-bancas';
import {
  modalidadesPublicadas,
  regrasDoEdital,
  type BancaDoEdital,
  type ModalidadesPublicadas,
} from './descricao-das-regras';
import {
  foraDoCronograma,
  periodoPorExtenso,
  type PeriodoDoCronograma,
} from './periodo-do-cronograma';
import { textoForaDoCronograma } from './textos-do-cadastro';

/** O que o processo publicado declara da banca que identifica a análise. */
interface BancaPublicada {
  readonly banca: BancaDoEdital;
  /** Categorias de documento que a banca julga; só a banca de fase as declara. */
  readonly recorte: readonly string[];
}

function bancasPublicadas(processo: ProcessoSeletivoDto): ReadonlyMap<string, BancaPublicada> {
  const dasFases = processo.cronogramaFases.flatMap((fase) =>
    fase.bancasRequeridas.map((banca) => {
      const recorte = banca.candidatosAtendidos.map((categoria) => categoria.codigo);
      return [banca.id, { banca, recorte }] as const;
    }),
  );
  const dasEtapas = processo.etapas.flatMap((etapa) =>
    etapa.bancas.map((banca) => [banca.id, { banca, recorte: [] }] as const),
  );
  return new Map<string, BancaPublicada>([...dasFases, ...dasEtapas]);
}

function horarioPorExtenso(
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

/** O que todas as análises de uma fase consultam no processo publicado. */
interface FaseDoProcesso {
  readonly processoId: string;
  readonly faseId: string;
  readonly publicadas: ReadonlyMap<string, BancaPublicada>;
  readonly modalidades: ModalidadesPublicadas;
}

function entrevistaDa(analise: AnaliseComBancasDto): AnaliseDasBancas['entrevista'] {
  if (!analise.temEntrevista) return null;
  return {
    duracaoEmMinutos: analise.duracaoDaEntrevistaEmMinutos,
    toleranciaDeAtrasoDaPessoaCandidataEmMinutos:
      analise.toleranciaDeAtrasoDaPessoaCandidataEmMinutos,
    toleranciaDeAtrasoDaBancaEmMinutos: analise.toleranciaDeAtrasoDaBancaEmMinutos,
    antecedenciaMinimaDeAvisoEmHoras: analise.antecedenciaMinimaDeAvisoEmHoras,
    revisao: analise.etagDosParametrosDaEntrevista,
  };
}

function periodoDa(analise: AnaliseComBancasDto): PeriodoDoCronograma {
  return { inicio: analise.inicioDoPeriodo, fim: analise.fimDoPeriodo };
}

function situacaoDa({ unidade, aceitaOutraBanca, faltaSegundaBanca }: AnaliseComBancasDto) {
  return { unidade: `${unidade.sigla} — ${unidade.nome}`, aceitaOutraBanca, faltaSegundaBanca };
}

function situar(
  analise: AnaliseComBancasDto,
  { processoId, faseId }: FaseDoProcesso,
  recorte: readonly string[],
): AnaliseSituada {
  const local = { processoId, faseId, etapaId: analise.etapaId };
  return { rotulo: analise.rotulo, local, recorte, periodo: periodoDa(analise) };
}

function analiseNaTela(analise: AnaliseComBancasDto, fase: FaseDoProcesso) {
  const publicada = fase.publicadas.get(analise.bancaDeclaradaId);
  const situada = situar(analise, fase, publicada?.recorte ?? []);
  return {
    bancaDeclaradaId: analise.bancaDeclaradaId,
    etapaId: analise.etapaId,
    regras: publicada ? regrasDoEdital(publicada.banca, fase.modalidades) : [],
    bancas: analise.bancas.map((banca) => bancaNaTela(banca, situada)),
    podeAlterar: analise.podeAlterar,
    entrevista: entrevistaDa(analise),
    periodo: situada.periodo,
    ...situacaoDa(analise),
  };
}

function faseDoProcesso(processo: ProcessoSeletivoDto, faseId: string): FaseDoProcesso {
  return {
    processoId: processo.id,
    faseId,
    publicadas: bancasPublicadas(processo),
    modalidades: modalidadesPublicadas(processo),
  };
}

/** As análises de uma fase como os painéis as mostram, com as regras do processo publicado. */
export function analisesNaTela(
  analises: readonly AnaliseComBancasDto[],
  processo: ProcessoSeletivoDto,
  faseId: string,
): readonly AnaliseDasBancas[] {
  const fase = faseDoProcesso(processo, faseId);
  return analises.map((analise) => ({
    ...analiseNaTela(analise, fase),
    titulo: tituloDa(analise, analises),
  }));
}
