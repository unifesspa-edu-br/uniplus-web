import { Injectable, computed, inject, signal } from '@angular/core';
import { Subject, firstValueFrom, takeUntil } from 'rxjs';
import { ProblemI18nService, isApiOk, type ApiResult } from '@uniplus/shared-core/http';
import {
  MotivosDoProcessoApi,
  type MotivoDeDecisaoDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { acompanharLeitura } from '@uniplus/shared-ui/components';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import type { SituacaoDaLeituraDosMotivos } from '../../../shared/motivos/situacao-da-leitura-dos-motivos';

/**
 * Os motivos de decisão que o processo escolheu, em todas as fases e etapas, como o servidor os
 * tem. Há uma instância para o Cronograma inteiro: cada fase e cada etapa filtra a parte que é sua.
 */
@Injectable()
export class MotivosEscolhidosPeloProcesso {
  private readonly processo = inject(ProcessoSeletivoStore);
  private readonly api = inject(MotivosDoProcessoApi);
  private readonly textos = inject(ProblemI18nService);
  private readonly lista = signal<readonly MotivoDeDecisaoDoProcessoDto[]>([]);
  private readonly mensagemDaFalha = signal<string | null>(null);
  private readonly jaLida = signal(false);
  private readonly emAndamento = signal(false);
  private readonly leituraMaisNova = new Subject<void>();
  private leituraMaisRecente = Promise.resolve();
  private processoPedido: string | null = null;

  readonly escolha = this.lista.asReadonly();
  readonly falha = this.mensagemDaFalha.asReadonly();

  /** Sem lista lida e sem falha, a tela não afirma que um motivo falta. */
  readonly situacao = computed<SituacaoDaLeituraDosMotivos>(() => {
    if (this.mensagemDaFalha() !== null) return 'falhou';
    return this.jaLida() ? 'lida' : 'lendo';
  });

  readonly leitura = acompanharLeitura({
    falha: this.falha,
    pendente: this.emAndamento,
    recarregar: () => void this.reler(),
    destino: () => document.getElementById('sel-cronograma-subtitulo'),
  });

  /** Lê uma vez por processo carregado; quando ele muda, descarta a lista e lê de novo. */
  carregar(): void {
    const processoId = this.processo.processoSeletivoId();
    const pedido = `${processoId} ${this.processo.geracao()}`;
    if (processoId === null || pedido === this.processoPedido) return;
    this.processoPedido = pedido;
    this.lista.set([]);
    this.jaLida.set(false);
    this.mensagemDaFalha.set(null);
    void this.reler();
  }

  /**
   * Só a leitura mais recente vale: ela cancela a anterior, e quem pediu a cancelada espera por
   * ela. Ao terminar a espera, a lista é a que o servidor tem agora. A que falha mantém a lista
   * anterior.
   */
  reler(): Promise<void> {
    this.leituraMaisRecente = this.lerDoServidor();
    return this.leituraMaisRecente;
  }

  private async lerDoServidor(): Promise<void> {
    const processoId = this.processo.processoSeletivoId();
    if (processoId === null) return;
    this.leituraMaisNova.next();
    const geracao = this.processo.geracao();
    this.emAndamento.set(true);
    const resultado = await firstValueFrom(
      this.api.listar(processoId).pipe(takeUntil(this.leituraMaisNova)),
      { defaultValue: null },
    );
    if (resultado === null) return this.leituraMaisRecente;
    this.emAndamento.set(false);
    if (geracao === this.processo.geracao()) this.registrar(resultado);
  }

  private registrar(resultado: ApiResult<readonly MotivoDeDecisaoDoProcessoDto[]>): void {
    if (!isApiOk(resultado)) {
      this.mensagemDaFalha.set(this.textos.resolve(resultado.problem).title);
      return;
    }
    this.lista.set(resultado.data);
    this.jaLida.set(true);
    this.mensagemDaFalha.set(null);
  }
}
