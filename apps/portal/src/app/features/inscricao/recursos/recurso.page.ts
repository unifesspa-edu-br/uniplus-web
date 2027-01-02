import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  OnInit,
  viewChild,
} from '@angular/core';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  PageHeaderComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { ConfirmacaoDeSaidaComponent } from '../formulario/confirmacao-de-saida.component';
import { DecisaoDoRecursoComponent } from './decisao-do-recurso.component';
import { EnvioDoRecurso } from './envio-do-recurso';
import { FormularioDoRecursoComponent } from './formulario-do-recurso.component';
import { LeituraDoRecurso } from './leitura-do-recurso';
import { RecursoEnviadoComponent } from './recurso-enviado.component';

@Component({
  selector: 'ptl-recurso-page',
  imports: [
    AlertComponent,
    FalhaDeLeituraComponent,
    PageHeaderComponent,
    ConfirmacaoDeSaidaComponent,
    DecisaoDoRecursoComponent,
    FormularioDoRecursoComponent,
    RecursoEnviadoComponent,
  ],
  providers: [LeituraDoRecurso, EnvioDoRecurso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recurso.page.html',
})
export class RecursoPage implements OnInit {
  readonly processoId = input.required<string>();
  readonly prazoId = input.required<string>();
  protected readonly leitura = inject(LeituraDoRecurso);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly acompanhamento = acompanharLeitura({
    falha: computed(() =>
      this.leitura.falha()?.definitiva ? null : (this.leitura.falha()?.mensagem ?? null),
    ),
    recusada: computed(() => this.leitura.falha()?.definitiva ?? false),
    pendente: computed(() => this.leitura.estado() === 'carregando'),
    recarregar: () => this.leitura.tentarDeNovo(),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });
  private readonly formulario = viewChild(FormularioDoRecursoComponent);
  private readonly confirmacao = viewChild(ConfirmacaoDeSaidaComponent);
  protected readonly alterada = computed(
    () =>
      (this.formulario()?.temConteudoNaoEnviado() ?? false) ||
      (this.formulario()?.temAnexosNaoEnviados() ?? false) ||
      (this.formulario()?.anexoEmAndamento() ?? false),
  );
  protected readonly titulo = computed(
    () =>
      ({ apresentar: 'Apresentar recurso', alterar: 'Alterar recurso', soLeitura: 'Recurso' })[
        this.leitura.modo()
      ],
  );

  ngOnInit(): void {
    this.leitura.carregar({
      processoSeletivoId: this.processoId(),
      prazoDeRecursoId: this.prazoId(),
    });
  }

  confirmarSaida(): boolean | Promise<boolean> {
    return this.alterada() ? (this.confirmacao()?.confirmar() ?? false) : true;
  }
}
