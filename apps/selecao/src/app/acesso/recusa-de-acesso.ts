import { STATUS_HTTP, type ProblemDetails } from '@uniplus/shared-core/http';

const CODIGO_DE_INSCRITO = 'uniplus.auth.impedido_por_inscricao_no_processo';

/** A API recusou a leitura a quem não tem acesso; o 404 não diz se o recurso existe. */
export function ehRecusaDeAcesso(problema: ProblemDetails | null): problema is ProblemDetails {
  return (
    problema?.status === STATUS_HTTP.SEM_PERMISSAO ||
    problema?.status === STATUS_HTTP.NAO_ENCONTRADO
  );
}

/** Quem tem inscrição no processo seletivo não atua nas bancas dele. */
export function ehImpedimentoPorInscricao(problema: ProblemDetails): boolean {
  return problema.code === CODIGO_DE_INSCRITO;
}

/** O 403 que não é o da inscrição, numa ação, não diz se a pessoa deixou de ler o recurso. */
export function ehRecusaSoDaAcao(problema: ProblemDetails): boolean {
  return problema.status === STATUS_HTTP.SEM_PERMISSAO && !ehImpedimentoPorInscricao(problema);
}
