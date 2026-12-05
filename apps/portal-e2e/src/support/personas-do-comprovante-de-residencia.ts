import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import type { Persona } from './persona-da-inscricao';

export const REGINA: Persona = {
  usuario: 'regina.cavalcanti',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Regina Lívia Patrícia Cavalcanti',
  nomeSocial: null,
  cpfMascarado: '***.348.752-**',
  nascimento: '1976-08-03',
  rg: '47.097.988-4',
  mae: 'Brenda Eliane Ester',
  pai: 'Rodrigo Benício Sebastião Cavalcanti',
  email: 'reginaliviacavalcanti@example.com',
  celular: '(95) 98553-0991',
  fixo: '(95) 2645-6589',
  cep: '69317236',
  numero: '637',
  uf: 'Roraima',
  cidade: 'Boa Vista',
};

export const OLIVIA: Persona = {
  usuario: 'olivia.baptista',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Olivia Antonella Malu Baptista',
  nomeSocial: null,
  cpfMascarado: '***.859.584-**',
  nascimento: '1947-06-23',
  rg: '31.519.097-8',
  mae: 'Laura Sabrina',
  pai: 'Benjamin Emanuel Baptista',
  email: 'olivia.antonella.baptista@example.com',
  celular: '(61) 98968-8832',
  fixo: '(61) 2744-2141',
  cep: '71882101',
  numero: '516',
  uf: 'Distrito Federal',
  cidade: 'Brasília',
};
