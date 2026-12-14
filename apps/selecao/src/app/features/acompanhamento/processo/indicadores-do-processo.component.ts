import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { PermissoesService, UserContextService, PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { ProcessosSeletivosApi, type IndicadoresDoProcessoDto } from '@uniplus/shared-data/selecao';
import { STATUS_HTTP, type ApiResult } from '@uniplus/shared-core/http';
import { Subscription } from 'rxjs';
import { AlertComponent, EmptyStateComponent } from '@uniplus/shared-ui/components';

type Estado = 'aguardando' | 'carregando' | 'sucesso' | 'falha' | 'recusado' | 'sem-acesso';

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
  imports: [AlertComponent, EmptyStateComponent],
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
  private requisicao?: Subscription;
  private geracao = 0;

  constructor() {
    effect((onCleanup) => {
      const { processo, sessao, carregadas, permitido, geracao } = this.setup();
      this.resetarDados();
      if (!permitido) {
        this.estado.set(carregadas ? 'sem-acesso' : 'aguardando');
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
    const carregadas = this.permissoes.estado() === 'carregada';
    const codigo = this.calculaCodigo(processo);
    const permitido = carregadas && this.permissoes.tem(codigo);
    const geracao = ++this.geracao;
    return { processo, sessao, carregadas, permitido, geracao };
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
      this.estado() === 'sem-acesso'
    )
      return;
    this.carregar(this.processo().id, ++this.geracao);
  }

  private trataErroRequisicao(geracao: number, erro: unknown): void {
    if (geracao !== this.geracao) return;
    if (erro instanceof HttpErrorResponse && [401, 403, 404].includes(erro.status)) {
      this.dados.set(null);
      this.consultadoEm.set(null);
      this.estado.set('recusado');
    } else {
      this.erro.set('Não foi possível atualizar os indicadores.');
      this.estado.set('falha');
    }
  }

  private podeAcessarDados(resultado: ApiResult<IndicadoresDoProcessoDto>): boolean {
    return !(
      resultado.status === STATUS_HTTP.NAO_AUTENTICADO ||
      resultado.status === STATUS_HTTP.SEM_PERMISSAO ||
      resultado.status === STATUS_HTTP.NAO_ENCONTRADO
    );
  }

  private atualizaEstadoRecusado() {
    this.dados.set(null);
    this.consultadoEm.set(null);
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
    } else if (!this.podeAcessarDados(resultado)) this.atualizaEstadoRecusado();
    else {
      this.erro.set('Não foi possível atualizar os indicadores.');
      this.estado.set('falha');
    }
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
