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

const TITULO_NAO_ENVIADO = 'O recurso não foi enviado';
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
  'Não conseguimos conferir a última versão enviada. Seu texto continua aqui e ainda não foi enviado. Tente de novo.';

export const TEXTO_NAO_ENVIADO =
  'O texto que está nesta página não foi enviado. Se precisar dele, copie-o antes de sair.';

/** O que a tela diz quando não há como saber se o envio foi gravado; repeti-lo igual não o duplica. */
export function recusaSemConfirmacao(codigo: string | null): RecusaGeral {
  const emProcessamento = codigo === IDEMPOTENCY_PROBLEM_CODES.PROCESSING_CONFLICT;
  const texto = emProcessamento
    ? 'O envio anterior ainda está sendo processado. Espere um pouco e envie de novo sem mudar o texto.'
    : 'Seu texto continua aqui. Envie de novo sem mudar o texto para repetir o mesmo envio.';
  return { titulo: TITULO_SEM_CONFIRMACAO, texto };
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
  /** Um envio desta página ficou sem resposta: a versão nova pode ser dele. */
  readonly podeSerDestaPagina: boolean;
}

export function avisoDaVersaoEncontrada(encontrada: VersaoEncontrada): string {
  const { numero } = encontrada.atual;
  return `${origemDaVersao(encontrada)} Seu texto continua aqui e ainda não foi enviado; se enviar, ele substitui a versão ${numero}.`;
}

function origemDaVersao({ atual, mudou, podeSerDestaPagina }: VersaoEncontrada): string {
  if (!mudou) return `A última versão enviada continua sendo a versão ${atual.numero}.`;
  return podeSerDestaPagina
    ? `A versão ${atual.numero} já está gravada: ela pode ser do seu envio anterior, que ficou sem resposta, ou de outra aba.`
    : `Outra aba enviou a versão ${atual.numero}.`;
}

/** A confirmação do envio, na tela e para o leitor de tela. */
export function textoDoEnvioRecebido({ recibo, efeito }: EnvioRecebido): string {
  const { versao, apresentadaEm } = recibo;
  if (efeito === 'semMudanca')
    return `O conteúdo enviado é igual ao da versão ${versao}, que continua valendo. Nenhuma versão nova foi criada.`;
  const feito = efeito === 'apresentado' ? 'Recurso apresentado.' : 'Alteração enviada.';
  return `${feito} Vale a versão ${versao}, recebida em ${dataDoEnvioPorExtenso(apresentadaEm)}.`;
}
