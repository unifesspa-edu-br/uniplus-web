import { semValoresAusentes } from '../sem-valores-ausentes';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

import type {
  EtapaPontuada,
  FaseDoCronograma,
  ItemDeAvaliacaoDaEtapa,
  NivelDeAtendimentoDaEtapa,
  ProcedimentoDeRecurso,
  ProdutoDaFase,
  RecursoDaEtapa,
  RecursoDaFase,
} from '../../processo-seletivo.models';
import type { WizardDraft } from '../../processo-seletivo.models';
import {
  type LeituraDoRecurso,
  type ParametrosDoRecurso,
} from '../configuracao-do-recurso/parametros-do-recurso';
import { campoDoInstante } from '@uniplus/shared-utils';
import { alvoLidoDoServidor } from '../procedimentos-do-recurso/alvo-do-procedimento';
import { percentualDaFracao } from '../itens-de-avaliacao';
import { regraDoDto } from '../homologacao/regra-de-homologacao-contrato';
import { comoInteiro, comoTexto } from './campos-lidos';
import { bancaDaEtapaDe, bancaRequeridaDe } from './hidratacao-das-bancas';
import type { UnidadeGravada } from '../unidades-do-cadastro';

/**
 * Projeta o cronograma, as etapas pontuadas e a convenção de contagem.
 *
 * Guarda os identificadores **de origem**, que é o que a gravação recebe: a fase pelo id do tipo de
 * fase, a banca pelo id do tipo de banca. O `id` do detalhe identifica o snapshot, não a entidade
 * do catálogo, e reenviá-lo produziria referência que o servidor não resolve. A etapa é a exceção:
 * seu `id` é reenviado, porque desempate e eliminação o referenciam.
 *
 * Os números voltam como texto porque é o que o campo edita.
 */
export function cronogramaDe(dto: ProcessoSeletivoDto): WizardDraft['cronograma'] {
  const algoritmo = dto.algoritmoContagemPrazo;

  return {
    fases: dto.cronogramaFases.map(faseDe),
    etapas: etapasRenumeradasDe(dto),
    algoritmoContagemCodigo: algoritmo?.codigo ?? '',
    algoritmoContagemVersao: algoritmo?.versao ?? '',
  };
}

// Renumeradas na chegada: a etapa gravada sem ordem volta como zero, e com
// uma etapa só não há duplicata que a conferência acuse nem botão de mover
// que a conserte — a gravação sairia com ordem zero para voltar recusada,
// sem nada na tela explicando. A posição na lista é a ordem que o servidor
// devolveu, então renumerar preserva a sequência que já existia.
function etapasRenumeradasDe(dto: ProcessoSeletivoDto): EtapaPontuada[] {
  return dto.etapas.map(etapaDe).map((etapa, posicao) => ({ ...etapa, ordem: posicao + 1 }));
}

type FaseDoDto = ProcessoSeletivoDto['cronogramaFases'][number];
type EtapaDoDto = ProcessoSeletivoDto['etapas'][number];
type RecursoDaFaseDoDto = NonNullable<FaseDoDto['publicacoes']['regraRecurso']>;
type ParametrosDoDto = RecursoDaFaseDoDto['parametros'];
type ProcedimentoDoDto = RecursoDaFaseDoDto['procedimentos'][number];
type RecursoDaEtapaDoDto = EtapaDoDto['publicacoes']['recursos'][number];

function congeladosDe(fase: FaseDoDto): NonNullable<FaseDoCronograma['congelados']> {
  const { tipoFase } = fase;
  return {
    origemData: tipoFase.origemData.codigo,
    agrupaEtapas: tipoFase.agrupaEtapas,
    coletaInscricao: tipoFase.coletaInscricao,
    coletaSolicitacaoIsencao: tipoFase.coletaSolicitacaoIsencao,
  };
}

function produtosDe(
  produtos: readonly {
    readonly atoCodigo: string;
    readonly papel?: { readonly codigo: ProdutoDaFase['papel'] } | null;
  }[],
): ProdutoDaFase[] {
  return produtos.map((produto) => ({
    atoCodigo: produto.atoCodigo,
    papel: produto.papel?.codigo ?? null,
  }));
}

function faseDe(fase: FaseDoDto): FaseDoCronograma {
  return {
    ...semValoresAusentes({ etapaDePreAnaliseChave: fase.etapaDePreAnaliseChave }),
    ...identificacaoDaFaseDe(fase),
    ...agendaDaFaseDe(fase.cronograma),
    ...publicacoesDaFaseDe(fase.publicacoes),
    bancasRequeridas: fase.bancasRequeridas.map(bancaRequeridaDe),
    assinantes: fase.assinantes,
    referenciaTemporalDosDados: referenciaTemporalDosDadosDe(fase.referenciaTemporalDosDados),
  };
}

function referenciaTemporalDosDadosDe(
  referencia: FaseDoDto['referenciaTemporalDosDados'],
): FaseDoCronograma['referenciaTemporalDosDados'] {
  return referencia == null ? null : { ...referencia, tipo: referencia.tipo.codigo };
}

function identificacaoDaFaseDe(
  fase: FaseDoDto,
): Pick<FaseDoCronograma, 'tipoFaseId' | 'codigo' | 'congelados'> {
  return {
    tipoFaseId: fase.tipoFase.origemId,
    codigo: fase.codigo,
    // O detalhe traz o que a fase congelou; o catálogo pode não ter mais esta
    // fase, e é isto que mantém a tela sabendo o que ela exige.
    congelados: congeladosDe(fase),
  };
}

/** Quando a fase acontece e quem responde por ela. */
function agendaDaFaseDe(
  cronograma: FaseDoDto['cronograma'],
): Pick<
  FaseDoCronograma,
  'ordem' | 'inicio' | 'fim' | 'noMesmoMomentoDaAnterior' | 'unidadeResponsavelId'
> {
  return {
    ordem: comoInteiro(cronograma.ordem),
    inicio: cronograma.inicio,
    fim: cronograma.fim,
    noMesmoMomentoDaAnterior: cronograma.noMesmoMomentoDaAnterior,
    unidadeResponsavelId: cronograma.unidadeResponsavel?.origemId ?? null,
  };
}

/** O que a fase publica, o recurso que admite, os tipos de decisão e a regra de homologação que declara. */
function publicacoesDaFaseDe(
  publicacoes: FaseDoDto['publicacoes'],
): Pick<FaseDoCronograma, 'produtos' | 'regraRecurso' | 'tiposDeDecisao' | 'regraDeHomologacao'> {
  return {
    produtos: produtosDe(publicacoes.produtos),
    regraRecurso: recursoDe(publicacoes.regraRecurso, publicacoes.produtos),
    tiposDeDecisao: publicacoes.tiposDeDecisao.map((tipo) => tipo.codigo),
    regraDeHomologacao: regraDoDto(publicacoes.regraDeHomologacao),
  };
}

/**
 * A presença da regra é o que faz a fase admitir recurso. O hash da referência não volta ao
 * rascunho: o servidor o recompõe do catálogo, e guardá-lo criaria uma cópia que envelhece sozinha.
 *
 * A publicação de que o prazo corre chega como identidade dela e é gravada como código do tipo de ato; a ponte são
 * os produtos da própria fase, que trazem `id` e `atoCodigo` juntos, sem perda porque o ato entra
 * uma vez só em cada fase. Sem o cruzamento, uma mudança de data reenviaria essa publicação em branco, e o
 * prazo de recurso passaria a contar de outra publicação em silêncio.
 */
function recursoDe(
  regra: FaseDoDto['publicacoes']['regraRecurso'],
  produtos: FaseDoDto['publicacoes']['produtos'],
): RecursoDaFase | null {
  if (regra === null || regra === undefined) return null;

  const publicacaoDoPrazo = produtos.find((produto) => produto.id === regra.produtoAncoraId);
  return {
    regraCodigo: regra.regra.codigo,
    regraVersao: regra.regra.versao,
    atoAncoraCodigo: publicacaoDoPrazo?.atoCodigo ?? '',
    ...parametrosELeituraDe(regra.parametros),
    procedimentos: procedimentosDe(regra.procedimentos),
  };
}

/**
 * Os procedimentos como o servidor os declarou, com a sugestão ao lado: ela é só leitura e não
 * volta no comando.
 */
function procedimentosDe(
  procedimentos: readonly ProcedimentoDoDto[],
): readonly ProcedimentoDeRecurso[] {
  return procedimentos.map((procedimento) => ({
    tipoDeDecisao: procedimento.tipoDeDecisao.codigo,
    alvo: alvoLidoDoServidor(procedimento.alvo),
    regraCodigo: procedimento.regra.codigo,
    regraVersao: procedimento.regra.versao,
    sugestao: procedimento.sugestao,
  }));
}

/**
 * Os parâmetros do recurso, que fase e etapa leem do mesmo jeito, e o que a leitura trouxe além
 * deles: o nome de cada código e se o prazo da 2ª instância veio sem instância superior.
 */
export function parametrosDaLeitura(parametros: ParametrosDoDto): {
  readonly parametros: ParametrosDoRecurso;
  readonly leitura: LeituraDoRecurso;
} {
  return { parametros: parametrosDe(parametros), leitura: leituraDe(parametros) };
}

function parametrosDe(parametros: ParametrosDoDto): ParametrosDoRecurso {
  const formaDeAberturaDoRecurso = parametros.formaDeAberturaDoRecurso?.codigo;
  return {
    ...semValoresAusentes({ formaDeAberturaDoRecurso }),
    prazoValor: comoTexto(parametros.prazoValor),
    prazoUnidade: parametros.prazoUnidade.codigo,
    admiteInstanciaSuperior: parametros.admiteInstanciaSuperior,
    efeitoSuspensivo: parametros.efeitoSuspensivo.codigo,
    quemPodeRecorrer: parametros.quemPodeRecorrer.codigo,
    formularioCodigo: parametros.formularioCodigo ?? '',
    guardaDaVaga: parametros.guardaDaVaga.codigo,
    prazoSegundaInstanciaValor: comoTexto(parametros.prazoSegundaInstanciaValor),
    prazoSegundaInstanciaUnidade: parametros.prazoSegundaInstanciaUnidade?.codigo ?? '',
  };
}

function leituraDe(parametros: ParametrosDoDto): LeituraDoRecurso {
  const segunda = parametros.prazoSegundaInstanciaUnidade;
  const temPrazoDaSegunda = parametros.prazoSegundaInstanciaValor !== null || segunda !== null;
  return {
    rotulos: {
      prazoUnidade: parametros.prazoUnidade.rotulo,
      prazoSegundaInstanciaUnidade: segunda?.rotulo,
      efeitoSuspensivo: parametros.efeitoSuspensivo.rotulo,
      quemPodeRecorrer: parametros.quemPodeRecorrer.rotulo,
      guardaDaVaga: parametros.guardaDaVaga.rotulo,
    },
    prazoDaSegundaInstanciaSemInstanciaSuperior:
      !parametros.admiteInstanciaSuperior && temPrazoDaSegunda,
  };
}

/** Os parâmetros e a leitura lidos juntos, no formato do recurso do rascunho. */
function parametrosELeituraDe(
  parametros: ParametrosDoDto,
): ParametrosDoRecurso & { readonly leitura: LeituraDoRecurso } {
  const lido = parametrosDaLeitura(parametros);
  return { ...lido.parametros, leitura: lido.leitura };
}

/**
 * As etapas do processo como o rascunho as guarda. Exportada para a gravação recolher os `id` que
 * o servidor atribuiu sem hidratar o wizard inteiro: o operador pode ter editado outro passo sem
 * gravá-lo, porque a navegação é livre.
 */
export function etapasDe(dto: ProcessoSeletivoDto): EtapaPontuada[] {
  return dto.etapas.map(etapaDe);
}

function etapaDe(etapa: EtapaDoDto): EtapaPontuada {
  return {
    id: etapa.id,
    chave: etapa.chave,
    ...declaracoesDaEtapaDe(etapa),
    ...identificacaoDaEtapaDe(etapa.identificacao),
    ...avaliacaoDaEtapaDe(etapa),
    ...agendaDaEtapaDe(etapa),
  };
}

function declaracoesDaEtapaDe(etapa: EtapaDoDto): Partial<EtapaPontuada> {
  const { faseProdutoraChave, etapaProdutoraChave, etapaDePreAnaliseChave } = etapa.identificacao;
  const vinculos = semValoresAusentes({
    faseProdutoraChave,
    etapaProdutoraChave,
    etapaDePreAnaliseChave,
  });
  return semValoresAusentes({
    condicaoDoPublico: etapa.condicaoDoPublico,
    regraDeDivisaoDeVotos: etapa.regraDeDivisaoDeVotos?.codigo,
    unidadeDasBancasId: etapa.unidadeDasBancas?.origemId,
    vinculosDaPreAnalise: Object.keys(vinculos).length ? vinculos : undefined,
  });
}

function identificacaoDaEtapaDe(
  identificacao: EtapaDoDto['identificacao'],
): Pick<EtapaPontuada, 'nome' | 'carater' | 'tipoEtapaOrigemId' | 'tipoCongelado'> {
  const { tipoEtapa } = identificacao;
  return {
    nome: identificacao.nome,
    carater: identificacao.carater.codigo,
    tipoEtapaOrigemId: tipoEtapa.origemId,
    tipoCongelado: {
      origemId: tipoEtapa.origemId,
      nome: tipoEtapa.nome,
      notaDeOrigemNoEnem: tipoEtapa.notaDeOrigemNoEnem,
    },
  };
}

type AvaliacaoDaEtapa = Pick<
  EtapaPontuada,
  | 'peso'
  | 'notaMinima'
  | 'notaMaxima'
  | 'passoDoLancamento'
  | 'formaDeAvaliacao'
  | 'regraConsolidacaoCodigo'
  | 'regraConsolidacaoVersao'
  | 'itensDeAvaliacao'
  | 'escalaDeAtendimento'
>;

/** Como a etapa pontua: a escala da nota, a forma de avaliar e os itens e níveis de atendimento. */
function avaliacaoDaEtapaDe({ nota, avaliacao }: EtapaDoDto): AvaliacaoDaEtapa {
  return {
    peso: comoTexto(nota.peso),
    notaMinima: comoTexto(nota.notaMinima),
    notaMaxima: comoTexto(nota.notaMaxima),
    passoDoLancamento: comoTexto(nota.passoDoLancamento),
    formaDeAvaliacao: avaliacao.formaDeAvaliacao?.codigo ?? '',
    regraConsolidacaoCodigo: avaliacao.regraConsolidacao?.codigo ?? '',
    regraConsolidacaoVersao: avaliacao.regraConsolidacao?.versao ?? '',
    itensDeAvaliacao: avaliacao.itensDeAvaliacao.map(itemDeAvaliacaoDe),
    escalaDeAtendimento: (avaliacao.escalaDeAtendimento ?? []).map(nivelDeAtendimentoDe),
  };
}

function itemDeAvaliacaoDe(
  item: EtapaDoDto['avaliacao']['itensDeAvaliacao'][number],
): ItemDeAvaliacaoDaEtapa {
  return { id: item.id, rotulo: item.rotulo, pontuacaoMaxima: comoTexto(item.pontuacaoMaxima) };
}

function nivelDeAtendimentoDe(
  nivel: NonNullable<EtapaDoDto['avaliacao']['escalaDeAtendimento']>[number],
): NivelDeAtendimentoDaEtapa {
  return { chave: nivel.chave, rotulo: nivel.rotulo, percentual: percentualDaFracao(nivel.fracao) };
}

type AgendaDaEtapa = Pick<
  EtapaPontuada,
  'ordem' | 'faseCodigo' | 'produtos' | 'inicio' | 'fim' | 'bancas' | 'recursos' | 'tiposDeDecisao'
>;

/** Onde a etapa acontece: a posição, a fase e o período, mais as bancas, os recursos e as decisões. */
function agendaDaEtapaDe(etapa: EtapaDoDto): AgendaDaEtapa {
  const { identificacao, janela } = etapa;
  return {
    ordem: comoInteiro(identificacao.ordem),
    faseCodigo: identificacao.faseCodigo ?? '',
    inicio: instanteDe(janela.inicio),
    fim: instanteDe(janela.fim),
    bancas: etapa.bancas.map(bancaDaEtapaDe),
    ...publicacoesDaEtapaDe(etapa.publicacoes),
  };
}

function publicacoesDaEtapaDe(
  publicacoes: EtapaDoDto['publicacoes'],
): Pick<EtapaPontuada, 'produtos' | 'recursos' | 'tiposDeDecisao'> {
  return {
    produtos: produtosDe(publicacoes.produtos),
    recursos: publicacoes.recursos.map(recursoDaEtapaDe),
    tiposDeDecisao: publicacoes.tiposDeDecisao.map((tipo) => tipo.codigo),
  };
}

function instanteDe(instante: string | null): string {
  return instante === null ? '' : campoDoInstante(instante);
}

function recursoDaEtapaDe(recurso: RecursoDaEtapaDoDto): RecursoDaEtapa {
  return {
    id: recurso.id,
    regraCodigo: recurso.regra.codigo,
    regraVersao: recurso.regra.versao,
    atoAncoraCodigo: recurso.atoAncoraCodigo ?? '',
    ...parametrosELeituraDe(recurso.parametros),
    procedimentos: procedimentosDe(recurso.procedimentos),
  };
}

/** A cópia da unidade das bancas que o processo gravou em cada etapa, pelo id dela. */
export function unidadesDasBancasDe(
  dto: ProcessoSeletivoDto | null,
): ReadonlyMap<string, UnidadeGravada> {
  return new Map(
    (dto?.etapas ?? []).flatMap(({ id, unidadeDasBancas }) =>
      unidadeDasBancas ? [[id, unidadeDasBancas] as const] : [],
    ),
  );
}
