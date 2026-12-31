import { FormArray, FormGroup } from '@angular/forms';
import {
  DestroyRef,
  Injectable,
  Injector,
  afterNextRender,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, map } from 'rxjs';
import { ApiResult, ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { PesosEnemApi } from '@uniplus/shared-data/configuracao';
import { EnviosPorItem } from './envios-por-item';
import { GravacaoDosPesosEnem } from './gravacao-dos-pesos-enem';
import {
  FormularioDeEdicao,
  PesoEdicaoGrupoForm,
  type ValoresDoGrupoDeEdicao,
  comandoDeAtualizacao,
  criarGrupoDeEdicao,
} from './pesos-enem-form';
import {
  aplicarRecusaDoGrupo,
  contagemDosGruposRecusados,
  textoDosGruposSemResposta,
} from './pesos-enem-recusas';
import { idCampo, idDoBotaoDeEdicao, rotuloDoGrupo } from './pesos-enem-rotulos';
import { PesosEnemStore } from './pesos-enem.store';
import {
  AVISO_DO_ENVIO_PENDENTE,
  type EnvioPendente,
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import { descartarRecusasDoServidor } from '../../shared/formulario';

export type EstadoOperacao = 'ok' | 'erro';

interface Envio {
  readonly grupo: FormGroup<PesoEdicaoGrupoForm>;
  readonly id: string;
  readonly pendencia: EnvioPendente<ValoresDoGrupoDeEdicao>;
  readonly result: ApiResult<void>;
}

interface DesfechoDosEnvios {
  readonly semCampo: string[];
  readonly ultimoProblema: ProblemDetails | null;
}

function mensagemDasFalhas(
  falhas: readonly ProblemDetails[],
  total: number,
  semCampo: readonly string[],
): string {
  return (
    textoDosGruposSemResposta(falhas, total) ??
    [contagemDosGruposRecusados(falhas, total, 'salvos'), ...semCampo].join(' ')
  );
}

/**
 * A edição em linha dos pesos de uma resolução: uma linha por grupo de curso, salva com uma
 * chamada por linha. Só uma resolução fica em edição por vez. A linha cujo pedido ficou sem
 * resposta final fica travada, e é reenviada com a mesma chave e os mesmos dados. Pede a trava
 * de gravação ao enviar; a leitura da tela não conhece esta classe.
 */
@Injectable()
export class EdicaoDosParametros {
  private readonly api = inject(PesosEnemApi);
  private readonly store = inject(PesosEnemStore);
  private readonly gravacao = inject(GravacaoDosPesosEnem);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly envios = new EnviosPorItem<ValoresDoGrupoDeEdicao>();

  readonly emEdicao = signal<string | null>(null);
  readonly form = signal<FormularioDeEdicao | null>(null);
  readonly erro = signal<string | null>(null);
  readonly estadoLinhas = signal<ReadonlyMap<string, EstadoOperacao>>(new Map());

  constructor() {
    effect(() => {
      const editando = this.emEdicao() !== null;
      untracked(() => this.store.congelarOrdemDosGrupos(editando));
    });
  }

  /** Abre a edição da resolução; havendo outra aberta, a fecha antes, pedindo confirmação se
   *  ela tem alterações não salvas. */
  pedirEdicao(resolucao: string): void {
    if (this.gravacao.gravando() || this.emEdicao() === resolucao) {
      return;
    }
    if (this.emEdicao() !== null && !this.podeDeixarAEdicaoAberta()) {
      return;
    }
    // Fecha a sessão atual pelo mesmo caminho do Cancelar: se ela teve sucesso parcial, as
    // linhas já gravadas vão para a leitura antes da troca.
    this.encerrar();
    this.abrir(resolucao);
  }

  temEnvioPendente(resolucao: string): boolean {
    const linhas = this.store.porResolucao().get(resolucao) ?? [];
    return this.envios.pendenteEntre(linhas.map((linha) => linha.id)) !== undefined;
  }

  cancelar(): void {
    if (!this.gravacao.gravando()) {
      this.encerrar();
    }
  }

  /** Fecha a edição sem aplicar nada: as linhas dela estão prestes a deixar de existir. */
  descartar(resolucao: string): void {
    if (this.emEdicao() === resolucao) {
      this.limpar();
    }
  }

  salvar(): void {
    const form = this.form();
    const resolucao = this.emEdicao();
    if (form === null || resolucao === null) {
      return;
    }
    if (!this.validarParaEnvio(form)) {
      return;
    }
    const pendentes = this.gruposPendentes(form);
    if (pendentes.length > 0) {
      this.enviar(resolucao, pendentes);
    }
  }

  private validarParaEnvio(form: FormularioDeEdicao): boolean {
    descartarRecusasDoServidor(form);
    form.markAllAsTouched();
    this.erro.set(form.invalid && this.envioSemResposta(form) ? AVISO_DO_ENVIO_PENDENTE : null);
    return !form.invalid;
  }

  private gruposPendentes(form: FormularioDeEdicao): FormGroup<PesoEdicaoGrupoForm>[] {
    return form.controls.filter(
      (grupo) => this.estadoLinhas().get(grupo.controls.id.value) !== 'ok',
    );
  }

  private gruposSalvos(form: FormularioDeEdicao): FormGroup<PesoEdicaoGrupoForm>[] {
    return form.controls.filter(
      (grupo) => this.estadoLinhas().get(grupo.controls.id.value) === 'ok',
    );
  }

  private podeDeixarAEdicaoAberta(): boolean {
    return (
      !(this.form()?.dirty ?? false) ||
      globalThis.confirm(
        'Há alterações não salvas nesta resolução. Deseja descartá-las e editar outra?',
      )
    );
  }

  private abrir(resolucao: string): void {
    const form = this.criarFormulario(resolucao);
    this.form.set(form);
    this.erro.set(this.envioSemResposta(form) ? AVISO_DO_ENVIO_PENDENTE : null);
    this.estadoLinhas.set(new Map());
    this.emEdicao.set(resolucao);
    // Depois da renderização: antes dela o bloco de edição ainda não existe na tela.
    const id = idCampo(resolucao, 0, 0, 'peso');
    const destino = form.controls[0]?.disabled ? `${id}-aviso` : id;
    afterNextRender(() => document.getElementById(destino)?.focus(), {
      injector: this.injector,
    });
  }

  /** A linha com pedido sem resposta final volta com os dados enviados, travada. */
  private criarFormulario(resolucao: string): FormularioDeEdicao {
    const linhas = this.store.porResolucao().get(resolucao) ?? [];
    const grupos = linhas.map((linha) => criarGrupoDeEdicao(linha, this.store.areas()));
    for (const grupo of grupos) {
      const pendencia = this.envios.doItem(grupo.controls.id.value);
      const enviados = pendencia.valoresDoReenvio();
      if (enviados !== null) {
        grupo.reset(enviados);
      }
      travarEnquantoAguardaReenvio(grupo, pendencia);
    }
    return new FormArray(grupos);
  }

  private envioSemResposta(
    form: FormularioDeEdicao,
  ): EnvioPendente<ValoresDoGrupoDeEdicao> | undefined {
    return this.envios.pendenteEntre(form.controls.map((grupo) => grupo.controls.id.value));
  }

  /** Fecha a sessão levando para a leitura o que ela já gravou e devolve o foco ao botão que a abriu. */
  private encerrar(): void {
    const resolucao = this.emEdicao();
    this.levarGravadasParaALeitura();
    this.limpar();
    if (resolucao !== null) {
      this.devolverFocoAoBotaoDeEdicao(resolucao);
    }
  }

  private levarGravadasParaALeitura(): void {
    const form = this.form();
    if (form !== null) {
      this.store.aplicarEdicao(this.gruposSalvos(form).map((grupo) => grupo.getRawValue()));
    }
  }

  private devolverFocoAoBotaoDeEdicao(resolucao: string): void {
    // Depois da renderização: antes dela o botão ainda pode estar indisponível pelo envio que
    // acabou de terminar, e o foco se perderia.
    afterNextRender(() => document.getElementById(idDoBotaoDeEdicao(resolucao))?.focus(), {
      injector: this.injector,
    });
  }

  private limpar(): void {
    this.emEdicao.set(null);
    this.form.set(null);
    this.erro.set(null);
    this.estadoLinhas.set(new Map());
  }

  private enviar(resolucao: string, pendentes: readonly FormGroup<PesoEdicaoGrupoForm>[]): void {
    if (!this.gravacao.tentar('editando')) {
      return;
    }
    this.erro.set(null);
    this.gravacao.anunciar(`Salvando os pesos da resolução ${resolucao}.`);
    forkJoin(pendentes.map((grupo) => this.chamar(grupo)))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((envios) => {
        this.gravacao.liberar();
        this.concluir(resolucao, envios);
      });
  }

  private chamar(grupo: FormGroup<PesoEdicaoGrupoForm>) {
    const id = grupo.controls.id.value;
    const pendencia = this.envios.doItem(id);
    const pesosECortesDoGrupo = pendencia.valoresDoReenvio() ?? grupo.getRawValue();
    return this.api
      .atualizar(
        id,
        comandoDeAtualizacao(pesosECortesDoGrupo),
        pendencia.contexto(pesosECortesDoGrupo),
      )
      .pipe(map((result): Envio => ({ grupo, id, pendencia, result })));
  }

  private concluir(resolucao: string, envios: readonly Envio[]): void {
    const { semCampo, ultimoProblema } = this.registrar(envios);
    const falhas = envios.flatMap(({ result }) => (result.ok ? [] : [result.problem]));
    if (falhas.length === 0) {
      this.concluirComSucesso(resolucao);
      return;
    }
    this.erro.set(this.textoDaFalha(mensagemDasFalhas(falhas, envios.length, semCampo)));
    this.anunciarFalha(ultimoProblema);
  }

  private textoDaFalha(texto: string): string | null {
    const form = this.form();
    const pendencia = form === null ? undefined : this.envioSemResposta(form);
    return pendencia ? comAvisoDoEnvioPendente(texto, pendencia) : texto;
  }

  private anunciarFalha(problema: ProblemDetails | null): void {
    const mensagem = problema
      ? this.problemI18n.resolve(problema).title
      : this.problemI18n.semResposta().title;
    this.gravacao.anunciar(mensagem);
    if (problema !== null && problema.status >= 500) {
      this.notifications.errorFromProblem(problema);
    }
  }

  private concluirComSucesso(resolucao: string): void {
    this.notifications.success('Pesos salvos', resolucao);
    this.gravacao.anunciar(`Pesos da resolução ${resolucao} salvos.`);
    this.encerrar();
  }

  /** Guarda o desfecho de cada linha, desabilita as salvas e leva as recusas aos campos. */
  private registrar(envios: readonly Envio[]): DesfechoDosEnvios {
    const novoEstado = new Map(this.estadoLinhas());
    const semCampo: string[] = [];
    let ultimoProblema: ProblemDetails | null = null;
    for (const envio of envios) {
      this.registrarEnvio(envio, novoEstado);
      if (!envio.result.ok) {
        ultimoProblema = envio.result.problem;
        semCampo.push(...this.recusar(envio.grupo, envio.result.problem));
      }
    }
    this.estadoLinhas.set(novoEstado);
    return { semCampo, ultimoProblema };
  }

  private registrarEnvio(envio: Envio, novoEstado: Map<string, EstadoOperacao>): void {
    envio.pendencia.concluir(envio.result);
    novoEstado.set(envio.id, envio.result.ok ? 'ok' : 'erro');
    if (envio.result.ok) {
      // Desabilita a linha salva: sem isso ela poderia ser editada de novo sem reenviar (não
      // entra em `pendentes` no próximo Salvar), e a leitura mostraria um valor nunca gravado.
      envio.grupo.disable();
    } else {
      travarEnquantoAguardaReenvio(envio.grupo, envio.pendencia);
    }
  }

  /** A edição em linha só permite corrigir as áreas: resolução, grupo e base legal não aparecem
   *  nela, e o erro deles vai para o banner, nomeando o grupo. */
  private recusar(grupo: FormGroup<PesoEdicaoGrupoForm>, problem: ProblemDetails): string[] {
    const nome = rotuloDoGrupo(grupo.controls.grupoCurso.value);
    return aplicarRecusaDoGrupo(
      grupo.controls.areas,
      problem,
      {},
      (p) => this.problemI18n.resolve(p).title,
    ).map((mensagem) => `${nome}: ${mensagem}`);
  }
}
