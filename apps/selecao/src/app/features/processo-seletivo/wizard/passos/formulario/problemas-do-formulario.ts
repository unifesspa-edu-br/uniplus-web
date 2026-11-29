import { TipoDeCampoCodigo } from '@uniplus/shared-data/selecao';
import { referenciaEmFase } from './apuracao-da-idade';
import { todosOsCampos } from '@uniplus/shared-inscricao/formulario';
import type {
  ExigenciasDoRascunho,
  FormularioDeInscricao,
  WizardDraft,
} from '../../processo-seletivo.models';
import { fatosCitadosPelasExigencias } from './fatos-coletados-da-inscricao';
import { FATO_DA_IDADE } from './apuracao-da-idade';
import { camposComImpedimentoIncompleto } from './impedimentos-do-formulario';

/**
 * O que impede gravar o formulário.
 *
 * A exigência da política temporal é do gate de publicação, e é espelhada aqui porque descobrir
 * no último passo que falta uma data obriga a refazer o caminho inteiro.
 */
export function problemasDoFormulario(
  formulario: FormularioDeInscricao,
  exigencias: ExigenciasDoRascunho,
  fasesVivas: ReadonlySet<string>,
): readonly string[] {
  return [
    ...problemasDosRotulos(formulario),
    ...problemasDosImpedimentos(formulario),
    ...problemasDaApuracaoDaIdade(formulario.referenciaTemporal, exigencias, fasesVivas),
  ];
}

function problemasDosRotulos(formulario: FormularioDeInscricao): string[] {
  return formulario.formularios
    .filter(({ conteudo }) =>
      todosOsCampos(conteudo).some((campo) => campo.apresentacao.rotulo.trim() === ''),
    )
    .map(
      ({ codigo }) =>
        `Todo campo do formulário ${codigo} precisa do rótulo que o candidato vai ler.`,
    );
}

function problemasDosImpedimentos(formulario: FormularioDeInscricao): string[] {
  return formulario.formularios.flatMap(({ codigo, conteudo }) =>
    camposComImpedimentoIncompleto(conteudo).map(
      (campo) =>
        `O campo ${campo.apresentacao.rotulo.trim() || campo.fatoCodigo} do formulário ${codigo} tem impedimento sem a condição ou sem a mensagem ao candidato. Preencha os dois ou desligue o impedimento.`,
    ),
  );
}

const SEM_INSTANTE_DA_IDADE =
  'Há documento exigido por faixa etária. Declare contra que instante a idade do candidato é apurada — sem isso a publicação é recusada.';
const SEM_DATA_DA_IDADE = 'A apuração por data específica precisa da data.';
const SEM_FASE_DA_IDADE =
  'A apuração da idade aponta uma fase que não está no cronograma. Escolha outra fase, ou apure por data específica.';

function problemasDaApuracaoDaIdade(
  referencia: FormularioDeInscricao['referenciaTemporal'],
  exigencias: ExigenciasDoRascunho,
  fasesVivas: ReadonlySet<string>,
): string[] {
  const semInstante =
    fatosCitadosPelasExigencias(exigencias).has(FATO_DA_IDADE) && referencia.tipo === '';
  const semData = referencia.tipo === 'DATA_ESPECIFICA' && referencia.data === '';
  const semFase = referenciaEmFase(referencia.tipo) && !fasesVivas.has(referencia.faseCodigo);
  return [
    ...(semInstante ? [SEM_INSTANTE_DA_IDADE] : []),
    ...(semData ? [SEM_DATA_DA_IDADE] : []),
    ...(semFase ? [SEM_FASE_DA_IDADE] : []),
  ];
}

/**
 * Os fatos cujo domínio não é vocabulário fechado do catálogo: os valores que o candidato pode
 * escolher saem do que ESTE processo oferta em atendimento especializado. O tipo de deficiência
 * não está aqui: ele oferece os tipos do cadastro em qualquer processo, com ou sem oferta
 * (UNI-REQ-0012).
 */
const FATOS_COM_DOMINIO_NA_OFERTA = [
  { codigo: 'CONDICAO_ATENDIMENTO', rotulo: 'a condição de atendimento', lista: 'condicoes' },
  { codigo: 'RECURSO_ACESSIBILIDADE', rotulo: 'o recurso de acessibilidade', lista: 'recursos' },
] as const;

/** Todo formulário do processo conta: o campo na isenção ou na habilitação esbarra na mesma oferta vazia. */
function fatosDeSelecaoPerguntados(formulario: FormularioDeInscricao): ReadonlySet<string> {
  return new Set(
    formulario.formularios
      .flatMap((outro) => todosOsCampos(outro.conteudo))
      .filter((campo) =>
        [TipoDeCampoCodigo.ESCOLHA_UNICA, TipoDeCampoCodigo.ESCOLHA_MULTIPLA].some(
          (tipo) => campo.apresentacao.tipoDeCampo === tipo,
        ),
      )
      .map((campo) => campo.fatoCodigo),
  );
}

/**
 * Campos que o formulário pergunta e para os quais a oferta não declara valor nenhum a escolher.
 *
 * O acoplamento é real e a publicação o cobra: um campo de seleção sobre esse fato com
 * oferta vazia é pendência estrutural. Dizê-lo no passo que acrescenta o campo, e no da oferta,
 * evita ao operador descobrir na revisão com o caminho inteiro a refazer.
 */
export function camposSemValoresOfertados(
  formulario: FormularioDeInscricao,
  atendimento: WizardDraft['atendimento'],
): readonly string[] {
  const perguntados = fatosDeSelecaoPerguntados(formulario);
  return FATOS_COM_DOMINIO_NA_OFERTA.filter(
    (fato) => perguntados.has(fato.codigo) && atendimento[fato.lista].length === 0,
  ).map((fato) => fato.rotulo);
}
