import { computed, inject, type Signal } from '@angular/core';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import type { UseApiResourceRef } from '@uniplus/shared-core/http';

import { ehRecusaDeAcesso } from '../../../acesso/recusa-de-acesso';
import { leituraDasChamadas } from '../../convocados-da-avaliacao-biopsicossocial/leitura-das-chamadas';
import { temPublicacoes } from './atalhos-do-acompanhamento';
import type { SituacaoDoAcompanhamento } from './consulta-do-acompanhamento';

export interface ConvocadosDoAcompanhamento {
  /** A API devolveu as chamadas, ainda que nenhuma: o atalho se oferece. */
  readonly disponivel: Signal<boolean>;
  /** A leitura falhou; a recusa (403 ou 404) não é falha, só não oferece o atalho. */
  readonly falhou: Signal<boolean>;
  reler(): void;
}

function falhaDaLeitura<T>(recurso: UseApiResourceRef<T>): boolean {
  const problema = recurso.problem();
  if (!problema) return recurso.error() !== undefined;
  return !ehRecusaDeAcesso(problema);
}

/** O processo cujas chamadas se pedem: com a permissão carregada e o processo publicado. */
function processoConsultavel(situacao: Signal<SituacaoDoAcompanhamento>): Signal<string | null> {
  const permissoes = inject(PermissoesService);
  return computed(() => {
    const lida = situacao();
    const permitido =
      permissoes.estado() === 'carregada' &&
      permissoes.tem(PERMISSAO.selecao.convocadosDaAvaliacaoBiopsicossocialConsultar);
    if (!permitido || lida.estado !== 'lido') return null;
    return temPublicacoes(lida.processo.situacao.codigo) ? lida.processo.id : null;
  });
}

/**
 * Se o processo tem, para a pessoa, a lista dos convocados para a avaliação biopsicossocial. Quem
 * decide pela designação é a API. Chamar em contexto de injeção.
 */
export function convocadosDoAcompanhamento(
  situacao: Signal<SituacaoDoAcompanhamento>,
): ConvocadosDoAcompanhamento {
  const leitura = leituraDasChamadas(processoConsultavel(situacao));
  return {
    disponivel: computed(() => leitura.data() !== null),
    falhou: computed(() => falhaDaLeitura(leitura)),
    reler: () => leitura.reload(),
  };
}
