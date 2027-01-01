import type { RecusaDoComando } from '@uniplus/shared-core/http';
import type { TabelaDeRecusas } from '@uniplus/shared-ui/components';
import { TEXTO_DA_RESPOSTA_INCERTA } from '../recusas-da-composicao';

export const RECUSAS_DA_PORTARIA: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.portaria.', 'uniplus.selecao.banca.'],
  textos: {
    pessoa_sem_conta:
      'O CPF informado não tem uma conta ativa e única no Uni+. Peça à pessoa que acesse o Uni+ e tente novamente.',
    conta_sem_email_institucional:
      'A conta não tem e-mail institucional da Unifesspa. Peça à pessoa que use uma conta com esse e-mail.',
    limite_de_consultas_excedido:
      'Você atingiu o limite de consultas de conta por hora, que também vale para a inclusão. Aguarde antes de tentar de novo.',
  },
};

export const FALTA_O_NUMERO = 'Informe o número da portaria, com até 60 caracteres.';
export const FALTA_A_DATA = 'Informe a data da portaria, que não pode ser futura.';
export const FALTAM_AS_ANALISES = 'Marque ao menos uma análise.';
export const NUMERO_E_DATA_FIXOS =
  'Uma banca já foi confirmada com esta portaria: o número e a data não mudam mais.';
export const NUMERO_FIXO_E_DATA_FALTANDO =
  'Uma banca já foi confirmada com esta portaria: o número não muda mais. Para gravar, preencha a data, que ainda não está registrada.';
export const DATA_FALTANDO = 'Esta portaria não tem data registrada: preencha a data para gravar.';
export const ANALISES_QUE_NAO_MUDAM = 'Análises que a sua unidade não altera';
export const SEM_ANALISE_PARA_PORTARIA =
  'Não há análise deste processo em que a sua unidade possa cadastrar portaria.';

export const FALTA_O_CPF = 'Informe um CPF válido.';
export const FALTA_CONSULTAR = 'Consulte a conta pelo CPF antes de incluir.';
export const FALTA_O_TELEFONE = 'Informe o telefone com DDD.';
export const FALTA_O_EMAIL = 'Informe um e-mail de contato válido.';
export const FALTA_O_TERMO = 'Escolha o PDF do termo assinado.';
export const TEXTO_DO_TERMO_SEM_RESPOSTA =
  'Não recebemos a resposta do servidor ao registrar o arquivo do termo. O arquivo continua escolhido. Tente de novo: ele não é registrado duas vezes.';

export function textoDaRespostaIncerta(
  recusaEmTela: RecusaDoComando | null,
  recusaDoTermo: RecusaDoComando | null,
): string {
  const doTermo = recusaEmTela === recusaDoTermo && recusaDoTermo?.incerta === true;
  return doTermo ? TEXTO_DO_TERMO_SEM_RESPOSTA : TEXTO_DA_RESPOSTA_INCERTA;
}

export const FALTA_CONFERIR = 'Confira a assinatura no PDF e marque a caixa.';
export const PESSOA_JA_CONSTA = 'Esta pessoa já consta nesta portaria.';
export const TERMO_APROVEITADO =
  'Esta pessoa já tem um termo que vale para esta portaria: não é preciso enviar o arquivo.';
