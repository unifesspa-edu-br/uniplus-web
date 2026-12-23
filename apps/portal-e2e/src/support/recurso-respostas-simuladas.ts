/**
 * As respostas simuladas da API do recurso, e só elas. A API real ainda não tem essas rotas: os
 * corpos seguem o contrato em rascunho e devem ser comparados com o OpenAPI quando ele for publicado.
 */
import type {
  ComprovanteDoRecursoDto,
  DecisaoContestavelDto,
  FormularioApresentadoDoProcessoDto,
  ReciboDoRecursoDto,
  RecursoDaInscricaoDto,
  RecursoDto,
  VersaoDoRecursoDto,
} from '@uniplus/shared-data/selecao';
import { PERSONA } from './persona-da-inscricao';

export const PROCESSO_ID_DO_RECURSO = '0199e000-0000-7000-8000-0000000026a1';
export const PRAZO_ID = '0199e000-0000-7000-8000-0000000026b1';
export const DADO_JUSTIFICATIVA = 'JUSTIFICATIVA_DO_RECURSO';
export const NUMERO_DA_INSCRICAO = '2027000123';
export const CODIGO_DE_VERIFICACAO = 'b'.repeat(64);
export const MOTIVO_DO_PRAZO_TERMINADO =
  'Depois do fim do prazo, o recurso não é aceito nem alterado.';
export const MOTIVO_DA_INSCRICAO_CANCELADA =
  'Sua inscrição foi cancelada e não admite recurso neste processo.';

const ENVIADO_EM = '2027-01-27T14:05:09Z';
const PRAZO = {
  inicioDaAdmissao: '2027-01-26T21:00:00Z',
  inicioDaContagem: '2027-01-27T03:00:00Z',
  encerraEm: '2027-01-29T03:00:00Z',
};
/** O primeiro instante sem recurso é a meia-noite: a tela diz o último minuto do dia anterior. */
export const FIM_DO_PRAZO_NA_TELA = 'até as 23h59 de 28/01/2027 (horário de Belém)';

function decisaoContestavel(tipoDeDecisao: string, descricao: string): DecisaoContestavelDto {
  return {
    decisao: {
      tipoFaseOrigemId: '0199e000-0000-7000-8000-0000000026c1',
      etapaProcessoId: null,
      tipoDeDecisao,
      alvo: null,
      chamadaId: null,
    },
    descricao,
    lugar: 'Resultado Final',
    contestada: false,
  };
}

export const CLASSIFICACAO = decisaoContestavel('CLASSIFICACAO', 'Classificação');
export const NOTA = decisaoContestavel('NOTA_DA_ETAPA', 'Nota da etapa');

const PRAZO_SEM_RECURSO: RecursoDaInscricaoDto = {
  prazoDeRecursoId: PRAZO_ID,
  resultado: {
    tipoCodigo: 'RESULTADO_CLASSIFICACAO',
    tipoNome: 'Resultado da classificação',
    ciclo: 1,
    publicadoEm: '2027-01-26T21:00:00Z',
  },
  prazo: PRAZO,
  decisoesContestaveis: [CLASSIFICACAO, NOTA],
  recurso: null,
  podeApresentar: true,
  podeAlterar: false,
  impedimento: null,
};

/** O prazo na lista: sem recurso enviado, ou com a versão informada, que a pessoa pode alterar. */
export function prazoDaLista(versaoEnviada: number | null = null): RecursoDaInscricaoDto {
  if (versaoEnviada === null) return PRAZO_SEM_RECURSO;
  return {
    ...PRAZO_SEM_RECURSO,
    recurso: {
      versaoAtual: versaoEnviada,
      apresentadoEm: ENVIADO_EM,
      ultimaVersaoEm: ENVIADO_EM,
    },
    podeApresentar: false,
    podeAlterar: true,
  };
}

/** O prazo em que a pessoa só consulta, com o motivo que a API informa. */
export function prazoSomenteLeitura(
  versaoEnviada: number | null,
  mensagem: string,
  codigo = 'uniplus.selecao.recurso.fora_do_prazo',
): RecursoDaInscricaoDto {
  return {
    ...prazoDaLista(versaoEnviada),
    podeApresentar: false,
    podeAlterar: false,
    impedimento: { codigo, mensagem },
  };
}

export function recursoGravado(versao: number): RecursoDto {
  return {
    prazoDeRecursoId: PRAZO_ID,
    versao,
    apresentadaEm: ENVIADO_EM,
    podeAlterar: true,
    decisoes: [CLASSIFICACAO.decisao],
    respostas: { [DADO_JUSTIFICATIVA]: `Texto gravado na versão ${versao}.` },
    grupos: {},
    aceites: [],
  };
}

export function recibo(versao: number): ReciboDoRecursoDto {
  return {
    prazoDeRecursoId: PRAZO_ID,
    numeroInscricao: NUMERO_DA_INSCRICAO,
    versao,
    apresentadaEm: ENVIADO_EM,
    codigoDeVerificacao: CODIGO_DE_VERIFICACAO,
  };
}

export function versoes(ultima: number): VersaoDoRecursoDto[] {
  return Array.from({ length: ultima }, (_, indice) => ({
    versao: indice + 1,
    apresentadaEm: ENVIADO_EM,
    vale: indice + 1 === ultima,
  }));
}

/** O que o comprovante traz igual em qualquer versão. */
const COMUM_AOS_COMPROVANTES = {
  numeroInscricao: NUMERO_DA_INSCRICAO,
  nome: PERSONA.nome,
  processo: 'Processo seletivo de teste 2027',
  resultado: 'Resultado da classificação',
  apresentadaEm: ENVIADO_EM,
  codigoDeVerificacao: CODIGO_DE_VERIFICACAO,
  decisoes: ['Classificação (Resultado Final)'],
  termos: [],
};

export function comprovanteDoRecurso(
  versao: number,
  resposta: string,
  vale: boolean,
): ComprovanteDoRecursoDto {
  return { ...COMUM_AOS_COMPROVANTES, versao, vale, secoes: secoesRespondidas(resposta) };
}

function secoesRespondidas(resposta: string): ComprovanteDoRecursoDto['secoes'] {
  type Item = ComprovanteDoRecursoDto['secoes'][number]['itens'][number];
  const item: Item = {
    rotulo: 'Justificativa',
    descricao: '',
    tipo: { codigo: 'TEXTO' as Item['tipo']['codigo'], rotulo: 'Texto' },
    componente: { codigo: 'PADRAO' as Item['componente']['codigo'], rotulo: 'Padrão' },
    valor: resposta,
  };
  return [{ codigo: 'DADOS', titulo: 'Justificativa do recurso', grupos: [], itens: [item] }];
}

type Formulario = FormularioApresentadoDoProcessoDto['formulario'];
type TipoDePagina = Formulario['paginas'][number]['tipo']['codigo'];
type ItemColetado = Formulario['coleta']['itens'][number];
type ItemDasRegras = Formulario['regras']['paginas'][number]['itens'][number];
type Obrigatoriedade = NonNullable<ItemDasRegras['regras']['obrigatoriedade']>['tipo'];

type FormatoDoCampo = NonNullable<ItemColetado['formato']>['codigo'];
type Restricao = NonNullable<ItemDasRegras['regras']['restricoes']>[number];

const TAMANHO_DA_JUSTIFICATIVA: Restricao = {
  tipo: 'TAMANHO_TEXTO' as Restricao['tipo'],
  minimo: 20,
  maximo: 5000,
  entradas: null,
  dados: null,
  dataMinima: null,
  dataMaxima: null,
};

const PAGINA: Formulario['paginas'][number] = {
  codigo: 'DADOS',
  codigoNasRegras: 'Recurso:DADOS',
  ordem: 0,
  tipo: { codigo: 'SECAO' as TipoDePagina, rotulo: 'Seção' },
  bloco: null,
  apresentacao: { titulo: 'Justificativa do recurso', descricao: null, aviso: null },
};

const CAMPO: ItemColetado = {
  dadoCodigo: DADO_JUSTIFICATIVA,
  ordem: 0,
  paginaCodigo: 'Recurso:DADOS',
  formato: { codigo: 'LIVRE' as FormatoDoCampo, rotulo: 'Livre' },
  valoresSelecionaveis: null,
  apresentacao: {
    rotulo: 'Justificativa',
    tipoDeCampo: {
      codigo: 'TEXTO' as ItemColetado['apresentacao']['tipoDeCampo']['codigo'],
      rotulo: 'Texto',
    },
    ajuda: null,
    pedirConfirmacao: false,
  },
};

const REGRA_DO_CAMPO: ItemDasRegras = {
  dadoCodigo: DADO_JUSTIFICATIVA,
  oferta: null,
  formato: 'LIVRE' as ItemDasRegras['formato'],
  regras: {
    exibicao: null,
    obrigatoriedade: { tipo: 'SEMPRE' as Obrigatoriedade, predicado: null },
    restricoes: [TAMANHO_DA_JUSTIFICATIVA],
    impedimento: null,
  },
};

const FORMULARIO: FormularioApresentadoDoProcessoDto = {
  codigo: 'RECURSO_RESULTADO_FINAL_PRELIMINAR',
  obrigatorio: true,
  comprovacaoDocumental: null,
  dependenciasDaAvaliacao: null,
  dependenciasDoFator: null,
  faseId: 'fase',
  formulario: {
    titulo: 'Recurso',
    paginas: [PAGINA],
    termos: [],
    coleta: { itens: [CAMPO], grupos: [] },
    pressupostos: { datasDeReferenciaDosDados: [], fusoDoEnvio: 'America/Belem', dados: [] },
    regras: {
      paginas: [{ codigo: 'Recurso:DADOS', exibicao: null, grupos: [], itens: [REGRA_DO_CAMPO] }],
      termos: [],
      derivacoes: [],
      agregados: [],
    },
  },
};

export const FORMULARIO_DO_RECURSO = { prazo: PRAZO, formulario: FORMULARIO };
