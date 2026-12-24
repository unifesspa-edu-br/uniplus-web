import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { mesmoConteudo } from './mesmo-conteudo';
import { publicoAlterado } from './publico-da-etapa-no-resumo';
import { semCamposSomenteDeLeitura } from './sem-campos-somente-de-leitura';
import {
  comInicialMaiuscula,
  type DetalheNoArquivo,
  type ItemComDetalhes,
} from './situacao-no-arquivo';
import { leituraDaUnidadeDasBancas } from './unidade-das-bancas-no-resumo';
import { modalidadesDoDocumento } from '../vagas/conjunto-do-documento';

type Documento = DocumentoDaConfiguracao;
export type FaseDoArquivo = NonNullable<NonNullable<Documento['cronograma']>['fases']>[number];
export type EtapaDoArquivo = NonNullable<Documento['etapas']>[number];
type Campos = Readonly<Record<string, unknown>>;

const NOMES: Readonly<Record<string, string>> = {
  nome: 'nome',
  peso: 'peso',
  notaMinima: 'nota mínima',
  condicaoDoPublico: 'público',
  carater: 'caráter',
  tipoEtapaCodigo: 'tipo de etapa',
  notaMaxima: 'nota máxima',
  passoDoLancamento: 'passo do lançamento',
  formaDeAvaliacao: 'forma de avaliação',
  regraDeApuracaoDaAvaliacao: 'regra de consolidação',
  itensDeAvaliacao: 'itens de avaliação',
  escalaDeAtendimento: 'escala de atendimento',
  tipoFaseCodigo: 'tipo de fase',
  noMesmoMomentoDaAnterior: 'realização no mesmo momento da fase anterior',
  referenciaTemporalDosDados: 'data de referência dos dados',
  unidadeResponsavelCodigo: 'unidade responsável',
  regraDeHomologacao: 'regra de homologação',
  assinantes: 'assinantes',
  tiposDeDecisao: 'tipos de decisão',
  publicacoesPrevistas: 'atos publicados',
  regraRecurso: 'regra de recurso',
  recursos: 'recursos',
};

const PUBLICO = 'condicaoDoPublico';

/** Saem com antes e agora; dos outros dados sai só o nome. */
const COM_VALOR = ['nome', 'peso', 'notaMinima'];

/** Já aparecem em outra lista do resumo: datas, mudança de fase, bancas, votos, origem e pré-análise. */
const EM_OUTRA_LISTA = new Set([
  'chave',
  'inicio',
  'fim',
  'faseChave',
  'bancas',
  'bancasRequeridas',
  'regraDeDivisaoDeVotos',
  'faseProdutoraChave',
  'etapaProdutoraChave',
  'etapaDePreAnaliseChave',
]);

/** Os dados do recurso e da publicação que a lista das bancas e do recurso já mostra. */
const DO_RECURSO_EM_OUTRA_LISTA = [
  'prazoValor',
  'prazoUnidade',
  'admiteInstanciaSuperior',
  'efeitoSuspensivo',
  'quemPodeRecorrer',
  'formularioCodigo',
  'guardaDaVaga',
  'prazoSegundaInstanciaValor',
  'prazoSegundaInstanciaUnidade',
  'formaDeAberturaDoRecurso',
];
const JA_MOSTRADOS: Readonly<Record<string, readonly string[]>> = {
  regraRecurso: DO_RECURSO_EM_OUTRA_LISTA,
  recursos: DO_RECURSO_EM_OUTRA_LISTA,
  publicacoesPrevistas: ['bancaResponsavelChave', 'bancasQuePublicamChaves'],
};

interface LeituraDasPartes<T> {
  /** O caminho da lista no documento. */
  readonly lista: string;
  readonly partes: (documento: Documento) => readonly T[];
  readonly nome: (parte: T) => string;
  readonly modalidades: ReadonlyMap<string, string>;
  readonly unidade: (codigo: string) => string;
}

/** As fases ou etapas que continuam no arquivo com outros dados, e o que muda em cada uma. */
export function partesComOutrosDados<T extends FaseDoArquivo | EtapaDoArquivo>(
  publicado: Documento,
  arquivo: Documento,
  { lista, partes, nome, modalidades, unidade }: LeituraDasPartes<T>,
): ItemComDetalhes[] {
  const editaveis = (item: Documento) => partes(semCamposSomenteDeLeitura(item)) as Campos[];
  const [anteriores, atuais] = [publicado, arquivo].map(editaveis);
  const proprias = frasesProprias(publicado, arquivo, { modalidades, unidade });
  return partes(arquivo).flatMap((parte, posicao) => {
    const antes = anteriores.find(({ chave }) => chave === parte.chave);
    if (!antes) return [];
    const detalhes = detalhesDaParte({ lista, antes, depois: atuais[posicao] }, proprias);
    return detalhes.length ? [{ nome: nome(parte), detalhes }] : [];
  });
}

type LeituraDoPublico = (alteracao: AlteracaoDaParte) => DetalheNoArquivo[];

/** Os dados que têm a sua própria frase, e não entram na lista dos outros dados pelo nome. */
type FrasesProprias = Readonly<Record<string, LeituraDoPublico>>;

function frasesProprias(
  publicado: Documento,
  arquivo: Documento,
  { modalidades, unidade }: Pick<LeituraDasPartes<unknown>, 'modalidades' | 'unidade'>,
): FrasesProprias {
  return {
    [PUBLICO]: leituraDoPublico(publicado, arquivo, modalidades),
    unidadeDasBancasCodigo: leituraDaUnidadeDasBancas(unidade),
  };
}

function leituraDoPublico(
  publicado: Documento,
  arquivo: Documento,
  nomes: ReadonlyMap<string, string>,
): LeituraDoPublico {
  const doProcesso = {
    antes: modalidadesDoDocumento(publicado),
    depois: modalidadesDoDocumento(arquivo),
  };
  return ({ antes, depois }) =>
    publicoAlterado({ antes: antes[PUBLICO], depois: depois[PUBLICO] }, nomes, doProcesso);
}

interface AlteracaoDaParte {
  readonly lista: string;
  readonly antes: Campos;
  readonly depois: Campos;
}

function detalhesDaParte(
  alteracao: AlteracaoDaParte,
  proprias: FrasesProprias,
): DetalheNoArquivo[] {
  const { antes, depois } = alteracao;
  const mudou = camposAlterados(alteracao);
  const comValor = COM_VALOR.filter((campo) => mudou.includes(campo));
  const comFrase = mudou.filter((campo) => campo in proprias);
  const demais = mudou.filter((campo) => !comValor.includes(campo) && !comFrase.includes(campo));
  return [
    ...comValor.map((campo) => ({ texto: antesEAgora(campo, antes[campo], depois[campo]) })),
    ...comFrase.flatMap((campo) => proprias[campo](alteracao)),
    ...(demais.length ? [{ texto: nomesDosDados(demais, demais.length < mudou.length) }] : []),
  ];
}

function camposAlterados({ lista, antes, depois }: AlteracaoDaParte): string[] {
  const campos = new Set([...Object.keys(NOMES), ...Object.keys(antes), ...Object.keys(depois)]);
  return [...campos].filter((campo) => {
    if (EM_OUTRA_LISTA.has(campo)) return false;
    const [anterior, atual] = [antes, depois].map((item) => semJaMostrados(campo, item[campo]));
    return !mesmoConteudo(anterior, atual, `${lista}.${campo}`);
  });
}

/** Em lista, para que a regra que entra ou sai inteira continue a contar como mudança. */
function semJaMostrados(campo: string, valor: unknown): unknown {
  const mostrados = JA_MOSTRADOS[campo];
  if (!mostrados) return valor;
  const itens = [valor].flat().filter((item) => item != null) as Campos[];
  return itens.map((item) =>
    Object.fromEntries(Object.entries(item).filter(([nome]) => !mostrados.includes(nome))),
  );
}

function antesEAgora(campo: string, antes: unknown, depois: unknown): string {
  const texto = (valor: unknown) => {
    if (valor == null || valor === '') return 'sem valor';
    return typeof valor === 'number' ? valor.toLocaleString('pt-BR') : String(valor);
  };
  return `${comNome(campo)}: antes, ${texto(antes)}; agora, ${texto(depois)}`;
}

function comNome(campo: string): string {
  return comInicialMaiuscula(NOMES[campo] ?? 'outros dados');
}

function nomesDosDados(campos: readonly string[], haOutros: boolean): string {
  const nomes = [...new Set(campos.map((campo) => NOMES[campo] ?? 'outros dados'))].join(', ');
  return `${haOutros ? 'Outros dados que mudam' : 'Dados que mudam'}: ${nomes}`;
}
