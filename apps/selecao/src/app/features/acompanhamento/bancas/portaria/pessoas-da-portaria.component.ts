import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { comRecusaDePermissaoTratadaNaChamada, useApiResource } from '@uniplus/shared-core/http';
import {
  PortariasApi,
  SELECAO_BASE_PATH,
  portariaRequest,
  type DetalheDaPortariaDto,
  type LocalDaPortaria,
  type PessoaDaPortariaDto,
  type PortariaDto,
} from '@uniplus/shared-data/selecao';
import {
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';
import { firstValueFrom } from 'rxjs';

import { AberturaDeDocumento } from '../../../processo-seletivo/wizard/shared/abertura-de-documento';

import { ContatoDaPessoaDialogComponent } from './contato-da-pessoa-dialog.component';
import { IncluirPessoaDialogComponent } from './incluir-pessoa-dialog.component';
import { RetirarPessoaDialogComponent } from './retirar-pessoa-dialog.component';
import { TabelaDePessoasComponent, type AcaoNaPessoa } from './tabela-de-pessoas.component';
import { TermoDaPessoaDialogComponent } from './termo-da-pessoa-dialog.component';

/** As pessoas de uma portaria, lidas quando ela é aberta, e a inclusão de outras. */
@Component({
  selector: 'sel-pessoas-da-portaria',
  imports: [
    ContatoDaPessoaDialogComponent,
    FalhaDeLeituraComponent,
    IncluirPessoaDialogComponent,
    RetirarPessoaDialogComponent,
    SpinnerComponent,
    TabelaDePessoasComponent,
    TermoDaPessoaDialogComponent,
  ],
  providers: [AberturaDeDocumento],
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
  private readonly api = inject(PortariasApi);
  private readonly permissoes = inject(PermissoesService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly abertura = inject(AberturaDeDocumento);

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
  protected readonly podeAbrirTermo = computed(() =>
    this.permissoes.temAlguma(PERMISSAO.selecao.documentosSensiveisConsultar),
  );
  protected readonly inclusaoAberta = signal(false);
  /** A ação sobre uma pessoa, enquanto a janela dela está aberta. */
  protected readonly acao = signal<AcaoNaPessoa | null>(null);
  private mudou = false;

  protected agir(acao: AcaoNaPessoa): void {
    if (acao.tipo === 'abrir-termo') void this.abrirTermo(acao.pessoa);
    else this.acao.set(acao);
  }

  private abrirTermo({ id }: PessoaDaPortariaDto): Promise<void> {
    const portaria = this.local();
    const pessoa = { ...portaria, pessoaId: id };
    return this.abertura.abrir(id, {
      pedirAcesso: () =>
        firstValueFrom(this.api.acessoAoTermo(pessoa, comRecusaDePermissaoTratadaNaChamada())),
      aindaVale: () => !this.destroyRef.destroyed && this.local() === portaria,
      avisoDeBloqueio:
        'O navegador bloqueou a abertura do termo. Permita pop-ups para este endereço e tente de novo.',
    });
  }

  /** Depois que a janela fecha, o foco vai para o primeiro botão: o que a abriu saiu. */
  protected devolverOFoco(): void {
    setTimeout(() => this.host.nativeElement.querySelector('button')?.focus());
  }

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
