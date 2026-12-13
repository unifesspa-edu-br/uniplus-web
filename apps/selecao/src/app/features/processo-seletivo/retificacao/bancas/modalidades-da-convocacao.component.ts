import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { coletarPaginas, isApiOk } from '@uniplus/shared-core/http';
import { ModalidadesApi, type ModalidadeDto } from '@uniplus/shared-data/configuracao';
import { acompanharLeitura, FalhaDeLeituraDoCampoComponent } from '@uniplus/shared-ui/components';
import { nomeDoCatalogo, RotulosDoCatalogo } from './rotulos-do-catalogo';
import { focarAposRenderizar } from '../../wizard/shared/foco-apos-renderizar';

@Component({
  selector: 'sel-modalidades-da-convocacao',
  imports: [FalhaDeLeituraDoCampoComponent],
  templateUrl: './modalidades-da-convocacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalidadesDaConvocacaoComponent {
  readonly idBase = input.required<string>();
  readonly valor = input<readonly string[]>([]);
  readonly desabilitada = input(false);
  readonly descricaoDasRecusas = input('');
  readonly valorChange = output<readonly string[]>();
  private readonly rotulos = inject(RotulosDoCatalogo);
  protected readonly modalidades = signal<readonly ModalidadeDto[]>([]);
  protected readonly nomes = this.rotulos.mapa;
  protected readonly nomeDoCatalogo = nomeDoCatalogo;
  private readonly falha = signal<string | null>(null);
  private readonly pendente = signal(false);
  private readonly anfitriao = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly leitura = acompanharLeitura({
    falha: this.falha,
    pendente: this.pendente,
    recarregar: () => this.carregar(),
    destino: () => this.anfitriao.nativeElement.querySelector('input'),
    assunto: 'as modalidades',
  });
  private readonly injetor = inject(Injector);
  private readonly destruicao = inject(DestroyRef);

  constructor() {
    this.carregar();
  }

  protected carregar(): void {
    this.falha.set(null);
    this.pendente.set(true);
    const api = this.obterApi();
    if (!api) {
      this.registrarFalha();
      return;
    }
    this.listar(api);
  }

  private listar(api: ModalidadesApi): void {
    coletarPaginas((cursor) => api.listar({ cursor }))
      .pipe(takeUntilDestroyed(this.destruicao))
      .subscribe({
        next: (resultado) => {
          if (isApiOk(resultado)) this.receberModalidades(resultado.data);
          else this.registrarFalha();
          this.pendente.set(false);
        },
        error: () => this.registrarFalha(),
      });
  }

  private receberModalidades(modalidades: readonly ModalidadeDto[]): void {
    this.modalidades.set(modalidades);
    this.rotulos.adicionar(
      modalidades.map((item) => ({ codigo: item.codigo, rotulo: `${item.codigo} — ${item.nome}` })),
    );
  }

  private registrarFalha(): void {
    this.falha.set('Não foi possível carregar as modalidades.');
    this.pendente.set(false);
  }

  private obterApi(): ModalidadesApi | null {
    try {
      return this.injetor.get(ModalidadesApi);
    } catch {
      return null;
    }
  }

  protected modalidade(codigo: string, marcada: boolean): void {
    if (this.desabilitada()) return;
    const novas = marcada
      ? [...this.valor(), codigo]
      : this.valor().filter((atual) => atual !== codigo);
    this.valorChange.emit(novas);
    const sufixo = marcada ? 'modalidade-escolhida' : 'modalidade';
    focarAposRenderizar(this.injetor, `${this.idBase()}-${sufixo}-${codigo}`);
  }
}
