import type { Page, Route } from '@playwright/test';
import type { MinhaInscricaoDto, SessaoDaInscricaoDto } from '@uniplus/shared-data/selecao';

import { cabecalhosDeCors, inscricaoSimulada } from './minhas-inscricoes-simuladas';

export interface ProcessoSimulado {
  readonly id: string;
  readonly nome: string;
}

/** As sessões do processo, ou a API sem conseguir respondê-las. */
export type RespostaDasSessoes = readonly SessaoDaInscricaoDto[] | 'indisponivel';

const INDISPONIVEL = {
  type: 'about:blank',
  title: 'Erro interno',
  status: 500,
  code: 'uniplus.erro_interno',
  traceId: 'rastro-ficticio',
};

export function inscricaoEnviadaEm({ id, nome }: ProcessoSimulado): MinhaInscricaoDto {
  return {
    ...inscricaoSimulada(true),
    inscricaoId: `inscricao-${id}`,
    processoSeletivoId: id,
    nomeDoProcesso: nome,
  };
}

function responderSessoes(rota: Route, resposta: RespostaDasSessoes): Promise<void> {
  const headers = cabecalhosDeCors(rota.request());
  if (rota.request().method() === 'OPTIONS') return rota.fulfill({ status: 204, headers });
  const falhou = resposta === 'indisponivel';
  return rota.fulfill({
    status: falhou ? INDISPONIVEL.status : 200,
    contentType: falhou
      ? 'application/problem+json'
      : 'application/vnd.uniplus.sessao-da-inscricao.v1+json',
    headers,
    body: JSON.stringify(falhou ? INDISPONIVEL : resposta),
  });
}

/** `resposta` é lida a cada pedido, para o teste mudar o que a API responde. */
export async function simularSessoesDaBanca(
  page: Page,
  processoId: string,
  resposta: () => RespostaDasSessoes,
): Promise<void> {
  const caminho = new RegExp(
    `/processos-seletivos/${processoId}/inscricao/sessoes-da-banca(\\?.*)?$`,
  );
  await page.route(caminho, (rota) => responderSessoes(rota, resposta()));
}
