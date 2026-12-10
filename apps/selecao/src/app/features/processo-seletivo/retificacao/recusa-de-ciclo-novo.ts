import type { ProblemDetails } from '@uniplus/shared-core/http';

export const CAMPO_CICLOS_NOVOS = 'ciclosNovos';

export function indiceDoCiclo(campo: string): number | null {
  const indice = /^ciclosNovos\[(\d+)\]$/.exec(campo);
  return indice ? Number(indice[1]) : null;
}

export function eCampoDeCiclo(campo: string): boolean {
  return campo === CAMPO_CICLOS_NOVOS || indiceDoCiclo(campo) !== null;
}

export const CICLO_NOVO_NAO_DECLARADO = 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado';

export function problemaComCampoDeCiclo(problema: ProblemDetails): ProblemDetails {
  const errors = (problema.errors ?? []).map((erro) =>
    temCodigoDaRecusa(erro) && !erro.field ? { ...erro, field: CAMPO_CICLOS_NOVOS } : erro,
  );
  if (temCodigoDaRecusa(problema) && !errors.some((erro) => temCodigoDaRecusa(erro)))
    errors.push(recusaSemCampo(problema));
  return { ...problema, errors };
}

export function cicloNovoNaoDeclarado(problema: ProblemDetails): boolean {
  return (
    temCodigoDaRecusa(problema) || (problema.errors ?? []).some((erro) => temCodigoDaRecusa(erro))
  );
}

export function recusaSoDaListaDeCiclosNovos(problema: ProblemDetails): boolean {
  return (
    cicloNovoNaoDeclarado(problema) &&
    (problemaComCampoDeCiclo(problema).errors ?? []).every(
      (erro) => erro.field === CAMPO_CICLOS_NOVOS,
    )
  );
}

function recusaSemCampo(problema: ProblemDetails) {
  return {
    field: CAMPO_CICLOS_NOVOS,
    code: CICLO_NOVO_NAO_DECLARADO,
    message: problema.detail ?? problema.title,
  };
}

function temCodigoDaRecusa(item: { code?: string | null }): boolean {
  return item.code === CICLO_NOVO_NAO_DECLARADO;
}
