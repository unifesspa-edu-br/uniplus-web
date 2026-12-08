import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { nomeDaData, nomeDaParte } from './campos-da-retificacao';
import { dataLegivelDaRetificacao } from './data-legivel-da-retificacao';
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
  protected readonly releitura = inject(ReleituraDaRetificacao);
  protected readonly nomeDaParte = nomeDaParte;
  protected readonly nomeDaData = nomeDaData;
  protected readonly legivel = dataLegivelDaRetificacao;
}
