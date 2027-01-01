import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { useApiConsulta, type ApiResult } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  conteudoDoRecursoRequest,
  type ConteudoDoRecursoParaABancaDto,
} from '@uniplus/shared-data/selecao';
import {
  blocosDaSecao,
  RespostaExibidaComponent,
  valorExibido,
} from '@uniplus/shared-inscricao/resposta-da-inscricao';
import { acompanharLeitura, FalhaDeLeituraComponent } from '@uniplus/shared-ui/components';
import { map } from 'rxjs';
import { comRecusaNaTela } from '../../classificacao/recusa-e-falha-da-consulta';
import { ArquivosDoDocumentoComponent } from '../../comum-das-bancas/arquivos-do-documento.component';
import { AberturaDoArquivo } from '../../comum-das-bancas/abertura-do-arquivo';
import { OrigemDosArquivos } from '../../comum-das-bancas/origem-dos-arquivos';
import { encerraAcessoAoJulgamento } from '../acesso-ao-julgamento';
import { leituraDoConteudo } from './leitura-do-conteudo';
import { OrigemDosArquivosDoRecurso } from './origem-dos-arquivos-do-recurso';
import { ResultadoContestadoComponent } from './resultado-contestado.component';
import { notasAtuaisDoConteudo, type NotaAtual } from './notas-atuais';

@Component({
  selector: 'sel-conteudo-do-recurso',
  standalone: true,
  imports: [
    DatePipe,
    RespostaExibidaComponent,
    FalhaDeLeituraComponent,
    ResultadoContestadoComponent,
    ArquivosDoDocumentoComponent,
  ],
  providers: [
    AberturaDoArquivo,
    OrigemDosArquivosDoRecurso,
    { provide: OrigemDosArquivos, useExisting: OrigemDosArquivosDoRecurso },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './conteudo-do-recurso.component.html',
  styles: `
    .resposta {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    [role='group'] + dl {
      padding-block-start: var(--space-3);
      border-block-start: 1px solid var(--border-subtle);
    }
  `,
})
export class ConteudoDoRecursoComponent {
  readonly id = input.required<string>();
  readonly faseId = input.required<string>();
  readonly bancaId = input.required<string>();
  readonly julgamentoId = input.required<string>();
  readonly notasAtuais = output<NotaAtual[]>();
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly origem = inject(OrigemDosArquivosDoRecurso);
  private readonly abertura = inject(AberturaDoArquivo);
  protected readonly valorExibido = valorExibido;
  private readonly pedido = computed(() =>
    comRecusaNaTela(
      conteudoDoRecursoRequest(
        this.basePath,
        {
          processoId: this.id(),
          faseId: this.faseId(),
          bancaId: this.bancaId(),
        },
        this.julgamentoId(),
      ),
    ),
  );
  protected readonly recursosEmBlocos = computed(() =>
    (this.consulta.data()?.recursos ?? []).map((recurso) => ({
      ...recurso,
      secoes: recurso.secoes.map((secao) => ({
        titulo: secao.titulo,
        blocos: blocosDaSecao(secao),
      })),
    })),
  );
  protected readonly consulta = useApiConsulta(() => {
    const pedido = this.pedido();
    return this.http
      .get<ApiResult<ConteudoDoRecursoParaABancaDto>>(pedido.url, { context: pedido.context })
      .pipe(
        map((resposta) =>
          resposta.ok ? { ...resposta, data: leituraDoConteudo(resposta.data) } : resposta,
        ),
      );
  });
  protected readonly recusada = computed(() =>
    encerraAcessoAoJulgamento((this.origem.retirada() ?? this.consulta.problem())?.status),
  );
  protected readonly atualizacao = computed(() =>
    [409, 422].includes(this.consulta.problem()?.status ?? 0),
  );
  protected readonly mensagem = computed(() => {
    const problema = this.origem.retirada() ?? this.consulta.problem();
    if (problema?.status === 403) return 'Sem permissão para consultar o conteúdo do recurso.';
    if (problema?.status === 404) return 'Conteúdo do recurso não encontrado ou sem acesso.';
    if (problema)
      return (
        problema.detail || problema.title || 'Não foi possível consultar o conteúdo do recurso.'
      );
    return this.consulta.error() ? 'Não foi possível consultar o conteúdo do recurso.' : null;
  });
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => (this.recusada() || this.atualizacao() ? null : this.mensagem())),
    pendente: this.consulta.isLoading,
    recarregar: () => this.consulta.reload(),
    registro: computed(
      () => `${this.id()}|${this.faseId()}|${this.bancaId()}|${this.julgamentoId()}`,
    ),
    destino: () => document.getElementById('conteudo-titulo'),
    recusada: this.recusada,
  });

  constructor() {
    effect(() => {
      const conteudo = this.consulta.isLoading() || this.mensagem() ? null : this.consulta.data();
      this.notasAtuais.emit(conteudo ? notasAtuaisDoConteudo(conteudo) : []);
    });
    effect(() => {
      const local = { processoId: this.id(), faseId: this.faseId(), bancaId: this.bancaId() };
      const julgamentoId = this.julgamentoId();
      this.abertura.descartar();
      this.origem.definirContexto(local, julgamentoId);
    });
  }
}
