import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';

import { idsDeDescricao } from '@uniplus/shared-utils';

import type { CriterioDesempateConfigurado } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { paradaDaEdicaoDoPasso } from '../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { primeiroMotivoAtivo } from '../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { AreasDoDesempate } from './areas-do-desempate.service';
import { RecusaAnunciadaComponent } from '../../shared/recusas/recusa-anunciada.component';

/** Troca de posição de uma área da ordem: `delta` é -1 para subir e 1 para descer. */
export interface MovimentoDeArea {
  readonly posicao: number;
  readonly delta: number;
}

/**
 * A ordem das áreas do ENEM de um critério por área: as áreas já escolhidas, com os botões que as
 * sobem, descem e retiram, e o seletor das que ainda podem entrar. A ordem é a regra: a primeira
 * área desempata primeiro.
 *
 * Quem altera o critério é o passo: o componente só emite o que o operador pediu, e a área
 * escolhida no seletor e ainda não incluída é do passo, que a remapeia quando a lista muda.
 */
@Component({
  selector: 'sel-ordem-das-areas',
  imports: [RecusaAnunciadaComponent],
  templateUrl: './ordem-das-areas.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrdemDasAreasComponent {
  protected readonly paradaDaEdicao = paradaDaEdicaoDoPasso();
  protected readonly store = inject(ProcessoSeletivoStore);
  private readonly areas = inject(AreasDoDesempate);

  readonly indice = input.required<number>();
  readonly criterio = input.required<CriterioDesempateConfigurado>();
  /** A área escolhida no seletor e ainda não incluída. */
  readonly escolha = input('');
  /** A recusa da última gravação à ordem das áreas deste critério. */
  readonly recusa = input<string | null>(null);

  readonly escolher = output<string>();
  readonly acrescentar = output();
  readonly remover = output<number>();
  readonly mover = output<MovimentoDeArea>();

  /** O seletor só existe com o quadro lido: sem ele não há área a oferecer. */
  protected readonly lido = computed(() => this.areas.situacaoDoQuadro().tipo === 'lido');
  protected readonly areasOferecidas = this.areas.areasOferecidas;
  protected readonly dicaDaOrigem = this.areas.dicaDaOrigem;

  /** Os textos que descrevem a lista e o seletor: a recusa, quando há, e a dica da origem. */
  protected readonly descricao = computed(() => {
    return idsDeDescricao(
      this.recusa() === null ? null : `desemp-areas-erro-${this.indice()}`,
      this.dicaDaOrigem() === null ? null : `desemp-areas-dica-${this.indice()}`,
    );
  });

  protected motivoDoLimite(limite: boolean, direcao: string, posicao: number): string | null {
    return primeiroMotivoAtivo([
      { ativa: this.paradaDaEdicao.parada, valor: this.paradaDaEdicao.idDoMotivo },
      { ativa: () => limite, valor: `desemp-area-${direcao}-motivo-${this.indice()}-${posicao}` },
    ]);
  }

  protected motivoDaFaltaDeArea(): string | null {
    return primeiroMotivoAtivo([
      { ativa: this.paradaDaEdicao.parada, valor: this.paradaDaEdicao.idDoMotivo },
      {
        ativa: () => this.areasOferecidas().length === 0,
        valor: `desemp-area-sem-oferta-${this.indice()}`,
      },
    ]);
  }

  protected moverSePermitido(posicao: number, delta: number): void {
    const destino = posicao + delta;
    if (this.paradaDaEdicao.parada() || destino < 0 || destino >= this.criterio().areas.length)
      return;
    this.mover.emit({ posicao, delta });
  }

  protected removerSePermitido(posicao: number): void {
    if (!this.paradaDaEdicao.parada()) this.remover.emit(posicao);
  }

  protected acrescentarSePermitido(): void {
    if (!this.paradaDaEdicao.parada() && this.areasOferecidas().length > 0) this.acrescentar.emit();
  }

  protected rotuloDaArea(codigo: string): string {
    return this.areas.rotuloDaArea(codigo);
  }

  protected semAreaAOferecer(criterio: CriterioDesempateConfigurado): string {
    return this.areas.semAreaAOferecer(criterio);
  }
}
