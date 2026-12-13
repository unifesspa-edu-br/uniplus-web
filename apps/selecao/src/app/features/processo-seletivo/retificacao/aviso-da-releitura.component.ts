import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { nomeDaData, nomeDaParte } from './campos-da-retificacao';
import { dataLegivelDaRetificacao } from './data-legivel-da-retificacao';
import { RotulosDoCatalogo } from './bancas/rotulos-do-catalogo';
import type { InclusaoEmConflito } from './configuracao-preparada/conflitos-com-edicao';
import { ReleituraDaRetificacao } from './releitura-da-retificacao.service';

@Component({
  selector: 'sel-aviso-da-releitura',
  standalone: true,
  imports: [AlertComponent, FalhaDaApiComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aviso-da-releitura.component.html',
})
export class AvisoDaReleituraComponent {
  readonly enderecoDaConsulta = input.required<string[]>();
  readonly nomeDoCampo = input<(campo: string) => string>(() => 'Parte da configuração');
  readonly descartar = output<void>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly releitura = inject(ReleituraDaRetificacao);
  private readonly rotulos = inject(RotulosDoCatalogo);
  protected readonly nomeDaParte = nomeDaParte;
  protected readonly nomeDaData = nomeDaData;
  protected readonly legivel = dataLegivelDaRetificacao;
  protected readonly nomesDasPartes = {
    fase: 'Fase',
    etapa: 'Etapa',
    formulario: 'Formulário',
    exigencia: 'Exigência',
    banca: 'Banca',
    recurso: 'Recurso',
  };

  protected nomeDoConflito(conflito: InclusaoEmConflito): string {
    return (
      (conflito.tipoBancaCodigo && this.rotulos.mapa().get(conflito.tipoBancaCodigo)) ||
      conflito.nome
    );
  }

  constructor() {
    effect(() => {
      if (this.releitura.inclusoesEmConflito().length)
        queueMicrotask(() =>
          this.host.nativeElement.querySelector<HTMLElement>('#inclusoes-descartadas')?.focus(),
        );
    });
  }
}
