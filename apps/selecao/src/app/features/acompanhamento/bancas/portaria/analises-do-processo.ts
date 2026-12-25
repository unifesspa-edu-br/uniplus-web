import type { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { isApiOk, type ApiResult } from '@uniplus/shared-core/http';
import { analisesComBancasRequest, type AnalisesComBancasDto } from '@uniplus/shared-data/selecao';

import { analisesNaTela } from '../cadastro/analises-na-tela';

const SEM_PERMISSAO = 403;

export interface AnaliseParaPortaria {
  readonly analiseId: string;
  readonly titulo: string;
}

export interface ConsultaDasAnalises {
  readonly http: HttpClient;
  readonly basePath: string;
  readonly processoId: string;
  /** As fases em que a unidade de quem consulta cuida de alguma análise. */
  readonly faseIds: readonly string[];
}

async function daFase(
  { http, basePath, processoId }: ConsultaDasAnalises,
  faseId: string,
): Promise<readonly AnaliseParaPortaria[] | null> {
  const pedido = analisesComBancasRequest(basePath, { processoId, faseId });
  const resposta = await firstValueFrom(
    http.get<ApiResult<AnalisesComBancasDto>>(pedido.url, { context: pedido.context }),
  );
  if (!isApiOk(resposta)) return resposta.status === SEM_PERMISSAO ? [] : null;
  // Os nomes dos atos só entram nas regras do edital, que esta lista não mostra.
  return analisesNaTela(resposta.data.analises, { processoId, faseId }, new Map())
    .filter((analise) => analise.podeAlterar)
    .map((analise) => ({ analiseId: analise.bancaDeclaradaId, titulo: analise.titulo }));
}

/**
 * As análises em que a unidade de quem consulta pode cadastrar portaria. A portaria é do processo e
 * a consulta é por fase. `null` quando alguma fase não pôde ser lida: a lista não sai incompleta.
 */
export async function lerAnalisesDoProcesso(
  consulta: ConsultaDasAnalises,
): Promise<readonly AnaliseParaPortaria[] | null> {
  const lidas = await Promise.all(consulta.faseIds.map((faseId) => daFase(consulta, faseId)));
  return lidas.some((analises) => analises === null)
    ? null
    : lidas.flatMap((analises) => analises ?? []);
}
