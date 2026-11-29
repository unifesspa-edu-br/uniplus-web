import { ProblemI18nService, type ProblemDetails } from '@uniplus/shared-core/http';

export function mensagemDaFalha(problema: ProblemDetails): { title: string } {
  return { title: new ProblemI18nService().resolve(problema).title };
}

export function tituloDaFalhaDeLeitura(problema: ProblemDetails): string {
  return mensagemDaFalha(problema).title;
}

export function textoDaFalhaDeLeitura(problema: ProblemDetails): string {
  return tituloDaFalhaDeLeitura(problema);
}
