import type { TipoEtapaDto } from '@uniplus/shared-data/configuracao';
import { CaraterEtapaCodigo } from '@uniplus/shared-data/selecao';
import { decimalDoCampo } from '../../shared/numero-do-campo';
import { FORMA_HUMANA } from '../../shared/forma-de-avaliacao';
import { escalaVale } from '../../shared/itens-de-avaliacao';
import type { EtapaPontuada, TipoCongeladoDaEtapa } from '../../processo-seletivo.models';

/** O caráter da etapa diz se ela entra na nota final. */
export function pontuaPorCarater(carater: string): boolean {
  return carater === CaraterEtapaCodigo.CLASSIFICATORIA || carater === CaraterEtapaCodigo.AMBAS;
}

/** O caráter da etapa diz se ela elimina candidato. */
export function eliminaPorCarater(carater: string): boolean {
  return carater === CaraterEtapaCodigo.ELIMINATORIA || carater === CaraterEtapaCodigo.AMBAS;
}

/** O que a conferência precisa saber de um tipo de etapa do cadastro. */
export interface TipoDeEtapaDoCatalogo {
  readonly nome: string;
  readonly avaliacao: Pick<
    TipoEtapaDto['avaliacao'],
    'admitePontuacao' | 'admiteEliminacao' | 'admiteConferencia' | 'notaDeOrigemNoEnem'
  >;
}

/**
 * A etapa traz a nota do ENEM do candidato, em vez de uma nota lançada por banca.
 *
 * Quem diz é o atributo do tipo, nunca o código: um código na tela envelheceria no dia em
 * que o cadastro ganhasse outro tipo com a mesma natureza. Na etapa gravada vale o que o
 * processo congelou, enquanto ela aponta para o mesmo tipo; trocar o tipo desfaz o vínculo,
 * e aí o que vale é o cadastro do tipo novo.
 */
export function declaraNotaDoEnem(
  etapa: Pick<EtapaPontuada, 'tipoEtapaOrigemId' | 'tipoCongelado'>,
  tipoDoCadastro: TipoDeEtapaDoCatalogo | undefined,
): boolean {
  const congelado = tipoCongeladoVigente(etapa);
  return congelado?.notaDeOrigemNoEnem ?? tipoDoCadastro?.avaliacao.notaDeOrigemNoEnem ?? false;
}

/**
 * O nome do tipo da etapa. O processo congela o tipo por cópia, então o nome gravado vale sobre o
 * cadastro e continua conhecido depois que o tipo sai dele: nesse caso o nome vem com a situação.
 * `undefined` quando a etapa não congelou o tipo e o cadastro não o tem.
 */
export function nomeDoTipoDaEtapa(
  etapa: Pick<EtapaPontuada, 'tipoEtapaOrigemId' | 'tipoCongelado'>,
  tipoDoCadastro: TipoDeEtapaDoCatalogo | undefined,
): string | undefined {
  const congelado = tipoCongeladoVigente(etapa);
  if (congelado === null) return tipoDoCadastro?.nome;
  return tipoDoCadastro === undefined ? `${congelado.nome} (removido do cadastro)` : congelado.nome;
}

/** O que a etapa congelou, enquanto ela aponta para o mesmo tipo; trocar o tipo desfaz o vínculo. */
function tipoCongeladoVigente(
  etapa: Pick<EtapaPontuada, 'tipoEtapaOrigemId' | 'tipoCongelado'>,
): TipoCongeladoDaEtapa | null {
  const congelado = etapa.tipoCongelado;
  return congelado != null && congelado.origemId === etapa.tipoEtapaOrigemId ? congelado : null;
}

/**
 * A etapa declara como a nota é obtida (forma de avaliação) e em que escala (nota máxima) quando
 * tem nota lançada — compõe a média ou corta por nota mínima, o que o caráter diz — e não é do
 * ENEM, cuja nota e escala vêm do INEP. A de conferência não recebe nota.
 */
export function declaraNotaMaxima(
  etapa: Pick<EtapaPontuada, 'carater' | 'tipoEtapaOrigemId' | 'tipoCongelado'>,
  tipoDoCadastro: TipoDeEtapaDoCatalogo | undefined,
): boolean {
  const temNota = pontuaPorCarater(etapa.carater) || eliminaPorCarater(etapa.carater);
  return temNota && !declaraNotaDoEnem(etapa, tipoDoCadastro);
}

/**
 * A etapa como a conferência e o envio a leem: só vale o que a tela pede dela. A que não tem
 * nota lançada não leva escala nem avaliação; a que não é de avaliação humana não leva regra de
 * consolidação nem passo, que só existem onde mais de um avaliador lança a nota.
 */
export function etapaComOQueDeclara(
  etapa: EtapaPontuada,
  tipoDoCadastro: TipoDeEtapaDoCatalogo | undefined,
): EtapaPontuada {
  if (!declaraNotaMaxima(etapa, tipoDoCadastro)) return semNotaLancada(etapa);
  const humana = etapa.formaDeAvaliacao === FORMA_HUMANA;
  const comAvaliacao = humana ? etapa : semConsolidacao(etapa);
  // A escala existe onde a banca atende cada item; com ela a banca escolhe o nível e não digita a
  // nota, então o passo do lançamento deixa de existir.
  return escalaVale(comAvaliacao)
    ? { ...comAvaliacao, passoDoLancamento: '' }
    : { ...comAvaliacao, escalaDeAtendimento: [] };
}

function semNotaLancada(etapa: EtapaPontuada): EtapaPontuada {
  return {
    ...semConsolidacao(etapa),
    notaMaxima: '',
    formaDeAvaliacao: '',
    itensDeAvaliacao: [],
    escalaDeAtendimento: [],
  };
}

function semConsolidacao(etapa: EtapaPontuada): EtapaPontuada {
  return {
    ...etapa,
    passoDoLancamento: '',
    regraConsolidacaoCodigo: '',
    regraConsolidacaoVersao: '',
  };
}

/**
 * Uma etapa compõe a nota quando pontua e declara peso **positivo**. Havendo
 * etapas, ao menos uma precisa fazê-lo: sem nenhuma, o divisor da média seria
 * zero, e o agregado recusa com uma mensagem que fala de nota final, não de
 * etapa.
 *
 * Peso zero não compõe: ele não soma ao divisor, e o domínio o recusa à parte,
 * exigindo peso maior que zero quando informado. Aceitá-lo aqui faria um
 * conjunto de etapas todo zerado passar na conferência da tela para ser
 * recusado no servidor por outro motivo — com uma mensagem que fala do peso de
 * uma etapa, não da nota final que ficou sem divisor.
 */
export function componeNota(etapa: EtapaPontuada): boolean {
  const peso = decimalDoCampo(etapa.peso);
  return pontuaPorCarater(etapa.carater) && peso !== null && peso > 0;
}

/** Caráter de uma etapa, com o rótulo que o operador lê. */
export const CARATERES = [
  { valor: CaraterEtapaCodigo.CLASSIFICATORIA, rotulo: 'Classificatória' },
  { valor: CaraterEtapaCodigo.ELIMINATORIA, rotulo: 'Eliminatória' },
  { valor: CaraterEtapaCodigo.AMBAS, rotulo: 'Classificatória e eliminatória' },
  { valor: CaraterEtapaCodigo.CONFERENCIA, rotulo: 'Conferência' },
] as const;

/** O rótulo do caráter como a etapa o declara; o código desconhecido aparece como veio. */
export function rotuloDoCarater(codigo: string): string {
  return CARATERES.find((opcao) => opcao.valor === codigo)?.rotulo ?? codigo;
}

function caraterAdmitido(
  carater: string,
  { avaliacao }: TipoDeEtapaDoCatalogo,
  notaDoEnem: boolean,
): boolean {
  const { admitePontuacao, admiteEliminacao, admiteConferencia } = avaliacao;
  if (carater === CaraterEtapaCodigo.CLASSIFICATORIA) return admitePontuacao;
  if (carater === CaraterEtapaCodigo.ELIMINATORIA) return admiteEliminacao && !notaDoEnem;
  if (carater === CaraterEtapaCodigo.CONFERENCIA) return admiteConferencia && !notaDoEnem;
  return admitePontuacao && admiteEliminacao;
}

/**
 * Os caracteres que a etapa pode ter, dado o tipo escolhido.
 *
 * A definição dos tipos de fase vem do cadastro de Configuração, onde cada tipo declara se compõe a nota final e
 * se elimina candidato — e não de uma lista de códigos escrita aqui, que envelheceria no dia
 * em que o CEPS cadastrasse um tipo novo. É essa definição que faz peso e nota mínima
 * desaparecerem de uma análise documental sem que a tela precise saber o que ela é.
 */
export function caracteresAdmitidos(
  tipo: TipoDeEtapaDoCatalogo | undefined,
  notaDoEnem: boolean,
  escolhido: string,
): readonly { valor: string; rotulo: string }[] {
  // Sem tipo escolhido não há o que restringir: a etapa ainda não disse de que natureza é.
  // A etapa de nota do ENEM sempre compõe a média: puramente eliminatória, ela ficaria
  // fora do divisor, e a nota que ela traz não pesaria em nada.
  const admitidos: readonly { valor: string; rotulo: string }[] =
    tipo === undefined
      ? CARATERES
      : CARATERES.filter((opcao) => caraterAdmitido(opcao.valor, tipo, notaDoEnem));

  return comCaraterJaGravado(admitidos, escolhido);
}

function comCaraterJaGravado(
  admitidos: readonly { valor: string; rotulo: string }[],
  escolhido: string,
): readonly { valor: string; rotulo: string }[] {
  if (escolhido === '' || admitidos.some((opcao) => opcao.valor === escolhido)) {
    return admitidos;
  }

  // Caráter que o cadastro deixou de admitir depois de a etapa ter sido gravada: continua na
  // lista, nomeado. Sumir seria o formulário mentindo sobre o que está gravado, e a gravação
  // seguinte recusaria sem que ninguém tivesse visto o quê.
  const rotulo = `${rotuloDoCarater(escolhido)} (não mais admitido)`;
  return [...admitidos, { valor: escolhido, rotulo }];
}
