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
