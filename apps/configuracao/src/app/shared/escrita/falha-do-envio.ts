import {
  textoDaRecusaOuTitulo,
  tituloDaFalha,
  type ProblemDetails,
  type ProblemI18nService,
} from '@uniplus/shared-core/http';
import type { NotificationService } from '@uniplus/shared-core/notifications';

/** A recusa da API ou a falha local de um envio, ainda sem tradução nem aviso. */
export type FalhaDoEnvio = { readonly problema: ProblemDetails } | { readonly mensagem: string };

/**
 * Traduz a falha do envio e, na falha do servidor, dispara o aviso. Quem chama só depois de
 * conferir que o envio ainda vale para a tela; `causas` mostra as causas de uma recusa 4xx.
 */
export function textoDaFalha(
  falha: FalhaDoEnvio,
  problemas: ProblemI18nService,
  notificacoes: NotificationService,
  opcoes: { readonly causas?: boolean } = {},
): string {
  if ('mensagem' in falha) return falha.mensagem;
  const titulo = tituloDaFalha(falha.problema, problemas, notificacoes);
  return opcoes.causas ? textoDaRecusaOuTitulo(falha.problema, titulo) : titulo;
}
