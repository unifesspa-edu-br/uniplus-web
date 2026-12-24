import { InjectionToken, inject, type Provider } from '@angular/core';
import { map } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import { criarVocabulario, type Vocabulario } from '@uniplus/shared-data/utils';
import { ProcessosSeletivosApi } from './processos-seletivos.api';
import type { FundamentoIsencaoDto } from './processos-seletivos.contrato';

/** O fundamento de isenção como o catálogo o publica, com o nome também como rótulo. */
export type FundamentoDeIsencaoLido = FundamentoIsencaoDto & { readonly rotulo: string };

/** Uma leitura por tela: o passo da taxa e os nomes das subclassificações dos motivos a usam. */
export const FUNDAMENTOS_DE_ISENCAO = new InjectionToken<Vocabulario<FundamentoDeIsencaoLido>>(
  'FUNDAMENTOS_DE_ISENCAO',
);

/** Para o `providers` do componente da tela: nunca de rota, que não é destruída ao sair. */
export function fornecerFundamentosDeIsencao(): Provider {
  return { provide: FUNDAMENTOS_DE_ISENCAO, useFactory: lerFundamentos };
}

function lerFundamentos(): Vocabulario<FundamentoDeIsencaoLido> {
  const api = inject(ProcessosSeletivosApi);
  return criarVocabulario(
    () => api.listarFundamentosIsencao().pipe(map(comRotulo)),
    'Nenhum fundamento de isenção disponível.',
  );
}

function comRotulo(
  resultado: ApiResult<readonly FundamentoIsencaoDto[]>,
): ApiResult<readonly FundamentoDeIsencaoLido[]> {
  if (!resultado.ok) return resultado;
  const data = resultado.data.map((fundamento) => ({ ...fundamento, rotulo: fundamento.nome }));
  return { ...resultado, data };
}
