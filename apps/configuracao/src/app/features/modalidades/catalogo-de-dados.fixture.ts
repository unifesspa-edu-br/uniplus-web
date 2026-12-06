import { codigoComRotulo } from '../dados-candidato/dados-candidato.fixtures';
import {
  ClassificacaoDeProtecaoCodigo,
  EscopoDadoCodigo,
  HipoteseLegalTratamentoCodigo,
} from '@uniplus/shared-data/configuracao';
import {
  OperadorCodigo,
  TipoDoDadoCodigo,
  OrigemDadoCodigo,
  QuantidadeDeValoresCodigo,
  type DadoCandidatoView,
  type DadoDoCatalogoDto,
} from '@uniplus/shared-data/configuracao';

const DADO_BOOLEANO: Omit<DadoCandidatoView, 'id' | 'codigo' | 'nome' | 'binding'> = {
  descricao: 'Dado do candidato.',
  dominio: { codigo: TipoDoDadoCodigo.SIM_OU_NAO, rotulo: 'Sim ou não' },
  origem: { codigo: OrigemDadoCodigo.DECLARADO, rotulo: 'Declarado' },
  cardinalidade: { codigo: QuantidadeDeValoresCodigo.VALOR_UNICO, rotulo: 'Um valor' },
  valoresDominio: null,
  pontoResolucao: 'INSCRICAO',
  valoresDominioDeclarados: null,
  fonteValores: null,
  ativo: true,
  escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
  classificacaoProtecao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.INTERNO, 'Interno'),
  hipoteseLegal: codigoComRotulo(
    HipoteseLegalTratamentoCodigo.EXECUCAO_POLITICAS_PUBLICAS,
    'Execução de políticas públicas',
  ),
  finalidadeTratamento: 'Aplicar a regra do certame.',
  protecaoAprovada: true,
  dependencias: [],
};

/** Um dado do catálogo como a API o devolve, para os testes da regra de aplicabilidade. */
export function dadoDoCatalogo(
  over: Partial<DadoCandidatoView> & Pick<DadoCandidatoView, 'codigo'>,
): DadoCandidatoView {
  return {
    ...DADO_BOOLEANO,
    id: over.codigo,
    nome: over.codigo,
    binding: `CAMPO_FORMULARIO:${over.codigo}`,
    ...over,
  };
}

export const ESCOLA_PUBLICA = dadoDoCatalogo({
  codigo: 'ESCOLA_PUBLICA',
  nome: 'Cursou o ensino médio em escola pública',
});

export const COR_RACA = dadoDoCatalogo({
  codigo: 'COR_RACA',
  nome: 'Cor/raça',
  dominio: { codigo: TipoDoDadoCodigo.OPCAO, rotulo: 'Opção' },
  valoresDominio: ['PRETA', 'PARDA', 'INDIGENA'],
  valoresDominioDeclarados: [
    { codigo: 'PRETA', descricao: 'Preta', ordem: 1, ativo: true },
    { codigo: 'PARDA', descricao: 'Parda', ordem: 2, ativo: true },
    { codigo: 'INDIGENA', descricao: 'Indígena', ordem: 3, ativo: true },
  ],
});

/** O dado da própria modalidade: a regra de aplicabilidade não pode citá-lo. */
export const MODALIDADE = dadoDoCatalogo({
  codigo: 'MODALIDADE',
  nome: 'Modalidade de concorrência',
  dominio: { codigo: TipoDoDadoCodigo.OPCAO, rotulo: 'Opção' },
  origem: { codigo: OrigemDadoCodigo.CALCULADO, rotulo: 'Calculado' },
  valoresDominio: ['AC', 'LB_PPI'],
  binding: 'REGRA_DE_CALCULO:MODALIDADE',
});

const IGUALDADE = [
  { codigo: OperadorCodigo.IGUAL, rotulo: 'é' },
  { codigo: OperadorCodigo.DIFERENTE, rotulo: 'não é' },
] as const;

const PERTINENCIA = [
  { codigo: OperadorCodigo.ALGUM_DE, rotulo: 'é um de' },
  { codigo: OperadorCodigo.NENHUM_DE, rotulo: 'não é nenhum de' },
] as const;

const CATEGORICO = [...IGUALDADE, ...PERTINENCIA] as const;

/** A leitura pública do catálogo: cada dado no envelope, com os operadores que ele admite. */
export const CATALOGO: readonly DadoDoCatalogoDto[] = [
  { dado: ESCOLA_PUBLICA, operadoresAdmitidos: IGUALDADE },
  { dado: COR_RACA, operadoresAdmitidos: CATEGORICO },
  { dado: MODALIDADE, operadoresAdmitidos: CATEGORICO },
];
