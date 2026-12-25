/** As frases do cadastro das bancas, num só lugar. */

import type { RecusaVista, TabelaDeRecusas } from '@uniplus/shared-ui/components';

import { LIMITE_DO_LOCAL, LIMITE_DO_NOME } from './formulario-da-banca';

export const TEXTO_DAS_REGRAS = 'Estas regras vêm do edital e não mudam por banca.';
export const TEXTO_SEM_BANCA = 'Nenhuma banca cadastrada para esta análise.';
export const TEXTO_DO_LIMITE_DO_CRONOGRAMA =
  'Os dias e horários de trabalho das bancas ficam dentro dele.';
/** A mesma frase no horário que se digita e no antigo que uma retificação deixou fora. */
export function textoForaDoCronograma(periodoPermitido: string): string {
  return `Fora do período permitido pelo cronograma: ${periodoPermitido}.`;
}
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

export const AJUDA_DOS_PARAMETROS =
  'Valem para as entrevistas de todas as bancas desta análise. Deixe em branco o que não houver.';
export const FALTA_A_DURACAO = 'Informe a duração da entrevista em minutos, a partir de 1.';
export const TOLERANCIA_INVALIDA =
  'Informe a tolerância em minutos, a partir de 0, ou deixe em branco.';
export const ANTECEDENCIA_INVALIDA =
  'Informe a antecedência em horas, a partir de 0, ou deixe em branco.';

export const AJUDA_DE_TRAZER =
  'Opcional. As pessoas entram na banca nova em montagem, para você conferir e confirmar depois.';
export const SEM_QUEM_TRAZER = 'Essa banca não tem integrantes para trazer.';
export const FALTAM_OS_NOMES =
  'Aguarde os nomes aparecerem ou escolha «Nenhuma banca» para gravar.';

export const TEXTO_DO_ENCERRAMENTO =
  'A banca encerrada deixa de receber pessoas e não aceita mais mudança. O registro dela continua na lista.';

export const TEXTO_DA_RESPOSTA_INCERTA =
  'Não recebemos a resposta do servidor e não sabemos se a operação foi feita. Pode tentar de novo: o sistema não repete o que já tiver sido feito.';

/** Para a alteração, que não tem chave de repetição: repetir depois de gravada é recusado. */
export const TEXTO_DA_GRAVACAO_INCERTA =
  'Não recebemos a resposta do servidor e não sabemos se a gravação foi feita. Feche a janela e confira na lista; se ela não carregar, leia-a de novo. Se ainda não estiver como você queria, abra a janela outra vez e use «Repetir envio».';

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
