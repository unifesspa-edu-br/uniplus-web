import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { ParecerRegistradoComponent } from '../parecer/parecer-registrado.component';
import { LeituraDaVotacao } from './leitura-da-votacao';
import {
  PreenchimentoDoParecerFinal,
  parecerDoRegistro,
  podeRegistrarAgora,
} from './preenchimento-do-parecer-final';

/** O parecer final registrado, para quem lê o cadastro. */
@Component({
  selector: 'sel-parecer-da-votacao',
  standalone: true,
  imports: [ParecerRegistradoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cadastro.cadastro(); as emTela) {
      @if (emTela.parecerVigente; as parecer) {
        <sel-parecer-registrado
          [parecer]="parecer"
          [motivos]="emTela.motivosDeDecisao"
          [soResumo]="soResumo()"
        />
      }
    }
  `,
})
export class ParecerDaVotacaoComponent {
  protected readonly cadastro = inject(LeituraDoCadastro);
  private readonly leitura = inject(LeituraDaVotacao);
  private readonly preenchimento = inject(PreenchimentoDoParecerFinal);
  /** Com o formulário aberto os textos já estão nele, salvo se o registrado for outro. */
  protected readonly soResumo = computed(() => {
    const registrado = parecerDoRegistro(this.cadastro.cadastro()?.parecerVigente);
    return (
      podeRegistrarAgora(this.leitura.votacao()) && !this.preenchimento.registradoMudou(registrado)
    );
  });
}
