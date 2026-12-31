import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import {
  ApiResult,
  type CausaDeCampo,
  ProblemDetails,
  ProblemI18nService,
  distribuirCausas,
  textoDasCausas,
  textoDaRecusaOuTitulo,
  fraseDaFalhaDoEnvio,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  BaseLegalDoFadaApi,
  BaseLegalDoFadaDto,
  MunicipioDaBaseLegalDoFadaDto,
} from '@uniplus/shared-data/configuracao';
import { aguardarRecarga } from '../../shared/foco';
import {
  descartarRecusasDoServidor,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import { BaseLegalDoFadaStore } from './base-legal-do-fada.store';

/** O que o envio da base legal leva: os campos do formulário e os municípios escolhidos. */
interface DadosDaBaseLegal {
  readonly valores: ValoresDaBaseLegal;
  readonly municipios: readonly MunicipioDaBaseLegalDoFadaDto[];
}
import {
  CampoDoServidor,
  ValoresDaBaseLegal,
  campoDoServidor,
  comandoDeAtualizacao,
  comandoDeCriacao,
  criarFormularioDeBaseLegal,
  valoresDaBaseLegal,
  valoresEmBrancoDaBaseLegal,
} from './base-legal-form';
import { MunicipiosDaBaseLegal } from './municipios-da-base-legal';
import { TiposDeInstrumento } from './tipos-de-instrumento';

type Escrita = 'salvando' | 'removendo';
type ModoFormulario = 'criar' | 'editar';

/**
 * Todas as escritas da tela de bases legais: o formulário, o salvamento e a remoção com
 * confirmação. É a única dona do indicador de gravação, então uma escrita impede a outra.
 */
@Injectable()
export class EdicaoDasBasesLegais {
  private readonly api = inject(BaseLegalDoFadaApi);
  private readonly store = inject(BaseLegalDoFadaStore);
  private readonly tipos = inject(TiposDeInstrumento);
  private readonly municipios = inject(MunicipiosDaBaseLegal);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDeBaseLegal();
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
  readonly modo = signal<ModoFormulario>('criar');
  readonly erro = signal<string | null>(null);
  readonly confirmando = signal(false);
  readonly erroRemocao = signal<string | null>(null);
  private readonly baseEmEdicaoId = signal<string | null>(null);
  private readonly baseParaRemover = signal<BaseLegalDoFadaDto | null>(null);
  private readonly recusaDoSalvamento = signal('');
  private readonly resultado = signal('');
  private readonly envio = new EnvioPendente<DadosDaBaseLegal>();
  /** Envio sem desfecho: até o reenvio, nenhum dado muda, os municípios inclusive. */
  readonly aguardandoReenvio = this.envio.aguardandoReenvio;

  readonly tituloDoFormulario = computed(() =>
    this.modo() === 'criar' ? 'Nova base legal' : 'Editar base legal',
  );
  readonly mensagemDaConfirmacao = computed(() => {
    const base = this.baseParaRemover();
    return base
      ? `Tem certeza que deseja remover "${base.identificacao}"? Processos que já a referenciam mantêm a cópia congelada.`
      : 'Tem certeza que deseja remover esta base legal?';
  });
  /** Dentro do diálogo de remoção: a recusa, que só faz sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const base = this.baseParaRemover();
    if (base === null) return '';
    const motivo = this.erroRemocao();
    return motivo
      ? fraseDaFalhaDoEnvio(
          motivo,
          `Não foi possível remover a base legal ${base.identificacao}`,
          `base legal ${base.identificacao}`,
        )
      : '';
  });
  /** Dentro do drawer: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() =>
    this.salvando() ? 'Salvando base legal.' : this.recusaDoSalvamento(),
  );
  /** Na página: o desfecho, anunciado quando nenhuma sobreposição está aberta para dizê-lo. */
  readonly anuncioDaPagina = computed(() =>
    this.confirmando() || this.aberto() ? '' : this.resultado(),
  );

  abrirCadastro(): void {
    this.abrirFormulario('criar', null, { valores: valoresEmBrancoDaBaseLegal(), municipios: [] });
  }

  abrirEdicao(base: BaseLegalDoFadaDto): void {
    const dados = { valores: valoresDaBaseLegal(base), municipios: base.municipios };
    this.abrirFormulario('editar', base.id, dados);
  }

  /** Os municípios são parte dos dados enviados: com envio pendente, não mudam. */
  escolherMunicipios(codigos: readonly string[]): void {
    if (!this.envio.aguardandoReenvio()) this.municipios.escolher(codigos);
  }

  removerMunicipio(codigoIbge: string): void {
    if (!this.envio.aguardandoReenvio()) this.municipios.remover(codigoIbge);
  }

  fechar(): void {
    if (!this.salvando()) this.aberto.set(false);
  }

  pedirRemocao(base: BaseLegalDoFadaDto): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.erroRemocao.set(null);
    this.baseParaRemover.set(base);
    this.confirmando.set(true);
  }

  salvar(): void {
    this.descartarMensagensDoSalvamento();
    if (!this.formularioValido()) return;
    const modo = this.modo();
    const requisicao = this.requisicaoDeSalvamento();
    if (requisicao === null) return;
    this.gravar('salvando', requisicao, (result) => this.concluirSalvamento(result, modo));
  }

  removerConfirmado(): void {
    const base = this.baseParaRemover();
    if (base === null) return;
    this.erroRemocao.set(null);
    this.gravar('removendo', this.api.remover(base.id), (result) =>
      this.concluirRemocao(base, result),
    );
  }

  private abrirFormulario(modo: ModoFormulario, id: string | null, dados: DadosDaBaseLegal): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.modo.set(modo);
    this.baseEmEdicaoId.set(id);
    const pendente = this.envio.abrir(id ?? 'novo');
    this.carregarFormulario(pendente ?? dados);
    this.descartarMensagensDoSalvamento();
    if (pendente !== null) this.erro.set(AVISO_DO_ENVIO_PENDENTE);
    this.aberto.set(true);
  }

  private carregarFormulario(dados: DadosDaBaseLegal): void {
    this.form.reset(dados.valores);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    this.municipios.carregar(dados.municipios);
    this.tipos.preparar();
  }

  private descartarMensagensDoSalvamento(): void {
    this.erro.set(null);
    this.recusaDoSalvamento.set('');
  }

  private formularioValido(): boolean {
    descartarRecusasDoServidor(this.form);
    this.municipios.descartarRecusa();
    this.municipios.exigir();
    if (!this.form.invalid && !this.municipios.vazia()) return true;
    this.form.markAllAsTouched();
    return false;
  }

  private requisicaoDeSalvamento(): Observable<ApiResult<string | void>> | null {
    const id = this.baseEmEdicaoId();
    const municipios = this.municipios.itens();
    const contexto = this.envio.contexto({ valores: this.form.getRawValue(), municipios });
    if (id === null) {
      const criacao = comandoDeCriacao(this.form, municipios);
      return criacao === null ? null : this.api.criar(criacao, contexto);
    }
    const atualizacao = comandoDeAtualizacao(id, this.form, municipios);
    return atualizacao === null ? null : this.api.atualizar(id, atualizacao, contexto);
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

  private concluirSalvamento(result: ApiResult<string | void>, modo: ModoFormulario): void {
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (!result.ok) {
      this.aplicarFalha(result.problem);
      this.recusaDoSalvamento.set(this.erro() ? '' : 'Revise os campos indicados.');
      return;
    }
    const criada = modo === 'criar';
    this.resultado.set(criada ? 'Base legal criada.' : 'Base legal atualizada.');
    this.notifications.success(criada ? 'Base legal criada' : 'Base legal atualizada');
    this.aberto.set(false);
    this.recarregar();
  }

  private concluirRemocao(base: BaseLegalDoFadaDto, result: ApiResult<void>): void {
    if (!result.ok) {
      const titulo = this.problemI18n.resolve(result.problem).title;
      this.erroRemocao.set(textoDaRecusaOuTitulo(result.problem, titulo));
      if (result.problem.status >= 500) {
        this.notifications.errorFromProblem(result.problem, { title: titulo });
      }
      return;
    }
    this.resultado.set(`Base legal ${base.identificacao} removida.`);
    this.notifications.success('Base legal removida', base.identificacao);
    this.confirmando.set(false);
    this.baseParaRemover.set(null);
    this.recarregar();
  }

  private recarregar(): void {
    this.recarga.iniciar();
    this.store.recarregar();
  }

  /**
   * Abaixo de 500 com lista de causas, a de campo vai ao campo e as demais vão ao alerta com a
   * mensagem da API. Sem lista, e na falha do servidor, o alerta mostra só o título. A base legal
   * não tem 409 de duplicidade a prender num campo.
   */
  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.aplicarErrosDeValidacao(problem);
      return;
    }
    this.erro.set(this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  private aplicarErrosDeValidacao(problem: ProblemDetails): void {
    const { porCampo, gerais } = distribuirCausas(problem.errors, campoDoServidor);
    porCampo.forEach((causas, campo) => this.marcarCampo(campo, causas));
    this.erro.set(textoDasCausas(gerais));
  }

  /** A lista dos municípios não é controle do formulário: mostra as recusas dela num só texto. */
  private marcarCampo(campo: CampoDoServidor, causas: readonly CausaDeCampo[]): void {
    if (campo === 'municipios') {
      this.municipios.recusar(causas.map((causa) => causa.message).join(' '));
      return;
    }
    const controle = this.form.controls[campo];
    for (const { code, message } of causas) marcarRecusaDoServidor(controle, code, message);
  }
}
