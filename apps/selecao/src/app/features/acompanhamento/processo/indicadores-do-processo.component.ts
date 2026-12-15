import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { PermissoesService, UserContextService, PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { ProcessosSeletivosApi, type IndicadoresDoProcessoDto } from '@uniplus/shared-data/selecao';
import { STATUS_HTTP, type ApiResult } from '@uniplus/shared-core/http';
import { Subscription } from 'rxjs';
import {
  acompanharLeitura,
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
} from '@uniplus/shared-ui/components';

type Estado =
  | 'aguardando'
  | 'carregando'
  | 'sucesso'
  | 'falha'
  | 'recusado'
  | 'sem-acesso'
  | 'permissoes-indisponiveis';

interface ProcessoEntrada {
  readonly id: string;
  readonly situacao: { readonly codigo: string };
  readonly unidadeAdministradora: { readonly origemId: string };
}

@Component({
  selector: 'sel-indicadores-do-processo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './indicadores-do-processo.component.css',
  templateUrl: './indicadores-do-processo.component.html',
  imports: [AlertComponent, EmptyStateComponent, FalhaDeLeituraComponent],
})
export class IndicadoresDoProcessoComponent {
  readonly processo = input.required<ProcessoEntrada>();
  private readonly api = inject(ProcessosSeletivosApi);
  private readonly permissoes = inject(PermissoesService);
  private readonly usuario = inject(UserContextService);
  readonly dados = signal<IndicadoresDoProcessoDto | null>(null);
  readonly erro = signal('Não foi possível carregar os indicadores.');
  readonly consultadoEm = signal<string | null>(null);
  readonly estado = signal<Estado>('aguardando');
  protected readonly leituraDasPermissoes = acompanharLeitura({
    falha: computed(() =>
      this.permissoes.estado() === 'indisponivel'
        ? 'Não foi possível conferir suas permissões. Tente novamente.'
        : null,
    ),
    pendente: computed(() => this.permissoes.estado() === 'carregando'),
    recarregar: () => void this.permissoes.recarregar(),
    destino: () => null,
    assunto: 'permissões',
  });
  private requisicao?: Subscription;
  private geracao = 0;

  constructor() {
    effect((onCleanup) => {
      const { processo, sessao, estadoDasPermissoes, permitido, geracao } = this.setup();
      this.resetarDados();
      if (!permitido) {
        this.definirEstadoSemPermissao(estadoDasPermissoes);
      } else {
        this.carregar(processo.id, geracao);
      }
      onCleanup(() => this.requisicao?.unsubscribe());
      void sessao;
    });
  }

  private setup() {
    const processo = this.processo();
    const sessao = this.usuario.user()?.id ?? null;
    const estadoDasPermissoes = this.permissoes.estado();
    const codigo = this.calculaCodigo(processo);
    const permitido = estadoDasPermissoes === 'carregada' && this.permissoes.tem(codigo);
    const geracao = ++this.geracao;
    return { processo, sessao, estadoDasPermissoes, permitido, geracao };
  }

  private definirEstadoSemPermissao(estado: string): void {
    if (estado === 'indisponivel') this.estado.set('permissoes-indisponiveis');
    else this.estado.set(estado === 'carregada' ? 'sem-acesso' : 'aguardando');
  }

  private resetarDados(): void {
    this.requisicao?.unsubscribe();
    this.dados.set(null);
    this.consultadoEm.set(null);
    this.erro.set('Não foi possível carregar os indicadores.');
  }

  private calculaCodigo(processo: ProcessoEntrada) {
    return processo.situacao.codigo === 'RASCUNHO'
      ? PERMISSAO.selecao.processosConfigurar
      : PERMISSAO.selecao.processosAcompanhar;
  }

  atualizar(): void {
    if (
      this.estado() === 'carregando' ||
      this.estado() === 'aguardando' ||
      this.estado() === 'sem-acesso' ||
      this.estado() === 'permissoes-indisponiveis'
    )
      return;
    this.carregar(this.processo().id, ++this.geracao);
  }

  private trataErroRequisicao(geracao: number, erro: unknown): void {
    if (geracao !== this.geracao) return;
    this.aplicarFalha(erro instanceof HttpErrorResponse ? erro.status : 0);
  }

  private aplicarFalha(status: number): void {
    if (
      status === STATUS_HTTP.NAO_AUTENTICADO ||
      status === STATUS_HTTP.SEM_PERMISSAO ||
      status === STATUS_HTTP.NAO_ENCONTRADO
    ) {
      this.recusar(status);
      return;
    }
    this.erro.set('Não foi possível carregar os indicadores.');
    this.estado.set('falha');
  }

  private recusar(status: number): void {
    this.dados.set(null);
    this.consultadoEm.set(null);
    this.erro.set(
      status === STATUS_HTTP.NAO_ENCONTRADO
        ? 'Este processo não foi encontrado.'
        : 'Você não tem acesso aos indicadores deste processo seletivo.',
    );
    this.estado.set('recusado');
  }

  private trataSucessoRequisicao(
    geracao: number,
    resultado: ApiResult<IndicadoresDoProcessoDto>,
  ): void {
    if (geracao !== this.geracao) return;
    if (resultado.ok) {
      this.dados.set(resultado.data);
      this.consultadoEm.set(this.formataData(resultado.data.consultadoEm));
      this.estado.set('sucesso');
    } else this.aplicarFalha(resultado.status);
  }

  private formataData(consultadoEm: string): string {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(
      new Date(consultadoEm),
    );
  }

  private carregar(id: string, geracao: number): void {
    this.estado.set('carregando');
    this.requisicao = this.api.obterIndicadores(id).subscribe({
      next: (resultado: ApiResult<IndicadoresDoProcessoDto>) =>
        this.trataSucessoRequisicao(geracao, resultado),
      error: (erro: unknown) => this.trataErroRequisicao(geracao, erro),
    });
  }
}
