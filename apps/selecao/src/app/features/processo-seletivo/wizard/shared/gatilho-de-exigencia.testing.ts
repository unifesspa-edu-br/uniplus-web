import {
  DADO_NUMERICO,
  DADO_OPCAO,
  DADO_SIM_OU_NAO,
  ORIGEM_CALCULADA,
  ORIGEM_DECLARADA,
  VALOR_UNICO,
  VARIOS_VALORES,
} from './valores-do-catalogo.testing';
import { OperadorCodigo, type DadoCandidatoComOperadores } from '@uniplus/shared-data/configuracao';

import type { ExigenciaDeDocumento } from '../processo-seletivo.models';
import { dadoEscolhivel, dadosParaGatilho, type DadoEscolhivel } from './gatilho-de-exigencia';

const PERTINENCIA = [
  { codigo: OperadorCodigo.IGUAL, rotulo: 'é' },
  { codigo: OperadorCodigo.DIFERENTE, rotulo: 'não é' },
  { codigo: OperadorCodigo.ALGUM_DE, rotulo: 'é um de' },
  { codigo: OperadorCodigo.NENHUM_DE, rotulo: 'não é nenhum de' },
] as const;
const IGUALDADE = [
  { codigo: OperadorCodigo.IGUAL, rotulo: 'é' },
  { codigo: OperadorCodigo.DIFERENTE, rotulo: 'não é' },
] as const;
const COMPARACAO = [
  { codigo: OperadorCodigo.IGUAL, rotulo: 'é igual a' },
  { codigo: OperadorCodigo.DIFERENTE, rotulo: 'é diferente de' },
  { codigo: OperadorCodigo.MAIOR_IGUAL, rotulo: 'é maior ou igual a' },
  { codigo: OperadorCodigo.MENOR_IGUAL, rotulo: 'é menor ou igual a' },
] as const;

const DADO_PADRAO = {
  operadoresAdmitidos: PERTINENCIA,
  nome: '',
  descricao: null,
  dominio: DADO_OPCAO,
  origem: ORIGEM_DECLARADA,
  cardinalidade: VALOR_UNICO,
  valoresDominio: null,
  pontoResolucao: 'INSCRICAO',
  valoresDominioDeclarados: null,
} as const;

/** Um dado do catálogo, na forma em que a API o entrega. */
export function view(
  parcial: Partial<DadoCandidatoComOperadores> & Pick<DadoCandidatoComOperadores, 'codigo'>,
): DadoCandidatoComOperadores {
  const { codigo } = parcial;
  const id = `00000000-0000-0000-0000-${codigo.length.toString().padStart(12, '0')}`;
  const identidade = { id, nome: codigo, binding: `CAMPO_FORMULARIO:${codigo}` };
  return { ...DADO_PADRAO, ...identidade, ...parcial } as DadoCandidatoComOperadores;
}

export const SEXO = view({
  codigo: 'SEXO',
  nome: 'Sexo',
  valoresDominio: ['MASCULINO', 'FEMININO', 'INTERSEXO'],
});

export const NACIONALIDADE = view({
  codigo: 'NACIONALIDADE',
  nome: 'Nacionalidade',
  valoresDominio: ['BRASILEIRA', 'NATURALIZADA', 'ESTRANGEIRA'],
});

export const COR_RACA = view({
  codigo: 'COR_RACA',
  nome: 'Cor ou raça',
  valoresDominio: ['BRANCA', 'PRETA', 'PARDA', 'INDIGENA', 'AMARELA'],
});

export const FAIXA_ETARIA = view({
  codigo: 'FAIXA_ETARIA',
  nome: 'Faixa etária',
  dominio: DADO_NUMERICO,
  origem: ORIGEM_CALCULADA,
  binding: 'ATRIBUTO_CANDIDATO:FAIXA_ETARIA',
  operadoresAdmitidos: COMPARACAO,
});

export const PCD = view({
  codigo: 'PCD',
  nome: 'Pessoa com deficiência',
  dominio: DADO_SIM_OU_NAO,
  operadoresAdmitidos: IGUALDADE,
});

export const MODALIDADE = view({
  codigo: 'MODALIDADE',
  nome: 'Modalidade de concorrência',
  origem: ORIGEM_CALCULADA,
  cardinalidade: VARIOS_VALORES,
  binding: 'REGRA_DE_CALCULO:MODALIDADE',
});

export const CONDICAO_ATENDIMENTO = view({
  codigo: 'CONDICAO_ATENDIMENTO',
  nome: 'Condição de atendimento especializado',
  cardinalidade: VARIOS_VALORES,
});

export const CATALOGO = [
  SEXO,
  NACIONALIDADE,
  COR_RACA,
  FAIXA_ETARIA,
  PCD,
  MODALIDADE,
  CONDICAO_ATENDIMENTO,
];

export function escolhivel(dado: DadoCandidatoComOperadores): DadoEscolhivel {
  const traduzido = dadoEscolhivel(dado);
  if (traduzido === null) throw new Error(`Dado sem domínio conhecido: ${dado.codigo}`);
  return traduzido;
}

const EXIGENCIA_PADRAO: ExigenciaDeDocumento = {
  chave: null,
  tipoDocumentoId: 'titulo-de-eleitor',
  faseCodigo: 'INSCRICAO',
  etapaChave: null,
  formularioCodigo: null,
  exigenciaDeEnvioChave: null,
  aplicabilidade: 'CONDICIONAL',
  obrigatorio: true,
  consequenciaIndeferimento: '',
  condicoes: [],
  basesLegais: [],
  prazoDeEmissao: null,
  validade: null,
  formatosPermitidos: { tipo: 'qualquer' } as const,
  tamanhoMaximoBytes: null,
};

export function exigencia(parcial: Partial<ExigenciaDeDocumento> = {}): ExigenciaDeDocumento {
  return { ...EXIGENCIA_PADRAO, ...parcial };
}

export function catalogo(): ReadonlyMap<string, DadoEscolhivel> {
  return new Map(dadosParaGatilho(CATALOGO).map((dado) => [dado.codigo, dado]));
}
