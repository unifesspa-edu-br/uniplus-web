import type { TabelaDeRecusas } from '@uniplus/shared-ui/components';

export const RECUSAS_DA_PORTARIA: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.portaria.', 'uniplus.selecao.banca.'],
  textos: {},
};

export const FALTA_O_NUMERO = 'Informe o número da portaria, com até 60 caracteres.';
export const FALTA_A_DATA = 'Informe a data da portaria, que não pode ser futura.';
export const FALTAM_AS_ANALISES = 'Marque ao menos uma análise.';
export const SEM_ANALISE_PARA_PORTARIA =
  'Não há análise deste processo em que a sua unidade possa cadastrar portaria.';

export const FALTA_O_CPF = 'Informe um CPF válido.';
export const FALTA_CONSULTAR = 'Consulte a conta pelo CPF antes de incluir.';
export const FALTA_O_TELEFONE = 'Informe o telefone com DDD.';
export const FALTA_O_EMAIL = 'Informe um e-mail de contato válido.';
export const FALTA_O_TERMO = 'Escolha o PDF do termo assinado.';
export const FALTA_CONFERIR = 'Confira a assinatura no PDF e marque a caixa.';
export const PESSOA_JA_CONSTA = 'Esta pessoa já consta nesta portaria.';
export const TERMO_APROVEITADO =
  'Esta pessoa já tem um termo que vale para esta portaria: não é preciso enviar o arquivo.';
