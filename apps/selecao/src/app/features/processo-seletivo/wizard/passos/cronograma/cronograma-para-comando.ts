import { declaracoesDaBancaParaComando } from '../../shared/bancas/declaracoes-da-banca-no-contrato';
import { semValoresAusentes } from '../../shared/sem-valores-ausentes';
import { codigoExigidoDoContrato, respostaExigida } from '@uniplus/shared-data/utils';
import {
  type EtapaProcessoInput,
  type FaseCronogramaInput,
  TipoMotivoDeDecisaoCodigo,
} from '@uniplus/shared-data/selecao';

import type {
  BancaDaEtapa,
  BancaRequeridaDaFase,
  EtapaPontuada,
  FaseDoCronograma,
  ProcedimentoDeRecurso,
  ProdutoDaFase,
  RecursoDaEtapa,
  RecursoDaFase,
} from '../../processo-seletivo.models';
import type { ParametrosDoRecurso } from '../../shared/configuracao-do-recurso/parametros-do-recurso';
import { regraComoInput } from '../../shared/deliberacao/regra-de-deliberacao-contrato';
import { regraComoInput as regraDeHomologacaoComoInput } from '../../shared/homologacao/regra-de-homologacao-contrato';
import { assinantesQueViajam } from './assinantes-da-fase';
import { FORMA_HUMANA } from '../../shared/forma-de-avaliacao';
import { fracaoDoPercentual } from '../../shared/itens-de-avaliacao';
import { instanteDoCampo } from '@uniplus/shared-utils';
import { emOrdemAlfabetica } from '../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-declarados';
import { decimalDoCampo } from '../../shared/numero-do-campo';
import { codigoEscolhido, valorExigido } from '../../shared/valor-exigido';
import { alvoParaComando } from '../../shared/procedimentos-do-recurso/alvo-do-procedimento';

type RegraDeRecursoDaFaseInput = NonNullable<FaseCronogramaInput['regraRecurso']>;
type RecursoDaEtapaInput = NonNullable<EtapaProcessoInput['recursos']>[number];
type ProdutoDaFaseInput = NonNullable<FaseCronogramaInput['produtos']>[number];
type BancaRequeridaInput = NonNullable<FaseCronogramaInput['bancasRequeridas']>[number];
type ProdutoDaEtapaInput = NonNullable<EtapaProcessoInput['produtos']>[number];
type BancaDaEtapaInput = NonNullable<EtapaProcessoInput['bancas']>[number];
type ProcedimentoDeRecursoInput = NonNullable<RegraDeRecursoDaFaseInput['procedimentos']>[number];

/**
 * Se o recurso da etapa tem regra resolvida contra o catálogo — só essas viajam no
 * comando.
 *
 * Exportada porque a prontidão do passo precisa do MESMO predicado para avisar o operador:
 * quando a conferência e o mapeador divergem, a tela aprova o que a gravação descarta.
 */
export function recursoResolvido(recurso: {
  readonly regraCodigo: string;
  readonly regraVersao: string;
}): boolean {
  return recurso.regraCodigo !== '' && recurso.regraVersao !== '';
}

/**
 * A fase como o comando a recebe.
 *
 * Os produtos, as bancas requeridas, a regra de recurso e a regra de
 * homologação atravessam inalterados: quem os edita é a superfície da
 * fase, e a gravação do cronograma substitui a coleção inteira — deixá-los de
 * fora aqui apagaria, a cada mudança de data, o que a fase declara publicar, as
 * bancas que ela requer e o recurso com prazo que corre do que ela publica.
 */
export function comoComandoDeFase(fase: FaseDoCronograma): FaseCronogramaInput {
  return {
    ...comoComandoDaAgendaDaFase(fase),
    ...comoComandoDoQueAFaseDeclara(fase),
    ...semValoresAusentes({ etapaDePreAnaliseChave: fase.etapaDePreAnaliseChave }),
  };
}

type AgendaDaFaseInput = Pick<
  FaseCronogramaInput,
  'ordem' | 'tipoFaseId' | 'inicio' | 'fim' | 'noMesmoMomentoDaAnterior' | 'unidadeResponsavelId'
>;

type DeclaracoesDaFaseInput = Omit<FaseCronogramaInput, keyof AgendaDaFaseInput>;

function comoComandoDaAgendaDaFase(fase: FaseDoCronograma): AgendaDaFaseInput {
  return {
    ordem: fase.ordem,
    tipoFaseId: fase.tipoFaseId,
    inicio: fase.inicio,
    fim: fase.fim,
    noMesmoMomentoDaAnterior: fase.noMesmoMomentoDaAnterior,
    unidadeResponsavelId: fase.unidadeResponsavelId,
  };
}

function comoComandoDoQueAFaseDeclara(fase: FaseDoCronograma): DeclaracoesDaFaseInput {
  return {
    produtos: fase.produtos.map(comoComandoDoProdutoDaFase),
    bancasRequeridas: fase.bancasRequeridas.map(comoComandoDeBancaRequerida),
    regraRecurso: fase.regraRecurso === null ? null : comoComandoDeRecursoDaFase(fase.regraRecurso),
    tiposDeDecisao: tiposDeDecisaoParaComando(fase.tiposDeDecisao),
    regraDeHomologacao: regraDeHomologacaoComoInput(fase.regraDeHomologacao),
    ...assinantesQueViajam(fase.assinantes),
    ...(fase.referenciaTemporalDosDados == null
      ? {}
      : { referenciaTemporalDosDados: fase.referenciaTemporalDosDados }),
  };
}

/**
 * O código que a tela não conhece segue na lista: o servidor o recusa com a mensagem do campo,
 * em vez de a tela descartá-lo em silêncio.
 */
function tiposDeDecisaoParaComando(
  declarados: readonly string[] | undefined,
): readonly TipoMotivoDeDecisaoCodigo[] {
  return emOrdemAlfabetica(declarados ?? []) as readonly TipoMotivoDeDecisaoCodigo[];
}

function comoComandoDoProdutoDaFase(produto: ProdutoDaFase): ProdutoDaFaseInput {
  return { atoCodigo: produto.atoCodigo, papel: produto.papel as ProdutoDaFaseInput['papel'] };
}

function comoComandoDeBancaRequerida(banca: BancaRequeridaDaFase): BancaRequeridaInput {
  return {
    id: banca.id,
    tipoBancaId: banca.tipoBancaId,
    categoriasDocumentoIds: [...banca.categoriasDocumentoIds],
    consequenciaDaAusencia: banca.consequenciaDaAusencia?.codigo ?? null,
    regraDeDeliberacao: regraComoInput(banca.regraDeDeliberacao),
    ...declaracoesDaBancaParaComando(banca),
    modalidadesDaConvocacao: banca.modalidadesDaConvocacao ?? [],
  };
}

function comoComandoDeRecursoDaFase(regra: RecursoDaFase): RegraDeRecursoDaFaseInput {
  return {
    regraCodigo: regra.regraCodigo,
    regraVersao: regra.regraVersao,
    atoAncoraCodigo: regra.atoAncoraCodigo,
    ...parametrosParaComando(regra),
    procedimentos: regra.procedimentos.map(comoComandoDoProcedimento),
  };
}

type ParametrosDoRecursoInput = Pick<
  RegraDeRecursoDaFaseInput,
  | 'prazoValor'
  | 'prazoUnidade'
  | 'admiteInstanciaSuperior'
  | 'prazoSegundaInstanciaValor'
  | 'prazoSegundaInstanciaUnidade'
  | 'efeitoSuspensivo'
  | 'quemPodeRecorrer'
  | 'formularioCodigo'
  | 'guardaDaVaga'
  | 'formaDeAberturaDoRecurso'
>;

/**
 * Os parâmetros do recurso como o comando os recebe, iguais na fase e na etapa. A guarda da vaga e
 * o prazo da 2ª instância em branco viajam como nulo e o valor lido viaja como veio: quem confere
 * a vigência e a combinação deles é o servidor; o prazo, a unidade dele, o efeito suspensivo
 * e a pergunta da instância superior interrompem a montagem quando
 * faltam: a conferência do passo os recusa antes, e aqui nunca viram um valor inventado.
 */
export function parametrosParaComando(parametros: ParametrosDoRecurso): ParametrosDoRecursoInput {
  return {
    ...parametrosExigidos(parametros),
    ...semValoresAusentes({ formaDeAberturaDoRecurso: parametros.formaDeAberturaDoRecurso }),
    formularioCodigo: codigoOuNulo(parametros.formularioCodigo),
    prazoSegundaInstanciaValor: decimalDoCampo(parametros.prazoSegundaInstanciaValor),
    prazoSegundaInstanciaUnidade: codigoOuNulo(parametros.prazoSegundaInstanciaUnidade),
    guardaDaVaga: codigoOuNulo(parametros.guardaDaVaga),
  };
}

type ParametrosExigidos = Pick<
  ParametrosDoRecursoInput,
  | 'prazoValor'
  | 'prazoUnidade'
  | 'admiteInstanciaSuperior'
  | 'efeitoSuspensivo'
  | 'quemPodeRecorrer'
>;

function parametrosExigidos(parametros: ParametrosDoRecurso): ParametrosExigidos {
  const { admiteInstanciaSuperior: instancia } = parametros;
  return {
    prazoValor: valorExigido(decimalDoCampo(parametros.prazoValor), 'o prazo do recurso'),
    prazoUnidade: codigoEscolhido(parametros.prazoUnidade, 'a unidade do prazo do recurso'),
    admiteInstanciaSuperior: respostaExigida(instancia, 'se o recurso admite instância superior'),
    efeitoSuspensivo: codigoEscolhido(
      parametros.efeitoSuspensivo,
      'o efeito suspensivo do recurso',
    ),
    // A ausência permite que o servidor devolva a recusa associada ao campo.
    quemPodeRecorrer: (parametros.quemPodeRecorrer ||
      undefined) as ParametrosExigidos['quemPodeRecorrer'],
  };
}

function codigoOuNulo<T extends string>(codigo: T | ''): T | null {
  return codigo === '' ? null : codigo;
}

/** O procedimento como o comando o recebe: a sugestão é só dica de leitura e não viaja. */
function comoComandoDoProcedimento(
  procedimento: ProcedimentoDeRecurso,
): ProcedimentoDeRecursoInput {
  return {
    tipoDeDecisao: codigoExigidoDoContrato(
      TipoMotivoDeDecisaoCodigo,
      procedimento.tipoDeDecisao,
      'tipo de decisão',
    ),
    alvo: alvoParaComando(procedimento.alvo),
    regraCodigo: procedimento.regraCodigo,
    regraVersao: procedimento.regraVersao,
  };
}

/**
 * A etapa como o comando a recebe.
 *
 * `id` só vai quando existe: é ele que diz ao servidor que a etapa é a mesma de
 * antes, e é por ele que desempate e cláusula de eliminação continuam
 * apontando para ela. Enviar `null` numa etapa que já existe a recriaria com
 * outro id, e as regras que a referenciam ficariam órfãs.
 *
 * Peso e nota mínima seguem em branco quando o campo está vazio — o domínio
 * distingue "não declarado" de zero, e mandar zero faria uma etapa sem peso
 * declarar que não conta para a nota.
 */
export function comoComandoDeEtapa(etapa: EtapaPontuada): EtapaProcessoInput {
  return {
    ...(etapa.id === null ? {} : { id: etapa.id }),
    ...comoComandoDoQueAEtapaSoCarrega(etapa),
    nome: etapa.nome.trim(),
    carater: etapa.carater as EtapaProcessoInput['carater'],
    tipoEtapaOrigemId: etapa.tipoEtapaOrigemId,
    ...comoComandoDaPontuacaoDaEtapa(etapa),
    ...comoComandoDaAvaliacaoDaEtapa(etapa),
    ...comoComandoDaAgendaDaEtapa(etapa),
    ...comoComandoDoQueAEtapaDeclara(etapa),
  };
}

function comoComandoDoQueAEtapaSoCarrega(etapa: EtapaPontuada) {
  return {
    ...semValoresAusentes({
      regraDeDivisaoDeVotos: etapa.regraDeDivisaoDeVotos,
      unidadeDasBancasId: etapa.unidadeDasBancasId,
    }),
    ...semValoresAusentes(etapa.vinculosDaPreAnalise ?? {}),
    condicaoDoPublico: etapa.condicaoDoPublico ?? [],
  };
}

function comoComandoDoQueAEtapaDeclara(
  etapa: EtapaPontuada,
): Pick<EtapaProcessoInput, 'produtos' | 'bancas' | 'recursos' | 'tiposDeDecisao'> {
  return {
    produtos: etapa.produtos.map(comoComandoDoProdutoDaEtapa),
    bancas: etapa.bancas.map(comoComandoDeBancaDaEtapa),
    recursos: comoComandoDosRecursosDaEtapa(etapa),
    tiposDeDecisao: tiposDeDecisaoParaComando(etapa.tiposDeDecisao),
  };
}

function comoComandoDaPontuacaoDaEtapa(
  etapa: EtapaPontuada,
): Pick<EtapaProcessoInput, 'peso' | 'notaMinima' | 'notaMaxima'> {
  return {
    peso: decimalDoCampo(etapa.peso),
    notaMinima: decimalDoCampo(etapa.notaMinima),
    notaMaxima: decimalDoCampo(etapa.notaMaxima ?? ''),
  };
}

function comoComandoDaAgendaDaEtapa(
  etapa: EtapaPontuada,
): Pick<EtapaProcessoInput, 'ordem' | 'faseCodigo' | 'inicio' | 'fim'> {
  return {
    ordem: etapa.ordem,
    faseCodigo: etapa.faseCodigo === '' ? null : etapa.faseCodigo,
    inicio: etapa.inicio === '' ? null : instanteDoCampo(etapa.inicio),
    fim: etapa.fim === '' ? null : instanteDoCampo(etapa.fim),
  };
}

function comoComandoDoProdutoDaEtapa(
  produto: EtapaPontuada['produtos'][number],
): ProdutoDaEtapaInput {
  return { atoCodigo: produto.atoCodigo, papel: produto.papel as ProdutoDaEtapaInput['papel'] };
}

export function comoComandoDeBancaDaEtapa(banca: BancaDaEtapa): BancaDaEtapaInput {
  return {
    id: banca.id,
    tipoBancaId: banca.tipoBancaId,
    consequenciaDaAusencia: banca.consequenciaDaAusencia?.codigo ?? null,
    regraDeDeliberacao: regraComoInput(banca.regraDeDeliberacao),
    ...declaracoesDaBancaParaComando(banca),
    modalidadesDaConvocacao: banca.modalidadesDaConvocacao ?? [],
  };
}

// Recurso sem regra resolvida não viaja: o catálogo ainda não respondeu, e mandá-la
// devolveria uma recusa de campo que o operador não sabe ligar ao que fez. Quem avisa
// que ela ficou de fora é `problemasDasEtapas`, na prontidão do passo — sumir com o
// trabalho do operador em silêncio era o defeito anterior.
function comoComandoDosRecursosDaEtapa(etapa: EtapaPontuada): RecursoDaEtapaInput[] {
  return etapa.recursos.filter(recursoResolvido).map(comoComandoDeRecursoDaEtapa);
}

type AvaliacaoDaEtapaInput = Pick<
  EtapaProcessoInput,
  | 'formaDeAvaliacao'
  | 'regraConsolidacaoCodigo'
  | 'regraConsolidacaoVersao'
  | 'passoDoLancamento'
  | 'itensDeAvaliacao'
  | 'escalaDeAtendimento'
>;

function comoComandoDaAvaliacaoDaEtapa(etapa: EtapaPontuada): AvaliacaoDaEtapaInput {
  const humana = etapa.formaDeAvaliacao === FORMA_HUMANA;
  return {
    // Regra e passo só existem na avaliação humana, e o servidor recusa os dois fora dela.
    formaDeAvaliacao: textoOuNulo(
      etapa.formaDeAvaliacao,
    ) as AvaliacaoDaEtapaInput['formaDeAvaliacao'],
    regraConsolidacaoCodigo: humana ? textoOuNulo(etapa.regraConsolidacaoCodigo) : null,
    regraConsolidacaoVersao: humana ? textoOuNulo(etapa.regraConsolidacaoVersao) : null,
    passoDoLancamento: humana ? decimalDoCampo(etapa.passoDoLancamento ?? '') : null,
    ...comoComandoDosItensDaAvaliacao(etapa),
  };
}

type ItensDaAvaliacaoInput = Pick<
  AvaliacaoDaEtapaInput,
  'itensDeAvaliacao' | 'escalaDeAtendimento'
>;

function comoComandoDosItensDaAvaliacao(etapa: EtapaPontuada): ItensDaAvaliacaoInput {
  return {
    itensDeAvaliacao: (etapa.itensDeAvaliacao ?? []).map(({ id, rotulo, pontuacaoMaxima }) => ({
      id,
      rotulo: rotulo.trim(),
      pontuacaoMaxima: decimalDoCampo(pontuacaoMaxima) ?? 0,
    })),
    escalaDeAtendimento: (etapa.escalaDeAtendimento ?? []).map((nivel) => ({
      ...semValoresAusentes({ chave: nivel.chave }),
      rotulo: nivel.rotulo.trim(),
      fracao: fracaoDoPercentual(nivel.percentual) ?? 0,
    })),
  };
}

function comoComandoDeRecursoDaEtapa(recurso: RecursoDaEtapa): RecursoDaEtapaInput {
  return {
    regraCodigo: recurso.regraCodigo,
    regraVersao: recurso.regraVersao,
    atoAncoraCodigo: recurso.atoAncoraCodigo,
    ...parametrosParaComando(recurso),
    procedimentos: recurso.procedimentos.map(comoComandoDoProcedimento),
  };
}

function textoOuNulo(valor: string | undefined): string | null {
  return valor === undefined || valor === '' ? null : valor;
}
