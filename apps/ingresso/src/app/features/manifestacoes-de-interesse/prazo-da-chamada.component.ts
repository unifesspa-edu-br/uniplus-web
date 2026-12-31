import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import type { LocalDaManifestacao } from '@uniplus/shared-data/selecao';
import { DadoDirective, ListaDeDadosComponent } from '@uniplus/shared-ui/components';
import { instanteLegivel, instanteLegivelComSegundos } from '@uniplus/shared-utils';
import { EstadoDaLeituraComponent } from '@uniplus/shared-ui/components';
import { FormularioDoPrazoComponent } from './formulario-do-prazo.component';
import { lerPrazo } from './leitura-do-prazo';

/** O prazo atual da chamada e o registro dele. */
@Component({
  selector: 'ing-prazo-da-chamada',
  standalone: true,
  imports: [
    DadoDirective,
    EstadoDaLeituraComponent,
    FormularioDoPrazoComponent,
    ListaDeDadosComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="grid gap-3" aria-labelledby="ing-prazo-titulo">
      <h2 id="ing-prazo-titulo" tabindex="-1">Prazo da {{ local().numeroDaChamada }}ª chamada</h2>
      <div aria-live="polite">
        @if (leitura.situacao() === 'sem-prazo') {
          <p>Esta chamada ainda não tem prazo registrado.</p>
        } @else if (prazoAtual(); as atual) {
          <ui-lista-de-dados [colunas]="2">
            <ng-template uiDado rotulo="Início (horário de Belém)" [valor]="atual.inicio" />
            <ng-template uiDado rotulo="Fim (horário de Belém)" [valor]="atual.fim" />
          </ui-lista-de-dados>
        }
      </div>
      @if (mostraOEstadoDaLeitura()) {
        <ui-estado-da-leitura
          [leitura]="leitura.tela"
          naoEncontrada="Não encontramos o prazo desta chamada"
          [detalheNaoEncontrada]="leitura.tela.motivo()"
        />
      }
      @if (
        podeDefinir() &&
        aberto() &&
        (leitura.situacao() === 'sem-prazo' ||
          leitura.situacao() === 'lendo' ||
          (leitura.tela.situacao() !== 'nao-encontrada' &&
            leitura.tela.situacao() !== 'acesso-negado'))
      ) {
        <ing-formulario-do-prazo
          [local]="local()"
          [prazo]="leitura.prazo()"
          [situacao]="leitura.situacao()"
          [temPrazo]="leitura.situacao() !== 'sem-prazo'"
          [temCampoDoNumero]="temCampoDoNumero()"
          [idDoCorpo]="idDoCorpo()"
          idDoTitulo="ing-prazo-titulo"
          (enviado)="leitura.reler()"
          (conferirDeNovo)="leitura.reler()"
          (recusaDoNumero)="recusaDoNumero.emit($event)"
          (emEspera)="emEspera.emit($event)"
        />
      }
    </section>
  `,
})
export class PrazoDaChamadaComponent {
  readonly local = input.required<LocalDaManifestacao>();
  readonly podeDefinir = input.required<boolean>();
  readonly temCampoDoNumero = input.required<boolean>();
  readonly idDoCorpo = input.required<string>();
  readonly recusaDoNumero = output<string>();
  readonly emEspera = output<string | null>();

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly leitura = lerPrazo(this.local, () =>
    this.elemento.nativeElement.querySelector('h2'),
  );
  protected readonly prazoAtual = computed(() => {
    const prazo = this.leitura.prazo();
    return prazo
      ? { inicio: instanteLegivel(prazo.inicio), fim: instanteLegivelComSegundos(prazo.fim) }
      : null;
  });
  /** Enquanto relê, a ausência que o recurso guarda é a de antes do registro e não vale mais. */
  protected readonly mostraOEstadoDaLeitura = computed(() => {
    const situacao = this.leitura.situacao();
    if (situacao === 'lendo') return this.leitura.tela.situacao() !== 'nao-encontrada';
    return situacao !== 'sem-prazo';
  });
  /** O formulário aparece com a primeira resposta e fica, ainda que uma releitura falhe. */
  protected readonly aberto = linkedSignal<boolean, boolean>({
    source: () => this.leitura.prazo() !== undefined,
    computation: (respondida, anterior) => respondida || anterior?.value === true,
  });
}
