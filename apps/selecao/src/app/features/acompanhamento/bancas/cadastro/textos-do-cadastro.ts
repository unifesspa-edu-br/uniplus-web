/** As frases do cadastro das bancas, num só lugar. */

import type { RecusaVista, TabelaDeRecusas } from '@uniplus/shared-ui/components';

import { LIMITE_DO_LOCAL, LIMITE_DO_NOME } from './formulario-da-banca';

export const TEXTO_DAS_REGRAS = 'Estas regras vêm do edital e não mudam por banca.';
export const TEXTO_SEM_BANCA = 'Nenhuma banca cadastrada para esta análise.';
export const TEXTO_DE_UMA_SO_BANCA =
  'O tipo desta banca pede duas ou mais bancas, e há só uma aberta. O aviso não impede nenhum trabalho.';
export const TEXTO_SEM_REGRAS =
  'As regras do edital desta análise não puderam ser mostradas aqui. Consulte o edital publicado.';

export const AJUDA_DO_NOME = `Até ${LIMITE_DO_NOME} caracteres.`;
export const AJUDA_DO_LOCAL = `Opcional. Até ${LIMITE_DO_LOCAL} caracteres.`;
export const TEXTO_DOS_PERIODOS =
  'Opcional. Informe cada faixa em que a banca trabalha; as faixas não podem coincidir.';

export const FALTA_O_NOME = 'Informe o nome da banca.';
export const NOME_LONGO = `O nome da banca aceita até ${LIMITE_DO_NOME} caracteres.`;
export const LOCAL_LONGO = `O local de trabalho da banca aceita até ${LIMITE_DO_LOCAL} caracteres.`;
export const FALTA_A_CHAMADA = 'Informe o número da chamada, a partir de 1.';
export const FALTA_O_INICIO = 'Informe o início do período.';
export const FALTA_O_TERMINO = 'Informe o término do período.';
export const TERMINO_ANTES_DO_INICIO = 'O término do período deve ser depois do início.';

export const AJUDA_DA_DURACAO =
  'Em minutos. Vale para as entrevistas de todas as bancas desta análise.';
export const FALTA_A_DURACAO = 'Informe a duração da entrevista em minutos, a partir de 1.';

export const TEXTO_DO_ENCERRAMENTO =
  'A banca encerrada deixa de receber pessoas e não aceita mais mudança. O registro dela continua na lista.';

export const TEXTO_DA_RESPOSTA_INCERTA =
  'Não recebemos a resposta do servidor e não sabemos se a operação foi feita. Pode tentar de novo: o sistema não repete o que já tiver sido feito.';

const TEXTO_DA_REVISAO_ANTIGA =
  'Feche a janela e abra de novo para partir do cadastro atual. O que você digitou aqui não será mantido.';

/** As mensagens das recusas são as da API; a tabela só tira o prefixo para achar o campo. */
export const RECUSAS_DO_CADASTRO: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.cadastro_de_bancas.'],
  textos: {},
};

/** O que a janela diz junto da recusa: a da revisão antiga pede para abrir de novo. */
export function complementoDaRecusa(recusa: RecusaVista, aviso: string): string {
  const antiga = recusa.gerais.some(({ codigo }) => codigo.endsWith('.desatualizado'));
  return antiga ? TEXTO_DA_REVISAO_ANTIGA : aviso;
}
