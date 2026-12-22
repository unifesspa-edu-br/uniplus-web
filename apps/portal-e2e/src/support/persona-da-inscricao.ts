import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

export const PROCESSO_ID = process.env['E2E_PROCESSO_ID'] ?? '';
export const API_URL = process.env['E2E_API_URL'] ?? 'http://localhost:5000';

/** Os dados de uma persona fictícia do portal de documentação, como a inscrição os pede. */
export interface Persona {
  readonly usuario: string;
  readonly senha: string;
  readonly nome: string;
  /** O nome social da conta; nulo quando a conta não tem. */
  readonly nomeSocial: string | null;
  /** Os 11 dígitos, sem pontuação; só quem confere o CPF completo do titular precisa dele. */
  readonly cpf?: string;
  readonly cpfMascarado: string;
  readonly nascimento: string;
  readonly rg: string;
  readonly mae: string;
  readonly pai: string;
  readonly email: string;
  readonly celular: string;
  readonly fixo?: string;
  readonly cep: string;
  readonly numero: string;
  readonly uf: string;
  readonly cidade: string;
}

/** O comprovante mostra o telefone na forma oficial que a API grava: só os dígitos. */
export function somenteDigitos(texto: string): string {
  return texto.replace(/\D/g, '');
}

/** Fernanda Drumond, persona fictícia do portal de documentação, que usa o nome social Ariel. */
export const PERSONA = {
  usuario: 'fernanda.drumond',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Fernanda Laura Nicole Drumond',
  nomeSocial: 'Ariel Drumond',
  cpf: '69959836371',
  cpfMascarado: '***.598.363-**',
  nascimento: '1970-02-02',
  rg: '12.868.927-4',
  mae: 'Maria Marli',
  pai: 'Joaquim Eduardo Drumond',
  email: 'fernanda_laura_drumond@lhp.com.br',
  celular: '(67) 99490-8277',
  fixo: '(67) 3931-4637',
  cep: '79096730',
  numero: '743',
  uf: 'Mato Grosso do Sul',
  cidade: 'Campo Grande',
} as const satisfies Persona;

/** Helena Rezende, persona fictícia do portal de documentação, cuja conta começa sem nome social. */
export const HELENA: Persona = {
  usuario: 'helena.rezende',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Helena Bianca Sueli Rezende',
  nomeSocial: null,
  cpfMascarado: '***.287.930-**',
  nascimento: '1954-05-12',
  rg: '19.377.269-3',
  mae: 'Jéssica Tatiane',
  pai: 'Thomas Felipe Marcos Vinicius Rezende',
  email: 'helena_bianca_rezende@paginacom.com.br',
  celular: '(51) 98703-7357',
  cep: '90840510',
  numero: '336',
  uf: 'Rio Grande do Sul',
  cidade: 'Porto Alegre',
};

export const CAMILA: Persona = {
  usuario: 'camila.nunes',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Camila Isabelly Betina Nunes',
  nomeSocial: null,
  cpfMascarado: '***.006.489-**',
  nascimento: '2001-03-21',
  rg: '40.683.903-7',
  mae: 'Nina Sônia',
  pai: 'Igor Julio Nunes',
  email: 'camila_nunes@vcp.com.br',
  celular: '(34) 99314-2881',
  fixo: '(34) 2961-3183',
  cep: '38082136',
  numero: '884',
  uf: 'Minas Gerais',
  cidade: 'Uberaba',
};

export const CECILIA: Persona = {
  usuario: 'cecilia.assis',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Cecília Emilly Assis',
  nomeSocial: null,
  cpfMascarado: '***.567.152-**',
  nascimento: '1969-05-04',
  rg: '34.862.284-3',
  mae: 'Jéssica Olivia',
  pai: 'Bryan Francisco Assis',
  email: 'ceciliaemillyassis@aerobravo.com.br',
  celular: '(65) 99803-2925',
  fixo: '(65) 2517-3835',
  cep: '78149232',
  numero: '979',
  uf: 'Mato Grosso',
  cidade: 'Várzea Grande',
};

export const BARBARA: Persona = {
  usuario: 'barbara.porto',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Bárbara Sônia Porto',
  nomeSocial: null,
  cpfMascarado: '***.060.934-**',
  nascimento: '1948-07-08',
  rg: '44.064.150-0',
  mae: 'Eloá Isabelle',
  pai: 'Carlos Mário Porto',
  email: 'barbara_porto@example.com',
  celular: '(92) 99846-3057',
  fixo: '(92) 3764-8826',
  cep: '69099442',
  numero: '206',
  uf: 'Amazonas',
  cidade: 'Manaus',
};

/** Usada só pelo caso que envia a inscrição no teste do endereço: o outro caso salva rascunho. */
export const BRUNA: Persona = {
  usuario: 'bruna.peixoto',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Bruna Isis Peixoto',
  nomeSocial: null,
  cpfMascarado: '***.327.614-**',
  nascimento: '1978-02-22',
  rg: '17.302.357-5',
  mae: 'Alessandra Amanda',
  pai: 'Joaquim André Felipe Peixoto',
  email: 'brunaisispeixoto@digitalsj.com.br',
  celular: '(98) 98662-1893',
  fixo: '(98) 2563-8261',
  cep: '65059834',
  numero: '816',
  uf: 'Maranhão',
  cidade: 'São Luís',
};

/**
 * Com LARA, usada só pelo teste dos tipos de deficiência, que envia uma inscrição por pessoa. A conta
 * tem nome social; documento, filiação e endereço são dados fictícios do teste.
 */
export const PAULA: Persona = {
  usuario: 'paulo.rodrigues',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Paulo Luís Rodrigues',
  nomeSocial: 'Paula Rodrigues',
  cpfMascarado: '***.754.468-**',
  nascimento: '1992-03-13',
  rg: '28.771.581-4',
  mae: 'Sophia Adriana Juliana',
  pai: 'Thomas Caio Almeida',
  email: 'paulo.rodrigues-uniplus-dev@unifesspa.edu.br',
  celular: '(96) 99974-3350',
  fixo: '(96) 2756-9430',
  cep: '68929544',
  numero: '195',
  uf: 'Amapá',
  cidade: 'Santana',
};

export const LARA: Persona = {
  usuario: 'lara.aragao',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Lara Isadora Aragão',
  nomeSocial: null,
  cpfMascarado: '***.002.016-**',
  nascimento: '1992-03-21',
  rg: '44.270.376-4',
  mae: 'Patrícia Rayssa',
  pai: 'Sebastião Caleb José Aragão',
  email: 'laraisadoraaragao@example.com',
  celular: '(21) 99344-8673',
  fixo: '(21) 2735-3182',
  cep: '25545061',
  numero: '598',
  uf: 'Rio de Janeiro',
  cidade: 'São João de Meriti',
};

/** O nome social que a Helena cadastra em Meu perfil durante o teste e remove ao final. */
export const NOME_SOCIAL_DA_HELENA = 'Helena Rezende';

/** Uma das edições que o roteiro da API declara como aceitas pelo processo de validação. */
export const EDICAO_DO_ENEM = 'ENEM 2026';
export const MUNICIPIO_DO_FATOR = 'Marabá/PA';
export const MUNICIPIO_DE_RESIDENCIA_DO_FATOR = 'Itupiranga/PA';
export const ORGAO_EMISSOR = 'Secretaria de Segurança Pública (SSP)';
