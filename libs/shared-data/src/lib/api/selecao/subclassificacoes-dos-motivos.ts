import { InjectionToken, inject, type Provider } from '@angular/core';
import {
  criarVocabulario,
  type ItemDeVocabulario,
  type Vocabulario,
} from '@uniplus/shared-data/utils';
import { fornecerFundamentosDeIsencao, FUNDAMENTOS_DE_ISENCAO } from './fundamentos-de-isencao';
import { MotivosDeDecisaoApi } from './motivos-de-decisao.api';
import { TipoMotivoDeDecisaoCodigo } from './schema';

/** As subclassificações que cada tipo de motivo de decisão tem, com os nomes que a API publica. */
export interface SubclassificacoesDosMotivos {
  /** O vocabulário do tipo; `null` no tipo que não tem subclassificação. */
  doTipo(tipo: string): Vocabulario<ItemDeVocabulario> | null;
  /** Os vocabulários de todos os tipos, cada um com o próprio estado de leitura. */
  readonly vocabularios: readonly Vocabulario<ItemDeVocabulario>[];
  /** O nome da subclassificação no tipo; o código desconhecido volta como veio. */
  rotulo(tipo: string, codigo: string): string;
  carregar(): void;
  recarregar(): void;
}

/** Sem instância de reserva: a tela que o usa o fornece, e a leitura termina com ela. */
export const SUBCLASSIFICACOES_DOS_MOTIVOS = new InjectionToken<SubclassificacoesDosMotivos>(
  'SUBCLASSIFICACOES_DOS_MOTIVOS',
);

/**
 * Para o `providers` do componente da tela: nunca de rota, que não é destruída ao sair. Traz junto a
 * leitura dos fundamentos de isenção, que são as subclassificações da isenção da taxa.
 */
export function fornecerSubclassificacoesDosMotivos(): Provider {
  return [
    fornecerFundamentosDeIsencao(),
    { provide: SUBCLASSIFICACOES_DOS_MOTIVOS, useFactory: lerSubclassificacoes },
  ];
}

function lerSubclassificacoes(): SubclassificacoesDosMotivos {
  const porTipo = new Map<string, Vocabulario<ItemDeVocabulario>>([
    [TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA, inject(FUNDAMENTOS_DE_ISENCAO)],
    [TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL, daAnaliseDocumental()],
  ]);
  const doTipo = (tipo: string) => porTipo.get(tipo) ?? null;
  return {
    doTipo,
    vocabularios: [...porTipo.values()],
    rotulo: (tipo, codigo) => doTipo(tipo)?.rotulo()(codigo) ?? codigo,
    carregar: () => porTipo.forEach((vocabulario) => vocabulario.carregar()),
    recarregar: () => porTipo.forEach((vocabulario) => vocabulario.recarregar()),
  };
}

function daAnaliseDocumental(): Vocabulario<ItemDeVocabulario> {
  const api = inject(MotivosDeDecisaoApi);
  return criarVocabulario(
    () => api.listarSubclassificacoesDaAnaliseDocumental(),
    'Nenhuma subclassificação da análise documental disponível.',
  );
}
