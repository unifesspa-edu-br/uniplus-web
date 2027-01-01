import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import type {
  ParticipanteDoPedidoDto,
  SessaoAgendadaDto,
  ParticipanteDaSessaoDto,
} from '@uniplus/shared-data/selecao';

import { EstadoDaAgenda } from './estado-da-agenda';
import type { PessoaConvocada } from './identificacao-da-pessoa';

export const PARTICIPANTES_POR_PEDIDO = 100;

export interface PessoaMarcada extends PessoaConvocada {
  readonly convocacaoId: string;
  readonly chamadaId: string;
  /** De quem já está numa sessão e passa para outra: a participação e a sessão que deixa. */
  readonly participacaoAnteriorId?: string;
  readonly sessaoDeOrigemId?: string;
  readonly sessaoDeOrigem?: {
    readonly versaoDaSessao: number;
    readonly inicio: string;
    readonly termino: string;
    readonly presenca: ParticipanteDaSessaoDto['presenca'];
    readonly frequenciaDisponivel: boolean;
    readonly registrarFalta: SessaoAgendadaDto['registrarFalta'];
    readonly motivoParaPassarOuRemarcar: string | null;
  };
  readonly exigeMotivoDaRemarcacao?: boolean;
}

export function participanteDoPedido({
  convocacaoId,
  participacaoAnteriorId,
}: PessoaMarcada): ParticipanteDoPedidoDto {
  return { convocacaoId, participacaoAnteriorId: participacaoAnteriorId ?? null };
}

export function mesmasPessoas(
  anteriores: readonly PessoaMarcada[],
  atuais: readonly PessoaMarcada[],
): boolean {
  const convocacoes = new Set(anteriores.map(({ convocacaoId }) => convocacaoId));
  const atuaisIds = new Set(atuais.map(({ convocacaoId }) => convocacaoId));
  return convocacoes.size === atuaisIds.size && [...atuaisIds].every((id) => convocacoes.has(id));
}

/**
 * Quem a pessoa marcou para uma sessão, pela convocação. Vale entre as páginas das listas e acaba
 * quando a banca ou a chamada em vista muda.
 */
@Injectable()
export class MarcacaoDePessoas {
  private readonly estado = inject(EstadoDaAgenda);
  private readonly marcadas = linkedSignal<string | null, ReadonlyMap<string, PessoaMarcada>>({
    source: this.estado.escopo,
    computation: () => new Map(),
  });
  readonly pessoas = computed(() => [...this.marcadas().values()]);
  readonly cheia = computed(() => this.marcadas().size >= PARTICIPANTES_POR_PEDIDO);

  marcada(convocacaoId: string): boolean {
    return this.marcadas().has(convocacaoId);
  }

  alternar(pessoa: PessoaMarcada): void {
    const novas = new Map(this.marcadas());
    if (!novas.delete(pessoa.convocacaoId)) {
      if (this.cheia()) return;
      novas.set(pessoa.convocacaoId, pessoa);
    }
    this.marcadas.set(novas);
  }

  limpar(): void {
    this.marcadas.set(new Map());
  }

  desmarcarConvocacoes(convocacoes: readonly string[]): void {
    const restantes = new Map(this.marcadas());
    for (const convocacao of convocacoes) restantes.delete(convocacao);
    this.marcadas.set(restantes);
  }
}
