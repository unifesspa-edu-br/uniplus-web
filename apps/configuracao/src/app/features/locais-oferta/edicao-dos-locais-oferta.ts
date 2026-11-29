import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  textoDaRecusaOuTitulo,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { LocaisOfertaApi, LocalOfertaDto } from '@uniplus/shared-data/configuracao';
import {
  ehErroDeEndereco,
  recusasDoEndereco,
  semAsRecusasDoEndereco,
  textoDasRecusasDoEndereco,
  limparPendenciaDaCidadeAoPreencher,
  pendenciaDaCidade,
} from '../../shared/endereco';
import {
  LOCAL_EM_BRANCO,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeLocalOferta,
  valoresDoLocal,
} from './local-oferta-form';
import { LocaisOfertaStore } from './locais-oferta.store';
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

type ModoFormulario = 'criar' | 'editar';

@Injectable()
export class EdicaoDosLocaisOferta {
  private readonly api = inject(LocaisOfertaApi);
  private readonly leitura = inject(LocaisOfertaStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly recarregando = signal(false);
  private viuCarregamento = false;
  private readonly escrita = signal<'salvando' | 'removendo' | null>(null);
  readonly gravando = computed(() => this.escrita() !== null || this.recarregando());
  readonly saving = computed(() => this.escrita() === 'salvando');
  readonly removendo = computed(() => this.escrita() === 'removendo');
  readonly localAfetadoId = signal<string | null>(null);
  /** Dentro do diálogo de remoção: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const local = this.localParaRemover();
    if (local === null) return '';
    if (this.removendo()) return 'Removendo o local de oferta.';
    const motivo = this.erroDaRemocao();
    return motivo ? `Não foi possível remover o local de oferta. ${motivo}` : '';
  });
  /** Na página: a remoção concluída, anunciada quando o diálogo já não está aberto para dizê-lo. */
  readonly anuncioDaPagina = computed(() => (this.confirmOpen() ? '' : this.resultadoDaRemocao()));
  private readonly resultadoDaRemocao = signal('');
  readonly andamento = computed(() =>
    this.removendo()
      ? 'Removendo…'
      : this.saving()
        ? 'Salvando…'
        : this.recarregando()
          ? 'Atualizando…'
          : '',
  );
  readonly formOpen = signal(false);
  readonly confirmOpen = signal(false);
  readonly formError = signal<string | null>(null);
  readonly enderecoErro = signal<string | null>(null);
  readonly modo = signal<ModoFormulario>('criar');
  readonly localEmEdicaoId = signal<string | null>(null);
  readonly erroDaRemocao = signal<string | null>(null);
  readonly localParaRemover = signal<LocalOfertaDto | null>(null);
  private readonly envio = new EnvioPendente<ReturnType<typeof valoresDoLocal>>();

  readonly formHeading = computed(() =>
    this.modo() === 'criar' ? 'Novo local de oferta' : 'Editar local de oferta',
  );

  readonly confirmMessage = computed(() => {
    const local = this.localParaRemover();
    return local
      ? `Deseja remover este local (${local.tipo.rotulo})? A remoção é lógica (soft-delete).`
      : 'Deseja remover este local de oferta?';
  });

  readonly form = criarFormularioDeLocalOferta();

  constructor() {
    limparPendenciaDaCidadeAoPreencher(
      this.form.controls.endereco,
      this.enderecoErro,
      this.destroyRef,
    );
    this.limparRecusaDoEnderecoAoEditar();
    effect(() => this.acompanharRecarga());
  }

  /** A recusa da API sai do bloco do endereço quando a pessoa o edita; a pendência local da cidade fica. */
  private limparRecusaDoEnderecoAoEditar(): void {
    const endereco = this.form.controls.endereco;
    endereco.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.enderecoErro() !== pendenciaDaCidade(endereco, 'o local'))
        this.enderecoErro.set(null);
    });
  }

  private acompanharRecarga(): void {
    if (!this.recarregando()) return;
    if (this.leitura.carregando()) this.viuCarregamento = true;
    else if (this.viuCarregamento) {
      this.viuCarregamento = false;
      this.recarregando.set(false);
      this.localAfetadoId.set(null);
    }
  }

  fechar(): void {
    if (!this.gravando()) this.formOpen.set(false);
  }

  private recarregar(): void {
    this.recarregando.set(true);
    this.leitura.recarregar();
  }

  abrirCadastro(): void {
    if (this.gravando()) return;
    this.modo.set('criar');
    this.localEmEdicaoId.set(null);
    this.abrirFormulario('novo', LOCAL_EM_BRANCO);
  }

  abrirEdicao(local: LocalOfertaDto): void {
    if (this.gravando()) return;
    this.modo.set('editar');
    this.localEmEdicaoId.set(local.id);
    this.abrirFormulario(local.id, valoresDoLocal(local));
  }

  private abrirFormulario(alvo: string, valores: ReturnType<typeof valoresDoLocal>): void {
    const pendente = abrirNoFormulario(this.form, this.envio, alvo, valores);
    this.formError.set(pendente ? AVISO_DO_ENVIO_PENDENTE : null);
    this.enderecoErro.set(null);
    this.formOpen.set(true);
  }

  pedirRemocao(local: LocalOfertaDto): void {
    if (this.gravando()) return;
    this.resultadoDaRemocao.set('');
    this.erroDaRemocao.set(null);
    this.localParaRemover.set(local);
    this.confirmOpen.set(true);
  }

  removerConfirmado(): void {
    const local = this.localParaRemover();
    if (local === null || this.gravando()) return;
    this.erroDaRemocao.set(null);
    this.localAfetadoId.set(local.id);
    this.escrita.set('removendo');
    this.api
      .remover(local.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        this.escrita.set(null);
        this.concluirRemocao(result);
      });
  }

  private concluirRemocao(result: ApiResult<void>): void {
    if (!result.ok) {
      this.recusarRemocao(result.problem);
      return;
    }
    this.resultadoDaRemocao.set('Local de oferta removido.');
    this.notifications.success('Local de oferta removido');
    this.confirmOpen.set(false);
    this.localParaRemover.set(null);
    this.recarregar();
  }

  private recusarRemocao(problem: ProblemDetails): void {
    const titulo = this.problemI18n.resolve(problem).title;
    this.localAfetadoId.set(null);
    this.erroDaRemocao.set(textoDaRecusaOuTitulo(problem, titulo));
    if (problem.status >= 500) this.notifications.errorFromProblem(problem, { title: titulo });
  }

  salvar(): void {
    if (this.gravando()) {
      return;
    }
    this.formError.set(null);
    this.enderecoErro.set(null);
    descartarRecusasDoServidor(this.form);
    if (!this.formularioValido()) return;
    this.localAfetadoId.set(this.localEmEdicaoId());
    this.escrita.set('salvando');
    this.formError.set(null);

    if (this.modo() === 'criar') this.criar();
    else this.atualizar();
  }

  private formularioValido(): boolean {
    if (!this.form.invalid) return true;
    this.form.markAllAsTouched();
    this.enderecoErro.set(pendenciaDaCidade(this.form.controls.endereco, 'o local'));
    return false;
  }

  private criar(): void {
    const valores = this.form.getRawValue();
    const comando = comandoDeCriacao(valores);
    if (comando === null) return;
    this.api
      .criar(comando, this.envio.contexto(valores))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => this.handleSalvarResult(result));
  }

  private atualizar(): void {
    const id = this.localEmEdicaoId();
    if (id === null) return;
    const valores = this.form.getRawValue();
    const comando = comandoDeAtualizacao(id, valores);
    if (comando === null) return;
    this.api
      .atualizar(id, comando, this.envio.contexto(valores))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => this.handleSalvarResult(result));
  }

  private handleSalvarResult(result: ApiResult<string | void>): void {
    this.escrita.set(null);
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (result.ok) {
      this.concluirGravacao();
      return;
    }
    this.localAfetadoId.set(null);
    this.aplicarFalha(result.problem);
  }

  private concluirGravacao(): void {
    this.notifications.success(
      this.modo() === 'criar' ? 'Local de oferta criado' : 'Local de oferta atualizado',
    );
    this.formOpen.set(false);
    this.enderecoErro.set(null);
    this.recarregar();
  }

  /**
   * Com causas abaixo de 500, elas decidem o lugar (campo, bloco do endereço ou área geral) e
   * o título não aparece. Sem causas, o código do endereço vai ao bloco e o resto à área geral.
   */
  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.aplicarErrosDeValidacao(problem);
    } else if (ehErroDeEndereco(problem.code)) {
      this.recusarEndereco(problem);
    } else {
      this.formError.set(this.problemI18n.resolve(problem).title);
    }
    if (problem.status >= 500) {
      this.notifications.errorFromProblem(problem);
    }
  }

  private recusarEndereco(problem: ProblemDetails): void {
    this.enderecoErro.set(this.problemI18n.resolve(problem).title);
    this.formError.set(null);
  }

  /** As recusas do endereço vão ao bloco dele, as dos campos aos controles e as demais à área geral. */
  private aplicarErrosDeValidacao(problem: ProblemDetails): void {
    this.enderecoErro.set(textoDasRecusasDoEndereco(recusasDoEndereco(problem)));
    const semEndereco = semAsRecusasDoEndereco(problem);
    this.formError.set(aplicarRecusasDoProblema(semEndereco, this.form, controleDoCampoDoServidor));
  }
}
