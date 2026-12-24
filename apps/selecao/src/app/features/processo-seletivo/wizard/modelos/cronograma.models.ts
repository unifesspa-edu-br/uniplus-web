import type {
  CaraterEtapaCodigo,
  EtapaProcessoInput,
  FaseCronogramaInput,
} from '@uniplus/shared-data/selecao';

import type {
  LeituraDoRecurso,
  ParametrosDoRecurso,
} from '../shared/configuracao-do-recurso/parametros-do-recurso';
import type { BancaDaEtapa, BancaRequeridaDaFase } from './banca.models';
import type { RegraDeHomologacao } from './homologacao.models';
export type { BancaRequeridaDaFase } from './banca.models';

/**
 * Uma fase do cronograma. É referenciada pelo id do tipo de fase: código, dono, origem da data e
 * os sinalizadores que decidem o que ela exige são projeção do catálogo, congelados pelo servidor
 * na gravação. O `codigo` acompanha o id porque pendências e precedências falam em `INSCRICAO`,
 * não em uuid.
 *
 * A janela é instante em texto RFC 3339, não data: é a hora que separa o fim de um dia do começo
 * do seguinte.
 */
export interface FaseDoCronograma {
  readonly etapaDePreAnaliseChave?: string;
  readonly tipoFaseId: string;
  readonly codigo: string;
  readonly ordem: number;
  /** `null` só é válido em fase cuja data é definida na execução. */
  readonly inicio: string | null;
  readonly fim: string | null;
  /**
   * A fase acontece no mesmo momento da anterior. Não é editado aqui: viaja como foi lido, para a
   * gravação do cronograma, que substitui a coleção inteira, não o apagar.
   */
  readonly noMesmoMomentoDaAnterior: boolean;
  readonly produtos: readonly ProdutoDaFase[];
  /** Unidade que responde pela fase; `null` é aceito no rascunho e recusado na publicação. */
  readonly unidadeResponsavelId: string | null;
  readonly bancasRequeridas: readonly BancaRequeridaDaFase[];
  readonly regraRecurso: RecursoDaFase | null;
  readonly referenciaTemporalDosDados?: FaseCronogramaInput['referenciaTemporalDosDados'];
  /**
   * Quem assina o documento da fase, em ordem, pelo identificador da conta. Não é editado aqui: viaja
   * como foi lido, porque a gravação do cronograma substitui a fase inteira e a omissão os apaga.
   */
  readonly assinantes?: readonly string[];
  /**
   * Os tipos de decisão que a fase declara. O cronograma é gravado por substituição: lista ausente
   * apaga a declaração, e por isso a tela a devolve como a leu.
   */
  readonly tiposDeDecisao?: readonly string[];
  /**
   * Como a fase decide a homologação das inscrições; `null` é a fase sem essa capacidade. Obrigatório
   * de propósito: a gravação substitui a fase inteira, e quem monta a fase sem declará-la apaga a regra.
   */
  readonly regraDeHomologacao: RegraDeHomologacao | null;
  /** `null` numa fase acrescentada agora: quem a descreve é o catálogo. */
  readonly congelados: AtributosCongeladosDaFase | null;
}

/**
 * Uma publicação que a fase declara: o tipo de ato e o papel dele no ciclo recursal. Sem produto
 * com papel, a fase não produz resultado; sem produto preliminar, não há do que recorrer.
 *
 * O papel viaja como o texto do contrato, sem estreitar para um conjunto fechado: este passo não
 * o edita, e reduzir um token que o servidor acrescente o transformaria em "sem papel" na gravação
 * seguinte.
 */
export interface ProdutoDaFase {
  readonly atoCodigo: string;
  readonly papel: string | null;
}

/** Papel do produto de cujo instante de publicação o prazo de recurso conta. */
export const PAPEL_PRELIMINAR = 'PRELIMINAR';

/** Papel do produto que encerra a matéria: dele não cabe mais recurso. */
export const PAPEL_DEFINITIVO = 'DEFINITIVO';

/**
 * O que a fase congelou do catálogo ao entrar no processo. O catálogo é vivo e o cronograma não:
 * a fase removida depois continua valendo no edital, e sem estes atributos a tela esconderia do
 * operador a fase que ele precisa editar. O que a fase publica fica em `produtos`.
 */
export interface AtributosCongeladosDaFase {
  readonly origemData: string;
  readonly agrupaEtapas: boolean;
  readonly coletaInscricao: boolean;
  /** Se é nela que o candidato pede isenção da taxa. */
  readonly coletaSolicitacaoIsencao: boolean;
}

/**
 * A regra de recurso de uma fase; a **presença** dela é o que faz a fase admitir recurso. Os
 * parâmetros (prazos, instância superior, efeito suspensivo e guarda da vaga) são os mesmos do
 * recurso da etapa, e `leitura` guarda o que a resposta trouxe e o envio ignora.
 */
export interface RecursoDaFase extends ParametrosDoRecurso {
  readonly leitura: LeituraDoRecurso;
  readonly regraCodigo: string;
  readonly regraVersao: string;
  /**
   * Código do tipo de ato cujo produto ancora o prazo. A leitura devolve `produtoAncoraId`, e a
   * hidratação o cruza com os produtos da própria fase para reconstruir este campo. `''` é
   * ausência declarada, que a conferência cobra, e não um código que reancoraria o prazo em
   * outra publicação.
   */
  readonly atoAncoraCodigo: string;
  /** Procedimentos declarados para o recurso; a tela os mostra e os devolve como os leu. */
  readonly procedimentos: readonly ProcedimentoDeRecurso[];
}

/**
 * O que um procedimento de recurso contesta: um item de avaliação ou uma área do ENEM. O
 * procedimento sem alvo vale para o tipo de decisão inteiro.
 */
export type AlvoDoProcedimentoDeRecurso =
  | { readonly itemDeAvaliacaoId: string }
  | { readonly areaDoEnem: string };

/**
 * Como o recurso é julgado para um tipo de decisão: a regra do catálogo que o conduz. A `sugestao`
 * é o código da regra que o servidor recomenda e serve só de dica ao operador: não se edita e não
 * volta no comando, que recebe apenas o que o operador declarou.
 */
export interface ProcedimentoDeRecurso {
  readonly tipoDeDecisao: string;
  readonly alvo: AlvoDoProcedimentoDeRecurso | null;
  readonly regraCodigo: string;
  readonly regraVersao: string;
  readonly sugestao: string | null;
}

/**
 * Um item de avaliação da etapa. O `id` é atribuído e congelado pelo servidor: lançamento e
 * recurso apontam para ele, então é reenviado quando o item existe e fica `null` no item novo.
 */
export interface ItemDeAvaliacaoDaEtapa {
  /** Chave já atribuída no documento, transportada para a apresentação sem usar o id como substituto. */
  readonly chave?: string;
  readonly id: string | null;
  readonly rotulo: string;
  /** Texto até a conversão, como os demais campos numéricos do editor. */
  readonly pontuacaoMaxima: string;
}

/** Um nível da escala de atendimento; o operador digita o percentual, o comando envia a fração. */
export interface NivelDeAtendimentoDaEtapa {
  readonly chave?: string;
  readonly rotulo: string;
  readonly percentual: string;
}

/**
 * Uma etapa pontuada do processo, o eixo de nota (distinto do temporal): a janela dela é a da
 * fase que a agrupa. O `id` é reenviado quando a etapa existe, porque desempate e eliminação o
 * referenciam e perdê-lo ao reordenar os deixaria apontando para uma etapa que não existe mais.
 */
export interface VinculosDaPreAnalise {
  readonly faseProdutoraChave?: string;
  readonly etapaProdutoraChave?: string;
  readonly etapaDePreAnaliseChave?: string;
}

export type CondicaoDoPublicoDaEtapa = NonNullable<EtapaProcessoInput['condicaoDoPublico']>;
export type RegraDeDivisaoDeVotosDaEtapa = NonNullable<EtapaProcessoInput['regraDeDivisaoDeVotos']>;

export interface EtapaPontuada {
  /** Devolvido pela API; `null` enquanto a etapa é nova. */
  readonly id: string | null;
  /** Chave local da etapa, devolvida pela API; `null` enquanto a etapa é nova. */
  readonly chave: string | null;
  readonly condicaoDoPublico?: CondicaoDoPublicoDaEtapa;
  readonly regraDeDivisaoDeVotos?: RegraDeDivisaoDeVotosDaEtapa;
  readonly vinculosDaPreAnalise?: VinculosDaPreAnalise;
  /** Unidade que cuida das bancas; ausente quando a etapa segue a unidade da fase. */
  readonly unidadeDasBancasId?: string;
  readonly nome: string;
  readonly carater: CaraterEtapaCodigo | '';
  readonly tipoEtapaOrigemId: string;
  readonly peso: string;
  readonly notaMinima: string;
  /** Teto da escala de lançamento; vazio quando a etapa não tem nota ou ainda não o declarou. Ausente em rascunho anterior ao campo. */
  readonly notaMaxima?: string;
  /** Passo do lançamento da nota; só a etapa de avaliação humana o declara. */
  readonly passoDoLancamento?: string;
  /** Token da forma de avaliação (`OBJETIVA` ou `HUMANA`); vazio quando ainda não declarada. */
  readonly formaDeAvaliacao?: string;
  /** Regra de consolidação das notas dos avaliadores, do catálogo; vazia fora da forma humana. */
  readonly regraConsolidacaoCodigo?: string;
  readonly regraConsolidacaoVersao?: string;
  /** Critérios ou blocos em que a nota da etapa se divide; vazio quando a etapa não os declara. */
  readonly itensDeAvaliacao?: readonly ItemDeAvaliacaoDaEtapa[];
  /** Níveis entre os quais a banca escolhe em cada item; vazio quando a etapa lança nota digitada. */
  readonly escalaDeAtendimento?: readonly NivelDeAtendimentoDaEtapa[];
  readonly ordem: number;
  /**
   * Código do tipo de fase da fase a que a etapa pertence, o que permite a qualquer fase subdividir-se
   * (a habilitação com oito etapas, por exemplo). Vazio enquanto a etapa não declara fase.
   */
  readonly faseCodigo: string;
  /** O que a etapa publica: ato e papel no ciclo recursal. */
  readonly produtos: readonly ProdutoDaFase[];
  /** Janela própria da etapa, em hora de parede; vazio quando ela herda a da fase. */
  readonly inicio: string;
  readonly fim: string;
  readonly bancas: readonly BancaDaEtapa[];
  readonly recursos: readonly RecursoDaEtapa[];
  /** Tipos de decisão que a etapa declara, devolvidos como lidos: o cronograma se grava por substituição. */
  readonly tiposDeDecisao?: readonly string[];
  /**
   * O que o processo congelou do tipo quando a etapa foi gravada; vale sobre o cadastro enquanto a
   * etapa aponta para o mesmo tipo. Ausente na etapa ainda não gravada.
   */
  readonly tipoCongelado?: TipoCongeladoDaEtapa | null;
}

/** O que a etapa gravada congelou do tipo de etapa do cadastro. */
export interface TipoCongeladoDaEtapa {
  readonly origemId: string;
  readonly nome: string;
  readonly notaDeOrigemNoEnem: boolean;
}

/**
 * Um recurso da etapa. O prazo corre sempre da publicação do resultado preliminar da etapa, e
 * `atoAncoraCodigo` nomeia qual.
 * Os parâmetros são os mesmos da regra de recurso da fase.
 */
export interface RecursoDaEtapa extends ParametrosDoRecurso {
  /**
   * O `Id` que o servidor deu ao recurso na última gravação das etapas; muda a cada gravação.
   * Ausente enquanto o recurso é novo. Só serve a achar o recurso que uma recusa da publicação
   * aponta; não viaja no comando.
   */
  readonly id?: string;
  readonly leitura: LeituraDoRecurso;
  readonly regraCodigo: string;
  readonly regraVersao: string;
  readonly atoAncoraCodigo: string;
  readonly procedimentos: readonly ProcedimentoDeRecurso[];
}
