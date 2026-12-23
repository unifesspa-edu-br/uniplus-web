import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { AlertComponent, IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { documentosDoCadastro } from '../cadastro/documento-do-cadastro';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { DevolucaoDoCadastro } from './devolucao-do-cadastro';
import { DevolverCadastroDialogComponent } from './devolver-cadastro-dialog.component';
import { EstadoDoParecer } from './estado-do-parecer';
import { ParecerRegistradoComponent } from './parecer-registrado.component';
import { preencheOParecer } from './preenche-o-parecer';

/** O que já foi feito com o cadastro: o parecer registrado, a devolução e o que mudou. */
@Component({
  selector: 'sel-registro-do-parecer',
  standalone: true,
  imports: [
    AlertComponent,
    IndisponivelPeloMotivoDirective,
    DevolverCadastroDialogComponent,
    ParecerRegistradoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'form-grid form-grid--1col' },
  templateUrl: './registro-do-parecer.component.html',
})
export class RegistroDoParecerComponent {
  private readonly devolucao = inject(DevolucaoDoCadastro);
  protected readonly estado = inject(EstadoDoParecer);
  protected readonly leitura = inject(LeituraDoCadastro);

  protected readonly devolvendo = signal(false);
  protected readonly preenche = computed(() => preencheOParecer(this.leitura.cadastro()));
  protected readonly documentos = computed(() => {
    const cadastro = this.leitura.cadastro();
    return cadastro ? documentosDoCadastro(cadastro) : [];
  });

  constructor() {
    effect(() => {
      this.leitura.emTela();
      untracked(() => this.recomecar());
    });
  }

  protected data(instante: string): string {
    return formatarDataBr(instante, 'datetime');
  }

  protected devolver(): void {
    if (this.leitura.cadastro()?.podeDevolver) this.devolvendo.set(true);
  }

  private recomecar(): void {
    this.devolucao.descartar();
    this.devolvendo.set(false);
  }
}
