import {
  type FormularioDaConvocacaoResumoDto,
  SituacaoDoPrazoDeEnvioCodigo,
  SituacaoDoPreenchimentoCodigo,
} from '@uniplus/shared-data/selecao';
import type { UiAlertVariant } from '@uniplus/shared-ui/components';
import { FUSO_INSTITUCIONAL, formatarDataBr, formatarDataComFuso } from '@uniplus/shared-utils';

/** Em que ponto está o envio de um formulário da convocação, como a pessoa lê na página. */
export interface SituacaoDoEnvio {
  readonly variante: UiAlertVariant;
  readonly titulo: string;
  readonly texto: string;
  /** Só com o prazo aberto as respostas podem ser vistas em campos e alteradas. */
  readonly mostraFormulario: boolean;
}

/** A API devolve os prazos sem o fuso; a tela os escreve no da Unifesspa, e nunca no do aparelho. */
const HORARIO_DA_UNIFESSPA = { id: FUSO_INSTITUCIONAL, nome: 'Belém' };

/**
 * Traduz o prazo e o envio em texto. Quem diz se o prazo está aberto é a API, pelo relógio do
 * servidor: o relógio do aparelho pode estar errado.
 */
export function situacaoDoEnvio(resumo: FormularioDaConvocacaoResumoDto): SituacaoDoEnvio {
  if (enviadoEmOutraConvocacao(resumo)) return ENVIADO_EM_OUTRA_CONVOCACAO;
  switch (resumo.situacaoDoPrazo.codigo) {
    case SituacaoDoPrazoDeEnvioCodigo.NAO_ABERTO:
      return comPrazoNaoAberto(resumo);
    case SituacaoDoPrazoDeEnvioCodigo.ABERTO:
      return foiEnviado(resumo) ? enviadoNoPrazo(resumo) : comPrazoAberto(resumo);
    case SituacaoDoPrazoDeEnvioCodigo.ENCERRADO:
      return foiEnviado(resumo) ? enviadoEEncerrado(resumo) : encerradoSemEnvio(resumo);
  }
}

/** O envio que conta é o desta convocação; o feito em outra da mesma inscrição não vale aqui. */
export function foiEnviado(resumo: FormularioDaConvocacaoResumoDto): boolean {
  return resumo.situacao?.codigo === SituacaoDoPreenchimentoCodigo.ENVIADO;
}

/** A API não aceita rascunho, arquivo nem envio nesta convocação quando outra já enviou. */
function enviadoEmOutraConvocacao(resumo: FormularioDaConvocacaoResumoDto): boolean {
  return resumo.jaEnviado && !foiEnviado(resumo);
}

const ENVIADO_EM_OUTRA_CONVOCACAO: SituacaoDoEnvio = {
  variante: 'info',
  titulo: 'Formulário enviado em outra convocação',
  texto:
    'Você já enviou este formulário em outra convocação sua. Nesta convocação, não é possível enviá-lo de novo.',
  mostraFormulario: false,
};

/** De quando até quando se pode enviar, ou nulo enquanto falta uma das datas. */
export function periodoDoEnvio(resumo: FormularioDaConvocacaoResumoDto): string | null {
  const { inicioDoEnvio, fimDoEnvio } = resumo;
  if (inicioDoEnvio === null || fimDoEnvio === null) return null;
  const inicio = formatarDataBr(inicioDoEnvio, 'datetime', FUSO_INSTITUCIONAL);
  return `De ${inicio} até ${instantePorExtenso(fimDoEnvio)}`;
}

const PRAZO_NAO_DEFINIDO: SituacaoDoEnvio = {
  variante: 'info',
  titulo: 'O prazo de envio ainda não foi definido',
  texto: 'Você poderá preencher este formulário quando o prazo de envio começar.',
  mostraFormulario: false,
};

/** A API trata como não aberto o prazo sem início ou sem fim, porque ele ainda não foi definido. */
function comPrazoNaoAberto(resumo: FormularioDaConvocacaoResumoDto): SituacaoDoEnvio {
  const { inicioDoEnvio, fimDoEnvio } = resumo;
  if (inicioDoEnvio === null || fimDoEnvio === null) return PRAZO_NAO_DEFINIDO;
  return {
    variante: 'info',
    titulo: 'O prazo de envio ainda não começou',
    texto: `Você poderá preencher este formulário a partir de ${instantePorExtenso(inicioDoEnvio)}. O prazo termina em ${instantePorExtenso(fimDoEnvio)}.`,
    mostraFormulario: false,
  };
}

function comPrazoAberto({ fimDoEnvio }: FormularioDaConvocacaoResumoDto): SituacaoDoEnvio {
  return {
    variante: 'info',
    titulo: 'O prazo de envio está aberto',
    texto: fraseComData('O prazo termina em', fimDoEnvio),
    mostraFormulario: true,
  };
}

function enviadoNoPrazo(resumo: FormularioDaConvocacaoResumoDto): SituacaoDoEnvio {
  return {
    variante: 'success',
    titulo: 'Formulário enviado',
    texto: juntarFrases(
      fraseComData('Enviado em', resumo.enviadoEm),
      fraseComData('O prazo termina em', resumo.fimDoEnvio),
      'Vale o que você enviou: uma mudança feita aqui só passa a valer depois de um novo envio.',
    ),
    mostraFormulario: true,
  };
}

const MUDANCA_DE_DOCUMENTOS_QUE_NAO_VALE =
  'Os documentos que você acrescentou ou retirou depois do envio não foram enviados e não valem.';

function enviadoEEncerrado(resumo: FormularioDaConvocacaoResumoDto): SituacaoDoEnvio {
  return {
    variante: 'success',
    titulo: 'Formulário enviado',
    texto: juntarFrases(
      fraseComData('Enviado em', resumo.enviadoEm),
      fraseComData('O prazo de envio terminou em', resumo.fimDoEnvio),
      'Vale o que você enviou, e não é mais possível alterar as respostas.',
      resumo.alteracaoNaoEnviada ? MUDANCA_DE_DOCUMENTOS_QUE_NAO_VALE : '',
    ),
    mostraFormulario: false,
  };
}

function encerradoSemEnvio({ fimDoEnvio }: FormularioDaConvocacaoResumoDto): SituacaoDoEnvio {
  return {
    variante: 'warning',
    titulo: 'O prazo terminou e o formulário não foi enviado',
    texto: juntarFrases(
      fraseComData('O prazo de envio desta convocação terminou em', fimDoEnvio),
      'Não é mais possível preencher nem enviar este formulário.',
    ),
    mostraFormulario: false,
  };
}

/** Data e hora no fuso da Unifesspa, com o fuso escrito. */
export function instantePorExtenso(instante: string): string {
  return formatarDataComFuso(instante, HORARIO_DA_UNIFESSPA);
}

/** A frase com a data, ou nada quando a API não informa a data. */
function fraseComData(inicio: string, instante: string | null): string {
  return instante === null ? '' : `${inicio} ${instantePorExtenso(instante)}.`;
}

function juntarFrases(...frases: readonly string[]): string {
  return frases.filter((frase) => frase !== '').join(' ');
}
