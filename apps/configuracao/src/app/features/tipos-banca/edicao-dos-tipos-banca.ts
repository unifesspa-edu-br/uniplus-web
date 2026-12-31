import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import {
  API_MAX_PAGE_SIZE,
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  lookupCompleto,
  fraseDaFalhaDoEnvio,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  TiposDeFaseApi,
  PapelDaBanca,
  TipoBancaDto,
  TiposBancaApi,
} from '@uniplus/shared-data/configuracao';
import { aguardarRecarga } from '../../shared/foco';
import { TiposBancaStore } from './tipos-banca.store';
import {
  comandoDeAtualizacao,
  controleDoCampoDoServidor,
  criarFormularioDeBanca,
  valoresDaBanca,
} from './tipo-banca-form';
import {
  aplicarRecusasDoProblema,
  descartarRecusasDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  abrirNoFormulario,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
type Escrita = 'salvando' | 'removendo';

@Injectable()
export class EdicaoDosTiposBanca {
  private readonly api = inject(TiposBancaApi);
  private readonly fasesApi = inject(TiposDeFaseApi);
  private readonly store = inject(TiposBancaStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fases = lookupCompleto(
    (cursor) => this.fasesApi.listar({ cursor, direction: 'next', limit: API_MAX_PAGE_SIZE }),
    this.destroyRef,
  );
  readonly sugestoesFaseTipica = computed(() => this.fases.opcoes().map((fase) => fase.nome));
  /** O papel e os tipos de decisão como o tipo de banca os trouxe: seguem à vista ainda que o vocabulário não os tenha. */
  readonly papelLido = signal<PapelDaBanca | null>(null);
  readonly tiposLidos = signal<TipoBancaDto['tiposDeDecisaoJulgados']>([]);
  readonly form = criarFormularioDeBanca();
  private readonly escrita = signal<Escrita | null>(null);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );
  /** Inclui a espera pela recarga: a lista só volta a aceitar ação quando reflete o que foi gravado. */
  readonly gravando = computed(() => this.escrita() !== null || this.recarga.aguardando());
  readonly salvando = computed(() => this.escrita() === 'salvando');
  readonly removendo = computed(() => this.escrita() === 'removendo');
  readonly aberto = signal(false);
  readonly erro = signal<string | null>(null);
  readonly confirmando = signal(false);
  readonly erroRemocao = signal<string | null>(null);
  private readonly bancaParaRemover = signal<TipoBancaDto | null>(null);
  private readonly recusaDoSalvamento = signal('');
  private readonly resultadoDoSalvamento = signal('');
  private readonly resultadoDaRemocao = signal('');
  private readonly bancaEmEdicao = signal<TipoBancaDto | null>(null);
  private readonly envio = new EnvioPendente<
    ReturnType<EdicaoDosTiposBanca['form']['getRawValue']>
  >();
  /** Dentro do diálogo de remoção: a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const banca = this.bancaParaRemover();
    if (!banca) return '';
    const motivo = this.erroRemocao();
    return motivo
      ? fraseDaFalhaDoEnvio(
          motivo,
          `Não foi possível remover o tipo de banca ${banca.codigo.codigo}`,
          `tipo de banca ${banca.codigo.codigo}`,
        )
      : '';
  });
  /** Dentro do drawer: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() =>
    this.salvando() ? 'Salvando tipo de banca.' : this.recusaDoSalvamento(),
  );
  /** Na página: o desfecho, anunciado quando nenhuma sobreposição está aberta para dizê-lo. */
  readonly anuncioDaPagina = computed(() =>
    this.confirmando() || this.aberto()
      ? ''
      : this.resultadoDaRemocao() || this.resultadoDoSalvamento(),
  );
  readonly mensagemDaConfirmacao = computed(() => {
    const banca = this.bancaParaRemover();
    return banca
      ? `Deseja remover o tipo de banca ${banca.codigo.codigo}? Após a remoção, novos editais não poderão exigir esta banca. Os editais existentes manterão os dados da banca que já tinham.`
      : 'Deseja remover este tipo de banca?';
  });
  abrirEdicao(banca: TipoBancaDto): void {
    if (this.gravando()) return;
    this.limparResultados();
    this.bancaEmEdicao.set(banca);
    const pendente = abrirNoFormulario(this.form, this.envio, banca.id, valoresDaBanca(banca));
    this.papelLido.set(banca.papel);
    this.tiposLidos.set(banca.tiposDeDecisaoJulgados);
    this.erro.set(pendente ? AVISO_DO_ENVIO_PENDENTE : null);
    this.recusaDoSalvamento.set('');
    this.fases.recarregar();
    this.aberto.set(true);
  }
  fechar(): void {
    if (!this.salvando()) this.aberto.set(false);
  }
  pedirRemocao(banca: TipoBancaDto): void {
    if (this.gravando()) return;
    this.limparResultados();
    this.erroRemocao.set(null);
    this.bancaParaRemover.set(banca);
    this.confirmando.set(true);
  }
  salvar(): void {
    this.erro.set(null);
    this.recusaDoSalvamento.set('');
    descartarRecusasDoServidor(this.form);
    if (this.form.invalid) this.form.markAllAsTouched();
    else this.enviarAtualizacao();
  }

  private enviarAtualizacao(): void {
    const banca = this.bancaEmEdicao();
    if (banca === null) return;
    const comando = comandoDeAtualizacao(banca, this.form);
    this.gravar(
      'salvando',
      this.api.atualizar(banca.id, comando, this.envio.contexto(this.form.getRawValue())),
      (result) => this.concluirSalvamento(result),
    );
  }
  removerConfirmado(): void {
    const banca = this.bancaParaRemover();
    if (!banca) return;
    this.erroRemocao.set(null);
    this.gravar('removendo', this.api.remover(banca.id), (result) =>
      this.concluirRemocao(banca, result),
    );
  }

  private gravar<T>(
    tipo: Escrita,
    operacao: Observable<ApiResult<T>>,
    concluir: (result: ApiResult<T>) => void,
  ): void {
    if (this.gravando()) return;
    this.escrita.set(tipo);
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
      concluir(result);
      this.escrita.set(null);
    });
  }
  private concluirSalvamento(result: ApiResult<void>): void {
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      this.recusaDoSalvamento.set(this.erro() ? '' : 'Revise os campos indicados.');
      return;
    }
    this.resultadoDoSalvamento.set('Tipo de banca atualizado.');
    this.notifications.success('Tipo de banca atualizado');
    this.aberto.set(false);
    this.recarregar();
  }

  private concluirRemocao(banca: TipoBancaDto, result: ApiResult<void>): void {
    if (!result.ok) {
      const titulo = this.problemI18n.resolve(result.problem).title;
      this.erroRemocao.set(titulo);
      if (result.problem.status >= 500) {
        this.notifications.errorFromProblem(result.problem, { title: titulo });
      }
      return;
    }
    this.resultadoDaRemocao.set(`Tipo de banca ${banca.codigo.codigo} removido.`);
    this.notifications.success('Tipo de banca removido', banca.codigo.codigo);
    this.confirmando.set(false);
    this.bancaParaRemover.set(null);
    this.recarregar();
  }

  private recarregar(): void {
    this.recarga.iniciar();
    this.store.recarregar();
  }

  private limparResultados(): void {
    this.resultadoDaRemocao.set('');
    this.resultadoDoSalvamento.set('');
  }
  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.aplicarErros(recusasComDetalhe(problem));
      return;
    }
    this.erro.set(this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }
  private aplicarErros(problem: ProblemDetails): void {
    this.erro.set(aplicarRecusasDoProblema(problem, this.form, controleDoCampoDoServidor));
  }
}

/** A causa de campo que vem sem mensagem leva o detalhe do problema, para o campo não ficar mudo. */
function recusasComDetalhe(problem: ProblemDetails): ProblemDetails {
  const errors = (problem.errors ?? []).map((causa) =>
    causa.field === undefined
      ? causa
      : { ...causa, message: causa.message || problem.detail || '' },
  );
  return { ...problem, errors };
}
