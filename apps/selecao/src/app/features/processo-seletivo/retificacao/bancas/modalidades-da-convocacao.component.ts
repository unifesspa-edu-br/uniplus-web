import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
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
import { idsDeDescricao } from '@uniplus/shared-utils';
import {
  atendimentoDasModalidades,
  type AtendimentoDasModalidades,
} from './atendimento-das-modalidades';
import { entradasInvalidasDoComponente } from '../entradas-invalidas-do-componente';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { nomeDoCatalogo, RotulosDoCatalogo } from './rotulos-do-catalogo';
import { focarAposRenderizar } from '../../wizard/shared/foco-apos-renderizar';

const OPCOES_DE_ATENDIMENTO: readonly { valor: AtendimentoDasModalidades; rotulo: string }[] = [
  { valor: 'todas', rotulo: 'Atende todas as modalidades' },
  { valor: 'algumas', rotulo: 'Atende só as modalidades marcadas' },
  { valor: 'nenhuma', rotulo: 'Não atende nenhuma modalidade' },
];

const MENSAGEM_DE_MODALIDADES =
  'Marque ao menos uma modalidade ou escolha “Atende todas as modalidades” ou “Não atende nenhuma modalidade”.';

@Component({
  selector: 'sel-modalidades-da-convocacao',
  imports: [FalhaDeLeituraDoCampoComponent],
  templateUrl: './modalidades-da-convocacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalidadesDaConvocacaoComponent {
  readonly idBase = input.required<string>();
  readonly valor = input<readonly string[] | undefined>();
  readonly desabilitada = input(false);
  readonly descricaoDasRecusas = input('');
  readonly valorChange = output<readonly string[] | undefined>();
  private readonly entradas = entradasInvalidasDoComponente(
    inject(RetificacaoEmEdicao, { optional: true })?.entradasInvalidas,
  );
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly marcando = signal(false);
  protected readonly atendimento = computed(() =>
    this.marcando() ? 'algumas' : atendimentoDasModalidades(this.valor()),
  );
  protected readonly erroModalidades = computed(() =>
    this.marcando() ? MENSAGEM_DE_MODALIDADES : '',
  );
  protected readonly opcoesDeAtendimento = OPCOES_DE_ATENDIMENTO;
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
    effect(() => {
      if (this.marcando() && this.valor()?.length) this.marcando.set(false);
      const id = `${this.idBase()}-atendimento-algumas`;
      if (this.marcando()) this.entradas.marcar(id, MENSAGEM_DE_MODALIDADES);
      else this.entradas.limpar(id);
    });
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
    this.rotulos.adicionar(modalidades.map((item) => ({ codigo: item.codigo, rotulo: item.nome })));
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

  protected escolher(atendimento: AtendimentoDasModalidades): void {
    if (this.desabilitada()) return;
    if (atendimento === 'algumas') {
      if (!this.valor()?.length) this.marcando.set(true);
      return;
    }
    this.marcando.set(false);
    this.valorChange.emit(atendimento === 'todas' ? undefined : []);
  }

  protected modalidade(codigo: string, marcada: boolean): void {
    if (this.desabilitada()) return;
    this.atualizarMarcadas(codigo, marcada);
    const sufixo = marcada ? 'modalidade-escolhida' : 'modalidade';
    focarAposRenderizar(
      this.injetor,
      `${this.idBase()}-${sufixo}-${codigo}`,
      `${this.idBase()}-atendimento-algumas`,
    );
  }

  private atualizarMarcadas(codigo: string, marcada: boolean): void {
    const atuais = this.valor() ?? [];
    const novas = marcada ? [...atuais, codigo] : atuais.filter((atual) => atual !== codigo);
    this.marcando.set(novas.length === 0);
    this.valorChange.emit(novas);
  }
}
