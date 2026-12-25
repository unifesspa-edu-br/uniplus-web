import { Injectable, inject, signal, type WritableSignal } from '@angular/core';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { PedidoIncerto } from '@uniplus/shared-core/http';
import type {
  LocalDaChamada,
  LocalDaFase,
  PedidoDeIndicacao,
  ConvocacaoDaAnaliseDto,
} from '@uniplus/shared-data/selecao';

import { quantasPessoas } from '../../../lista-de-convocados/quantas-pessoas';

/** O que foi enviado, com o que a tela precisa para falar do pedido depois. */
export interface IndicacaoEnviada {
  readonly pedido: PedidoDeIndicacao;
  readonly bancaNumero: number;
  /** Na ordem do pedido: é a ela que a posição de uma recusa se refere. */
  readonly pessoas: readonly ConvocacaoDaAnaliseDto[];
}

function identificacaoDoEnvio({ pessoas, bancaNumero }: IndicacaoEnviada): string {
  return `indicação de ${quantasPessoas(pessoas.length)} para a Banca ${bancaNumero}`;
}

export interface EnvioDaAnalise {
  readonly pedido: PedidoIncerto<IndicacaoEnviada>;
  /** O último envio: é a ele que a recusa se refere, mesmo depois de trocar de chamada. */
  readonly ultimaEnviada: WritableSignal<IndicacaoEnviada | null>;
}

/**
 * O envio de cada conta, análise e chamada, guardado na página para a repetição continuar possível
 * depois de o diálogo fechar.
 */
@Injectable()
export class EnviosDaIndicacao {
  private readonly usuario = inject(UserContextService);
  private readonly envios = new Map<string, EnvioDaAnalise>();
  private readonly chamadasEnviadas = signal<readonly LocalDaChamada[]>([]);

  /** O que separa uma lista da outra: a conta, o processo, a fase e a análise. */
  escopo({ processoId, faseId }: LocalDaFase, analiseId: string): string {
    const conta = this.usuario.user()?.id ?? '';
    return [conta, processoId, faseId, analiseId].join('|');
  }

  de(local: LocalDaChamada, analiseId: string): EnvioDaAnalise {
    const chave = `${this.escopo(local, analiseId)}|${local.chamadaId}`;
    const envio = this.envios.get(chave) ?? {
      pedido: new PedidoIncerto(identificacaoDoEnvio),
      ultimaEnviada: signal<IndicacaoEnviada | null>(null),
    };
    this.envios.set(chave, envio);
    return envio;
  }

  /** Guarda a chamada para a qual se enviou, para achar depois o envio sem resposta. */
  registrar(local: LocalDaChamada): void {
    this.chamadasEnviadas.update((locais) => [...locais, local]);
  }

  /** A chamada com envio sem confirmação nesta análise, se houver. */
  chamadaSemConfirmacao({ processoId, faseId }: LocalDaFase, analiseId: string): string | null {
    const daFase = this.chamadasEnviadas().filter(
      (local) => local.processoId === processoId && local.faseId === faseId,
    );
    const pendente = daFase.find((local) => this.de(local, analiseId).pedido.pendente() !== null);
    return pendente?.chamadaId ?? null;
  }
}
