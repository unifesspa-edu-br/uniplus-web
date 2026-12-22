import { IDEMPOTENCY_PROBLEM_CODES } from '@uniplus/shared-core/idempotency';
import type { ReciboDoRecursoDto } from '@uniplus/shared-data/selecao';

import type { RecusaGeral } from '../formulario/gravacao-da-inscricao.tipo';
import { anuncioDasRecusasDeCampo } from '../formulario/recusa-gravacao-da-inscricao';
import { type VersaoGravada, dataDoEnvioPorExtenso } from './situacao-do-recurso';

/** O que o envio aceito fez: criou a primeira versão, criou outra ou encontrou o mesmo conteúdo gravado. */
export type EfeitoDoEnvio = 'apresentado' | 'alterado' | 'semMudanca';

export interface EnvioRecebido {
  readonly recibo: ReciboDoRecursoDto;
  readonly efeito: EfeitoDoEnvio;
}

export const TITULO_NAO_ENVIADO = 'O recurso não foi enviado';
const TITULO_SEM_CONFIRMACAO = 'Não conseguimos confirmar o envio';

export const RECUSA_POR_OUTRA_OPERACAO: RecusaGeral = {
  titulo: TITULO_NAO_ENVIADO,
  texto:
    'Outra operação do processo seletivo estava em andamento. Seu texto continua aqui. Espere um pouco e envie de novo.',
};

export const RECUSA_SEM_RECURSO_GRAVADO: RecusaGeral = {
  titulo: TITULO_NAO_ENVIADO,
  texto: 'Seu texto continua aqui. Envie de novo.',
};

export const AVISO_SEM_CONFERENCIA =
  'Não conseguimos conferir a última versão enviada. Seu texto continua aqui. Tente de novo.';

export const CONFIRA_A_VERSAO_GRAVADA =
  'Um envio anterior ficou sem resposta: confira no comprovante se a versão que vale traz o que você escreveu. Se precisar do texto desta página, copie-o antes de sair.';

/** A consulta não achou recurso, e o envio sem resposta ainda pode ser gravado depois dela. */
export const NADA_RECEBIDO_ATE_AGORA =
  'Nenhum recurso consta como recebido até agora, mas um envio anterior ficou sem resposta: confira mais tarde nos recursos da inscrição. Se precisar do texto desta página, copie-o antes de sair.';

/** Para a recusa que só aponta campos, quando um envio anterior ficou sem resposta. */
export const CONFIRA_O_QUE_FOI_INDICADO = 'Confira o que foi indicado e envie de novo.';

export const PRAZO_SEM_CONFERENCIA =
  'O prazo do recurso terminou. Um envio anterior ficou sem resposta, e não conseguimos conferir se ele foi recebido: veja nos recursos da inscrição o que está gravado. Se precisar do texto desta página, copie-o antes de sair.';

/** Com um envio que pode ter sido gravado, a tela não afirma que o recurso não foi enviado. */
export function tituloDoAviso(podeTerSidoGravado: boolean): string {
  return podeTerSidoGravado ? TITULO_SEM_CONFIRMACAO : TITULO_NAO_ENVIADO;
}

export const TEXTO_NAO_ENVIADO =
  'O texto que está nesta página não foi enviado. Se precisar dele, copie-o antes de sair.';

/** O que a tela diz quando não há como saber se o envio foi gravado; repeti-lo igual não o duplica. */
export function recusaSemConfirmacao(codigo: string | null): RecusaGeral {
  const emProcessamento = codigo === IDEMPOTENCY_PROBLEM_CODES.PROCESSING_CONFLICT;
  const oQueFazer = emProcessamento
    ? 'O envio anterior ainda está sendo processado. Espere um pouco e envie de novo sem mudar o texto.'
    : 'Seu texto continua aqui. Envie de novo sem mudar o texto para repetir o mesmo envio.';
  const texto = `${oQueFazer} Nos recursos da inscrição você vê o que já foi recebido.`;
  return { titulo: TITULO_SEM_CONFIRMACAO, texto };
}

/** A recusa deste envio não diz o que aconteceu com um anterior que ficou sem resposta. */
export function comRessalvaDoEnvioAnterior({ texto }: RecusaGeral): RecusaGeral {
  const ressalva =
    'Um envio anterior ficou sem resposta: confira nos recursos da inscrição o que foi recebido.';
  return { titulo: TITULO_SEM_CONFIRMACAO, texto: `${texto} ${ressalva}` };
}

export function recusaComMotivo(motivo: string): RecusaGeral {
  return { titulo: TITULO_NAO_ENVIADO, texto: motivo };
}

/** O que o leitor de tela ouve com as recusas; as de campo dizem quantas são, e a geral, onde ler. */
export function anuncioDasRecusas(quantidadeDeCampos: number, geral: RecusaGeral | null): string {
  const deCampo = quantidadeDeCampos > 0 ? anuncioDasRecusasDeCampo(quantidadeDeCampos) : null;
  if (geral === null) return deCampo ?? '';
  return deCampo
    ? `${deCampo} Leia também a mensagem de recusa.`
    : `${geral.titulo}. ${geral.texto}`;
}

/** O que a releitura mostrou da versão gravada, em relação à que a tela conhecia. */
export interface VersaoEncontrada {
  readonly atual: VersaoGravada;
  readonly mudou: boolean;
  /** Um envio desta página ficou sem resposta: ele pode ter sido gravado. */
  readonly podeSerDestaPagina: boolean;
}

export function avisoDaVersaoEncontrada(encontrada: VersaoEncontrada): string {
  const { numero } = encontrada.atual;
  const sobreOTexto = encontrada.podeSerDestaPagina
    ? 'Confira o comprovante dela antes de enviar de novo. Seu texto continua aqui'
    : 'Seu texto continua aqui e ainda não foi enviado';
  return `${origemDaVersao(encontrada)} ${sobreOTexto}; se enviar, ele substitui a versão ${numero}.`;
}

function origemDaVersao({ atual, mudou, podeSerDestaPagina }: VersaoEncontrada): string {
  if (!mudou) return `A última versão enviada continua sendo a versão ${atual.numero}.`;
  return podeSerDestaPagina
    ? `A versão ${atual.numero} já está gravada: ela pode ser do seu envio anterior, que ficou sem resposta, ou de outra aba.`
    : `Outra aba enviou a versão ${atual.numero}.`;
}

/**
 * A confirmação do envio, na tela e para o leitor de tela. O recibo prova que a versão foi recebida, não
 * que ela ainda é a última: a repetição de um envio devolve o recibo antigo.
 */
export function textoDoEnvioRecebido({ recibo, efeito }: EnvioRecebido): string {
  const { versao, apresentadaEm } = recibo;
  if (efeito === 'semMudanca')
    return `O conteúdo enviado é igual ao da versão ${versao}, já recebida. Nenhuma versão nova foi criada.`;
  const feito = efeito === 'apresentado' ? 'Recurso apresentado.' : 'Alteração enviada.';
  return `${feito} Recebemos a versão ${versao} em ${dataDoEnvioPorExtenso(apresentadaEm)}.`;
}
