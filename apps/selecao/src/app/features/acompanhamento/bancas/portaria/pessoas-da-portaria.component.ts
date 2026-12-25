import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  portariaRequest,
  type DetalheDaPortariaDto,
  type LocalDaPortaria,
  type PortariaDto,
} from '@uniplus/shared-data/selecao';
import {
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { ContatoDaPessoaDialogComponent } from './contato-da-pessoa-dialog.component';
import { IncluirPessoaDialogComponent } from './incluir-pessoa-dialog.component';
import { TabelaDePessoasComponent, type AcaoNaPessoa } from './tabela-de-pessoas.component';

/** As pessoas de uma portaria, lidas quando ela é aberta, e a inclusão de outras. */
@Component({
  selector: 'sel-pessoas-da-portaria',
  imports: [
    ContatoDaPessoaDialogComponent,
    FalhaDeLeituraComponent,
    IncluirPessoaDialogComponent,
    SpinnerComponent,
    TabelaDePessoasComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pessoas-da-portaria.component.html',
  styleUrl: './portarias.css',
})
export class PessoasDaPortariaComponent {
  readonly processoId = input.required<string>();
  readonly portaria = input.required<PortariaDto>();
  /** A quantidade de pessoas pode ter mudado: a lista de portarias deve ser lida de novo. */
  readonly atualizar = output<void>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly local = computed<LocalDaPortaria>(() => ({
    processoId: this.processoId(),
    portariaId: this.portaria().id,
  }));
  private readonly idDaPortaria = computed(() => this.portaria().id);
  private readonly recurso = useApiResource<DetalheDaPortariaDto>(() =>
    portariaRequest(this.basePath, {
      processoId: this.processoId(),
      portariaId: this.idDaPortaria(),
    }),
  );
  protected readonly leitura = acompanharLeituraDaTela(this.recurso, () =>
    this.host.nativeElement.querySelector('button'),
  );
  protected readonly pessoas = computed(() => this.recurso.data()?.pessoas ?? null);
  protected readonly inclusaoAberta = signal(false);
  /** A ação sobre uma pessoa, enquanto a janela dela está aberta. */
  protected readonly acao = signal<AcaoNaPessoa | null>(null);
  private mudou = false;

  protected registrarMudanca(): void {
    this.mudou = true;
    if (!this.inclusaoAberta()) this.reler();
  }

  /** Relê uma vez ao fechar, não a cada pessoa incluída: cada leitura registra acesso. */
  protected aoFechar(aberto: boolean): void {
    this.inclusaoAberta.set(aberto);
    if (!aberto && this.mudou) this.reler();
  }

  protected reler(): void {
    this.recurso.reler();
    if (this.mudou) this.atualizar.emit();
    this.mudou = false;
  }
}
