import {
  EscopoDadoCodigo,
  ClassificacaoDeProtecaoCodigo,
  HipoteseLegalTratamentoCodigo,
} from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import {
  DADO_SIM_OU_NAO,
  ORIGEM_DECLARADA,
  VALOR_UNICO,
} from '../../shared/valores-do-catalogo.testing';
import {
  OperadorCodigo as OperadorDoCatalogo,
  type DadoDoCatalogoDto,
  type ModeloFormularioView,
} from '@uniplus/shared-data/configuracao';
import {
  type FormularioDto,
  BlocoSistemaCodigo,
  TipoPaginaFormularioCodigo,
  TipoObrigatoriedadeCodigo,
  OperadorCodigo,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';

import type { AtributosCongeladosDaFase, FaseDoCronograma } from '../../processo-seletivo.models';
import { rotulado } from '../../shared/enum-da-resposta.testing';

export const BASE = 'http://localhost:5000';
export const PROCESSO_ID = '01960000-0000-7000-0000-0000000007aa';
export const ROTA_PROCESSO = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}`;
const ROTA_FORMULARIOS = `${BASE}/api/selecao/admin/processos-seletivos/${PROCESSO_ID}/formularios`;
export const ROTA_INSCRICAO = `${ROTA_FORMULARIOS}/INSCRICAO`;
export const ROTA_HABILITACAO = `${ROTA_FORMULARIOS}/HABILITACAO`;
export const ROTA_APLICACAO = `${ROTA_FORMULARIOS}/aplicacoes-de-modelo`;
export const ROTA_MODELOS = `${BASE}/api/configuracao/admin/modelos-formulario`;
export const PROBLEM_JSON = { 'content-type': 'application/problem+json' };

type ItemDoFormulario = FormularioDto['coleta']['itens'][number];
type PaginaDoFormulario = FormularioDto['paginas'][number];

export const CONGELADOS_DA_INSCRICAO: AtributosCongeladosDaFase = {
  origemData: 'NO_EDITAL',
  agrupaEtapas: false,
  coletaInscricao: true,
  coletaSolicitacaoIsencao: false,
};

export const FASE_INSCRICAO: FaseDoCronograma = {
  tipoFaseId: 'fc-inscricao',
  codigo: 'INSCRICAO',
  ordem: 0,
  inicio: null,
  fim: null,
  unidadeResponsavelId: null,
  produtos: [],
  noMesmoMomentoDaAnterior: false,
  bancasRequeridas: [],
  regraRecurso: null,
  regraDeHomologacao: null,
  congelados: CONGELADOS_DA_INSCRICAO,
};

export const FASE_HABILITACAO: FaseDoCronograma = {
  ...FASE_INSCRICAO,
  tipoFaseId: 'fc-habilitacao',
  codigo: 'HABILITACAO',
  ordem: 1,
  congelados: { ...CONGELADOS_DA_INSCRICAO, coletaInscricao: false },
};

const APRESENTACAO_BOOLEANA: Omit<ItemDoFormulario['apresentacao'], 'rotulo'> = {
  tipoDeCampo: rotulado(TipoDeCampoCodigo.SIM_OU_NAO),
  ajuda: null,
  pedirConfirmacao: false,
};

const REGRAS_SEMPRE_OBRIGATORIO: ItemDoFormulario['regras'] = {
  exibicao: null,
  obrigatoriedade: { tipo: rotulado(TipoObrigatoriedadeCodigo.SEMPRE), predicado: null },
  restricoes: [],
  impedimento: null,
};

export const campo = (
  dadoCodigo: string,
  ordem: number,
  paginaCodigo: string,
): ItemDoFormulario => ({
  dadoCodigo,
  ordem,
  paginaCodigo,
  apresentacao: { ...APRESENTACAO_BOOLEANA, rotulo: dadoCodigo },
  regras: REGRAS_SEMPRE_OBRIGATORIO,
  opcoes: null,
  formato: null,
});

const tituloDaPagina = (codigo: string): string =>
  codigo === 'S1' ? 'Condições especiais' : codigo;

export const pagina = (
  codigo: string,
  ordem: number,
  bloco: BlocoSistemaCodigo | null = null,
): PaginaDoFormulario => ({
  codigo,
  ordem,
  tipo: rotulado(
    bloco === null ? TipoPaginaFormularioCodigo.SECAO : TipoPaginaFormularioCodigo.BLOCO,
  ),
  bloco: bloco === null ? null : rotulado(bloco),
  apresentacao: { titulo: tituloDaPagina(codigo), descricao: null, aviso: null },
  exibicao: null,
});

/** A inscrição como o servidor a devolve: com a seção dos dados básicos que a API acrescenta. */
export const GRAVADO: FormularioDto = {
  codigo: 'INSCRICAO',
  obrigatorio: true,
  faseId: 'F-INSCRICAO',
  titulo: 'Inscrição — Medicina 2027',
  modeloOrigem: null,
  paginas: [
    pagina('DADOS_BASICOS', 0),
    pagina('S1', 1),
    pagina('REVISAO_E_ACEITE', 2, BlocoSistemaCodigo.REVISAO_E_ACEITE),
  ],
  coleta: {
    itens: [
      campo('NOME', 0, 'DADOS_BASICOS'),
      {
        ...campo('PCD', 1, 'S1'),
        regras: {
          ...REGRAS_SEMPRE_OBRIGATORIO,
          obrigatoriedade: {
            tipo: rotulado(TipoObrigatoriedadeCodigo.QUANDO),
            predicado: [[{ dado: 'NOME', operador: rotulado(OperadorCodigo.IGUAL), valor: 'x' }]],
          },
        },
      },
    ],
    grupos: [
      {
        codigo: 'FAMILIA',
        ordem: 3,
        paginaCodigo: 'S1',
        rotulo: 'FAMILIA',
        ocorrencias: { minimo: 0, maximo: null, incluiCandidato: false },
        regras: {
          exibicao: null,
          obrigatoriedade: { tipo: rotulado(TipoObrigatoriedadeCodigo.SEMPRE), predicado: null },
        },
        subitens: [],
      },
    ],
  },
  termos: [],
};

export const PROCESSO = {
  formularios: [GRAVADO],
  cronogramaFases: [{ id: 'F-INSCRICAO', codigo: 'INSCRICAO', coletaInscricao: true }],
};

/** O dado como a leitura pública do catálogo o devolve: no envelope, com os operadores declarados. */
export const PCD_NO_CATALOGO: DadoDoCatalogoDto = {
  dado: {
    id: 'f-pcd',
    codigo: 'PCD',
    nome: 'Pessoa com deficiência',
    descricao: 'Se o candidato é pessoa com deficiência.',
    dominio: DADO_SIM_OU_NAO,
    origem: ORIGEM_DECLARADA,
    cardinalidade: VALOR_UNICO,
    valoresDominio: null,
    pontoResolucao: 'INSCRICAO',
    binding: 'CAMPO_FORMULARIO:PCD',
    valoresDominioDeclarados: null,
    fonteValores: null,
    ativo: true,
    escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
    classificacaoProtecao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.PESSOAL, 'Pessoal'),
    hipoteseLegal: codigoComRotulo(
      HipoteseLegalTratamentoCodigo.EXECUCAO_POLITICAS_PUBLICAS,
      'Execução de políticas públicas',
    ),
    finalidadeTratamento: 'Conferir a condição da pessoa com deficiência.',
    protecaoAprovada: true,
    dependencias: [],
  },
  operadoresAdmitidos: [
    { codigo: OperadorDoCatalogo.IGUAL, rotulo: 'é' },
    { codigo: OperadorDoCatalogo.DIFERENTE, rotulo: 'não é' },
  ],
};

export const HABILITACAO_GRAVADA = {
  ...GRAVADO,
  codigo: 'HABILITACAO',
  faseId: 'F-HABILITACAO',
  paginas: [pagina('REVISAO_E_ACEITE', 0, BlocoSistemaCodigo.REVISAO_E_ACEITE)],
  coleta: { itens: [], grupos: [] },
};

const CONTEUDO_VAZIO_DO_MODELO: ModeloFormularioView['conteudo'] = {
  titulo: null,
  paginas: [],
  itens: [],
  termos: [],
  pressupostos: [],
  grupos: [],
  conjuntoDeDocumentos: { documentosExigidos: [], gruposDeDocumentos: [] },
};

/** O modelo serve à fase de inscrição, ou às outras fases. */
export const modelo = (
  id: string,
  nome: string,
  serveA: 'INSCRICAO' | 'HABILITACAO',
): ModeloFormularioView => ({
  id,
  codigo: id.toUpperCase(),
  declaracao: { serveAFaseDeInscricao: serveA === 'INSCRICAO', obrigatorio: true },
  ativo: true,
  descritivo: { nome, descricao: null, tipoProcessoCodigo: 'REGULAR_UNIFICADO' },
  conteudo: CONTEUDO_VAZIO_DO_MODELO,
});

export const MODELOS = [
  modelo('insc', 'Inscrição de Medicina', 'INSCRICAO'),
  modelo('hab', 'Habilitação padrão', 'HABILITACAO'),
];

export const relato = (formularioCodigo: string) => ({
  formularioCodigo,
  dadosTrazidosParaAInscricao: [],
  dadosMantidosNaInscricao: [],
  descartados: [],
  derivacoesCopiadas: [],
  derivacoesMantidas: [],
});

/** A inscrição que a cópia deixa no servidor: sem PCD, que o modelo não traz. */
export const INSCRICAO_COPIADA = {
  ...GRAVADO,
  modeloOrigem: { id: 'insc', codigo: 'INSC' },
  coleta: { itens: [campo('NOME', 0, 'DADOS_BASICOS')], grupos: [] },
};

export const PROCESSO_COM_DERIVACOES = { ...PROCESSO, regrasDerivacao: [] };

export const RECUSA_REMOCAO = {
  type: 'about:blank',
  title: 'A remoção foi recusada.',
  status: 422,
  code: 'uniplus.selecao.processo_seletivo.mutacao_fora_de_estado_editavel',
  traceId: '00000000000000000000000000000004',
};
