import { ProblemI18nService } from '@uniplus/shared-core/http';

export function textoDaRecusa(mensagem: { title: string }): string {
  return mensagem.title;
}

export const FALHA_INESPERADA = new ProblemI18nService().semResposta().title;
export const FALHA_INESPERADA_DE_LEITURA = new ProblemI18nService().semResposta().title;
