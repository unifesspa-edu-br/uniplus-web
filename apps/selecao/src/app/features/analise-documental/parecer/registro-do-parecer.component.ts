import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AlertComponent } from '@uniplus/shared-ui/components';

import { documentosDoCadastro } from '../cadastro/documento-do-cadastro';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { EstadoDoParecer } from './estado-do-parecer';
import { ParecerRegistradoComponent } from './parecer-registrado.component';
import { preencheOParecer } from './preenche-o-parecer';

/** O que já foi feito com o cadastro: o parecer registrado e o que mudou. */
@Component({
  selector: 'sel-registro-do-parecer',
  standalone: true,
  imports: [AlertComponent, ParecerRegistradoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'form-grid form-grid--1col' },
  templateUrl: './registro-do-parecer.component.html',
})
export class RegistroDoParecerComponent {
  protected readonly estado = inject(EstadoDoParecer);
  protected readonly leitura = inject(LeituraDoCadastro);

  protected readonly preenche = computed(() => preencheOParecer(this.leitura.cadastro()));
  protected readonly documentos = computed(() => {
    const cadastro = this.leitura.cadastro();
    return cadastro ? documentosDoCadastro(cadastro) : [];
  });
}
