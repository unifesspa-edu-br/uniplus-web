import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';
import { ComandosDaAgenda } from './comandos-da-agenda';
import { EnviosDaAgenda } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { motivosParaRegistrarFaltas } from './faltas-das-marcadas';
import { MarcacaoDePessoas } from './marcacao-de-pessoas';

@Component({
  selector: 'sel-botao-de-faltas',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visivel()) {
      <button
        type="button"
        class="btn btn--secondary"
        [uiIndisponivelPeloMotivo]="motivos().length ? 'motivos-das-faltas' : null"
        (click)="abrir()"
      >
        Registrar falta das pessoas marcadas
      </button>
      @if (motivos().length) {
        <div id="motivos-das-faltas">
          @for (motivo of motivos(); track motivo) {
            <p>{{ motivo }}</p>
          }
        </div>
      }
    }
  `,
})
export class BotaoDeFaltasComponent {
  readonly haMarcacaoPorFalta = input(false);
  private readonly estado = inject(EstadoDaAgenda);
  private readonly marcacao = inject(MarcacaoDePessoas);
  private readonly comandos = inject(ComandosDaAgenda);
  private readonly pedidoIncerto = inject(EnviosDaAgenda).faltas;
  protected readonly visivel = computed(
    () =>
      !!this.pedidoIncerto.retido() ||
      this.haMarcacaoPorFalta() ||
      this.marcacao.pessoas().some((pessoa) => pessoa.sessaoDeOrigem?.registrarFalta?.permitida),
  );
  protected readonly motivos = computed(() =>
    this.pedidoIncerto.retido()
      ? []
      : motivosParaRegistrarFaltas(this.marcacao.pessoas(), this.estado.resumo()?.chamadas),
  );

  protected abrir(): void {
    if (!this.motivos().length) this.comandos.abrir({ tipo: 'registrar-faltas' });
  }
}
