import { CODIGO_NOME_DUPLICADO } from './perfil-form';

/** A segunda causa representa uma recusa de perfil sem tratamento próprio no formulário. */
export const CAUSAS_DO_NOME_DUPLICADO = [
  { field: 'nome', code: CODIGO_NOME_DUPLICADO, message: 'Já existe esse nome.' },
  { code: 'uniplus.autorizacao.perfil.sem_permissao', message: 'Confira o pedido.' },
];
