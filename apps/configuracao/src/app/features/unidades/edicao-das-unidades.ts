import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  fraseDaFalhaDoEnvio,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { UnidadeDto, UnidadesApi } from '@uniplus/shared-data/organizacao';
import type { CidadeRef } from '@uniplus/shared-ui/components';
import {
  ehErroDeEndereco,
  recusasDoEndereco,
  semAsRecusasDoEndereco,
  textoDasRecusasDoEndereco,
} from '../../shared/endereco';
import {
  AVISO_DO_ENVIO_PENDENTE,
  EnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import { aguardarRecarga } from '../../shared/foco';
import { DetalheDaUnidade } from './detalhe-da-unidade';
import { OpcoesDaUnidadeSuperior } from './opcoes-da-unidade-superior';
import {
  UnidadeForm,
  cidadeDaEdicao,
  comandoDeAtualizacao,
  comandoDeCriacao,
  controleDoCampoDoServidor,
  criarFormularioDeUnidade,
  valoresDaUnidade,
  valoresEmBrancoDaUnidade,
  type ValoresDaUnidade,
} from './unidade-form';
import { UnidadesStore } from './unidades.store';
import {
  aplicarRecusasDoProblema,
  descartarRecusasDoServidor,
  marcarRecusaDoServidor,
  temCausasDeRecusa,
} from '../../shared/formulario';

/** O que o envio da unidade leva: os campos do formulário e a cidade escolhida. */
interface DadosDaUnidade {
  readonly valores: ValoresDaUnidade;
  readonly cidade: CidadeRef | null;
}

type Escrita = 'salvando' | 'removendo';
type ModoFormulario = 'criar' | 'editar';

/** Os 409 de duplicidade do envio: quando vêm sem `errors[]`, o código liga ao campo. */
const CAMPO_DO_CONFLITO: Readonly<Record<string, keyof UnidadeForm>> = {
  'uniplus.organizacao.unidade.sigla_ja_existe': 'sigla',
  'uniplus.organizacao.unidade.codigo_ja_existe': 'codigo',
  'uniplus.organizacao.unidade.slug_ja_existe': 'slug',
};

/**
 * Todas as escritas da tela de unidades: o formulário, o salvamento e a remoção com confirmação.
 * É a única dona do indicador de gravação, então uma escrita impede a outra.
 */
@Injectable()
export class EdicaoDasUnidades {
  private readonly api = inject(UnidadesApi);
  private readonly store = inject(UnidadesStore);
  private readonly detalhe = inject(DetalheDaUnidade);
  private readonly opcoesDaSuperior = inject(OpcoesDaUnidadeSuperior);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = criarFormularioDeUnidade();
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
  /** A recusa da referência de cidade (all-or-nothing), mostrada junto ao campo de cidade. */
  readonly erroDaCidade = signal<string | null>(null);
  readonly cidade = signal<CidadeRef | null>(null);
  readonly emEdicaoId = signal<string | null>(null);
  readonly confirmando = signal(false);
  readonly erroDaRemocao = signal<string | null>(null);
  private readonly unidadeParaRemover = signal<UnidadeDto | null>(null);
  private readonly recusaDoSalvamento = signal('');
  private readonly resultado = signal('');
  private readonly envio = new EnvioPendente<DadosDaUnidade>();
  /** Envio sem desfecho: até o reenvio, nenhum dado muda, a cidade inclusive. */
  readonly aguardandoReenvio = this.envio.aguardandoReenvio;

  /**
   * Um tipo vindo do backend que não casa com nenhum dos 11 conhecidos deixa o controle vazio, em
   * vez de virar "Outro" em silêncio: o envio fica bloqueado até a pessoa escolher um tipo válido.
   */
  private readonly valorDoTipo = toSignal(this.form.controls.tipo.valueChanges, {
    initialValue: this.form.controls.tipo.value,
  });
  readonly tipoNaoReconhecido = computed(() => this.valorDoTipo().trim().length === 0);

  readonly titulo = computed(() => (this.modo() === 'criar' ? 'Nova unidade' : 'Editar unidade'));
  readonly mensagemDaConfirmacao = computed(() => {
    const unidade = this.unidadeParaRemover();
    return unidade
      ? `Deseja remover ${unidade.sigla}? A remoção respeita as regras do backend para unidades subordinadas.`
      : 'Deseja remover esta unidade?';
  });
  /** Dentro do diálogo: a recusa, que só faz sentido com ele aberto. */
  readonly anuncioDaRemocao = computed(() => {
    const unidade = this.unidadeParaRemover();
    if (unidade === null) return '';
    const motivo = this.erroDaRemocao();
    return motivo
      ? fraseDaFalhaDoEnvio(
          motivo,
          `Não foi possível remover a unidade ${unidade.sigla}`,
          `unidade ${unidade.sigla}`,
        )
      : '';
  });
  /** Dentro do drawer: a recusa, que só faz sentido com ele aberto. */
  readonly anuncioDoSalvamento = computed(() =>
    this.salvando() ? 'Salvando unidade.' : this.recusaDoSalvamento(),
  );
  /** Na página: o desfecho, anunciado quando nenhuma sobreposição está aberta para dizê-lo. */
  readonly anuncioDaPagina = computed(() =>
    this.confirmando() || this.aberto() ? '' : this.resultado(),
  );

  abrirCadastro(): void {
    this.abrirFormulario('criar', null, { valores: valoresEmBrancoDaUnidade(), cidade: null });
  }

  abrirEdicao(unidade: UnidadeDto): void {
    const dados = { valores: valoresDaUnidade(unidade), cidade: cidadeDaEdicao(unidade) };
    this.abrirFormulario('editar', unidade.id, dados);
  }

  fechar(): void {
    if (!this.salvando()) this.aberto.set(false);
  }

  /** Grava o trio inteiro da opção escolhida, nunca campo a campo. */
  selecionarCidade(cidade: CidadeRef): void {
    if (this.envio.aguardandoReenvio()) return;
    this.cidade.set(cidade);
  }

  /** "Trocar cidade": limpa a seleção, o resíduo da busca e a recusa de uma tentativa anterior. */
  trocarCidade(): void {
    if (this.envio.aguardandoReenvio()) return;
    this.cidade.set(null);
    this.erroDaCidade.set(null);
  }

  pedirRemocao(unidade: UnidadeDto): void {
    if (this.gravando()) return;
    this.detalhe.fechar();
    this.resultado.set('');
    this.erroDaRemocao.set(null);
    this.unidadeParaRemover.set(unidade);
    this.confirmando.set(true);
  }

  salvar(): void {
    this.limparErrosDoFormulario();
    descartarRecusasDoServidor(this.form);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const id = this.emEdicaoId();
    const modo = this.modo();
    const operacao = this.operacaoDeSalvamento(id);
    if (operacao === null) return;
    this.gravar('salvando', operacao, (result) => this.concluirSalvamento(result, modo));
  }

  private operacaoDeSalvamento(id: string | null): Observable<ApiResult<string | void>> | null {
    const valor = this.form.getRawValue();
    const contexto = this.envio.contexto({ valores: valor, cidade: this.cidade() });
    if (id === null) {
      const criacao = comandoDeCriacao(valor, this.cidade());
      return criacao === null ? null : this.api.criar(criacao, contexto);
    }
    const atualizacao = comandoDeAtualizacao(id, valor, this.cidade());
    return atualizacao === null ? null : this.api.atualizar(id, atualizacao, contexto);
  }

  removerConfirmado(): void {
    const unidade = this.unidadeParaRemover();
    if (unidade === null) return;
    this.erroDaRemocao.set(null);
    this.gravar('removendo', this.api.remover(unidade.id), (result) =>
      this.concluirRemocao(unidade, result),
    );
  }

  private abrirFormulario(modo: ModoFormulario, id: string | null, dados: DadosDaUnidade): void {
    if (this.gravando()) return;
    const pendente = this.envio.abrir(id ?? 'novo');
    this.prepararDadosDoFormulario(modo, id, pendente ?? dados);
    this.limparErrosDoFormulario();
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (pendente !== null) this.erro.set(AVISO_DO_ENVIO_PENDENTE);
    this.opcoesDaSuperior.preparar();
    this.aberto.set(true);
  }

  private prepararDadosDoFormulario(
    modo: ModoFormulario,
    id: string | null,
    dados: DadosDaUnidade,
  ): void {
    this.detalhe.fechar();
    this.resultado.set('');
    this.modo.set(modo);
    this.emEdicaoId.set(id);
    this.form.reset(dados.valores);
    this.cidade.set(dados.cidade);
  }

  private limparErrosDoFormulario(): void {
    this.erro.set(null);
    this.erroDaCidade.set(null);
    this.recusaDoSalvamento.set('');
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
    this.resultado.set(criada ? 'Unidade criada.' : 'Unidade atualizada.');
    this.notifications.success(criada ? 'Unidade criada' : 'Unidade atualizada');
    this.aberto.set(false);
    this.recarregar();
  }

  private concluirRemocao(unidade: UnidadeDto, result: ApiResult<void>): void {
    if (!result.ok) {
      const titulo = this.problemI18n.resolve(result.problem).title;
      this.erroDaRemocao.set(titulo);
      if (result.problem.status >= 500) {
        this.notifications.errorFromProblem(result.problem, { title: titulo });
      }
      return;
    }
    this.resultado.set(`Unidade ${unidade.sigla} removida.`);
    this.notifications.success('Unidade removida', unidade.sigla);
    this.confirmando.set(false);
    this.unidadeParaRemover.set(null);
    this.recarregar();
  }

  private recarregar(): void {
    this.recarga.iniciar();
    this.store.recarregar();
  }

  /**
   * Com causas, abaixo de 500, elas decidem o lugar de cada mensagem. Sem causas, só os 409 de
   * duplicidade e o erro de cidade vão a um campo; os demais vão ao alerta.
   */
  private aplicarFalha(problem: ProblemDetails): void {
    if (temCausasDeRecusa(problem)) {
      this.aplicarErrosDeValidacao(problem);
      return;
    }
    if (this.recusarDuplicidade(problem)) return;
    if (this.recusarCidade(problem)) return;
    this.erro.set(this.problemI18n.resolve(problem).title);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
  }

  private recusarCidade(problem: ProblemDetails): boolean {
    if (!ehErroDeEndereco(problem.code)) return false;
    this.erroDaCidade.set(this.problemI18n.resolve(problem).title);
    return true;
  }

  private recusarDuplicidade(problem: ProblemDetails): boolean {
    const campoDuplicado = CAMPO_DO_CONFLITO[problem.code];
    if (campoDuplicado === undefined) return false;
    marcarRecusaDoServidor(
      this.form.controls[campoDuplicado],
      problem.code,
      this.problemI18n.resolve(problem).title,
    );
    return true;
  }

  /** As recusas do endereço vão à cidade, as dos campos aos controles e as demais à área geral. */
  private aplicarErrosDeValidacao(problem: ProblemDetails): void {
    this.erroDaCidade.set(textoDasRecusasDoEndereco(recusasDoEndereco(problem)));
    const semEndereco = semAsRecusasDoEndereco(problem);
    this.erro.set(aplicarRecusasDoProblema(semEndereco, this.form, controleDoCampoDoServidor));
  }
}
