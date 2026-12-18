import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  Injector,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  acompanharLeitura,
  AlertComponent,
  BUSCA_DE_MUNICIPIOS,
  FalhaDeLeituraComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { buscaDeMunicipiosNoGeo } from '@uniplus/shared-data/geo';
import { CalendarioDiasUteisDto } from '@uniplus/shared-data/configuracao';
import { CalendarioFormularioComponent } from './calendario-formulario.component';
import { EdicaoDoCalendario } from './edicao-do-calendario';
import { ModeloDoNovoCalendario } from './modelo-do-novo-calendario';

@Component({
  selector: 'cfg-calendario-dias-uteis-novo',
  standalone: true,
  imports: [
    RouterLink,
    CalendarioFormularioComponent,
    AlertComponent,
    FalhaDeLeituraComponent,
    SpinnerComponent,
  ],
  providers: [
    { provide: BUSCA_DE_MUNICIPIOS, useFactory: buscaDeMunicipiosNoGeo },
    EdicaoDoCalendario,
    ModeloDoNovoCalendario,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendario-dias-uteis-novo.page.html',
  host: { class: 'cfg-page' },
})
export class CalendarioDiasUteisNovoPage {
  protected readonly edicao = inject(EdicaoDoCalendario);
  protected readonly modelo = inject(ModeloDoNovoCalendario);
  private readonly injector = inject(Injector);
  protected readonly anuncioDaCopia = signal('');
  protected readonly leitura = acompanharLeitura({
    falha: this.modelo.mensagemDeErro,
    pendente: this.modelo.carregando,
    recarregar: () => this.modelo.tentarNovamente(),
    destino: () => document.querySelector('h1'),
    recusada: this.modelo.naoEncontrado,
  });

  constructor() {
    effect(() => {
      const calendario = this.modelo.calendario();
      if (!calendario) return;
      untracked(() => this.copiar(calendario));
    });
  }

  private copiar(calendario: CalendarioDiasUteisDto): void {
    this.edicao.copiarDe(calendario);
    const total = calendario.diasNaoUteis.length;
    const dias = total === 1 ? 'dia não útil' : 'dias não úteis';
    this.anuncioDaCopia.set(
      `Calendário ${calendario.versaoDoCalendario} copiado: ${total} ${dias}. Informe a nova versão e ajuste o período.`,
    );
    afterNextRender(() => document.getElementById('cfg-calendario-versao')?.focus(), {
      injector: this.injector,
    });
  }
}
