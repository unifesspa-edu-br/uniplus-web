import type { ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';

export function textoDaRecusa(problem: ProblemDetails, i18n: ProblemI18nService): string {
  const mensagens = [...new Set((problem.errors ?? []).map(textoDaCausa).filter(Boolean))];
  if (mensagens.length > 0) return mensagens.join(' ');
  const { title } = i18n.resolve(problem);
  const { detail } = problem;
  return detail && detail !== title ? `${title} ${detail}` : title;
}

function textoDaCausa(erro: { field?: string | null; message?: string | null }): string {
  if (!erro.message) return '';
  const posicao = posicaoDoDocumento(erro.field ?? '');
  if (!posicao) return erro.message;
  return `${posicao}: ${erro.message} Revise o documento no modelo de formulário.`;
}

function posicaoDoDocumento(campo: string): string | null {
  const grupo = campo.match(/gruposDeDocumentos\[(\d+)\]\.documentos\[(\d+)\]/i);
  if (grupo) return `Grupo ${Number(grupo[1]) + 1}, documento ${Number(grupo[2]) + 1}`;
  const documento = campo.match(/documentosExigidos\[(\d+)\]/i);
  return documento ? `Documento ${Number(documento[1]) + 1}` : null;
}
