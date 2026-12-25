import type { Page } from '@playwright/test';
import type { AnaliseComBancasDoProcessoDto } from '@uniplus/shared-data/selecao';
import {
  ID_DO_PROCESSO_COMPLETO,
  PROCESSO_PUBLICADO_COMPLETO,
} from '../fixtures/processo-publicado-completo';
import { responder } from './responder';

/** O que cada cenário diz da análise; o resto é o do processo publicado completo. */
export type AnaliseSimulada = Pick<
  AnaliseComBancasDoProcessoDto,
  'bancaDeclaradaId' | 'rotulo' | 'modalidades' | 'bancas'
> & { readonly organizadaEmChamadas: boolean };

function analiseDaFase(analise: AnaliseSimulada): AnaliseComBancasDoProcessoDto {
  const [fase] = PROCESSO_PUBLICADO_COMPLETO.cronogramaFases;
  const { organizadaEmChamadas, ...campos } = analise;
  return {
    ...campos,
    fase: { id: fase.id, codigo: fase.codigo, nome: 'Homologação', organizadaEmChamadas },
    etapa: null,
    unidade: { sigla: 'CEPS', nome: 'Centro de Processos Seletivos' },
    categorias: [],
  };
}

/** A leitura com que a aba Bancas começa: as análises com bancas do processo inteiro. */
export async function simularAnalisesDoProcesso(
  page: Page,
  analise: () => AnaliseSimulada,
  cabecalhos: Record<string, string>,
): Promise<void> {
  const rota = `/api/selecao/processos-seletivos/${ID_DO_PROCESSO_COMPLETO}/analises-com-bancas`;
  const corpo = () => ({ analises: [analiseDaFase(analise())] });
  await responder(page, new RegExp(`${rota}$`), corpo, cabecalhos);
}
