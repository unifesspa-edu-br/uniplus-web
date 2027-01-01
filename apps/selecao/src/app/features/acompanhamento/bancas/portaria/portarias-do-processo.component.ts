import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  portariasRequest,
  type AnaliseComBancasDoProcessoDto,
  type PortariaDto,
} from '@uniplus/shared-data/selecao';
import {
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { PessoasDaPortariaComponent } from './pessoas-da-portaria.component';
import { PortariaDialogComponent } from './portaria-dialog.component';

/** As portarias do processo, com as pessoas de cada uma para quem designa as bancas. */
@Component({
  selector: 'sel-portarias-do-processo',
  imports: [
    FalhaDeLeituraComponent,
    PessoasDaPortariaComponent,
    PortariaDialogComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portarias-do-processo.component.html',
  styleUrl: './portarias.css',
})
export class PortariasDoProcessoComponent {
  readonly processoId = input.required<string>();
  readonly analises = input.required<readonly AnaliseComBancasDoProcessoDto[]>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly permissoes = inject(PermissoesService);

  protected readonly faseIds = computed(() => [
    ...new Set(this.analises().map(({ fase }) => fase.id)),
  ]);
  private readonly recurso = useApiResource<readonly PortariaDto[]>(() =>
    portariasRequest(this.basePath, this.processoId()),
  );
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.host.nativeElement.querySelector('h3'),
    { registro: this.processoId },
  );
  protected readonly portarias = computed(() => this.recurso.data() ?? null);
  protected readonly podeDesignar = computed(() =>
    this.permissoes.temAlguma(PERMISSAO.selecao.bancasDesignar),
  );
  /** As portarias com as pessoas à mostra: cada leitura delas registra quem leu. */
  protected readonly abertas = signal<ReadonlySet<string>>(new Set());
  protected readonly janelaAberta = signal(false);
  /** A janela só é criada quando alguém a pede: fechada, os campos dela não ficam na página. */
  protected readonly janelaPedida = signal(false);
  /** A portaria que a janela corrige; `null` cadastra outra. */
  protected readonly aCorrigir = signal<PortariaDto | null>(null);

  protected data({ data }: PortariaDto): string {
    return data === null ? 'sem data registrada' : `de ${formatarDataBr(data)}`;
  }

  protected nomesDasAnalises({ analises }: PortariaDto): string {
    return analises.map(({ nome }) => nome).join('; ');
  }

  protected alternar(id: string): void {
    this.abertas.update((abertas) => {
      const depois = new Set(abertas);
      if (!depois.delete(id)) depois.add(id);
      return depois;
    });
  }

  protected abrirAJanela(portaria: PortariaDto | null): void {
    this.aCorrigir.set(portaria);
    this.janelaPedida.set(true);
    this.janelaAberta.set(true);
  }

  protected reler(): void {
    this.recurso.reler();
  }
}
