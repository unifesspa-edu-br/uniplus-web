import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormGroup } from '@angular/forms';
import { forkJoin, map } from 'rxjs';
import { ApiResult, ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { PesosEnemApi } from '@uniplus/shared-data/configuracao';
import { EnviosPorItem } from './envios-por-item';
import { GravacaoDosPesosEnem } from './gravacao-dos-pesos-enem';
import {
  PesoGrupoForm,
  type ValoresDoGrupoDeCriacao,
  comandoDeCriacao,
  criarFormularioDeResolucao,
  criarGrupoDeCriacao,
} from './pesos-enem-form';
import {
  type DesfechoDasRecusasDosGrupos,
  type FalhaDoGrupo,
  contagemDosGruposRecusados,
  textoDosGruposSemResposta,
  PAR_JA_EXISTE_CODE,
  recusarGrupos,
} from './pesos-enem-recusas';
import { PesosEnemStore } from './pesos-enem.store';
import type { EstadoOperacao } from './edicao-dos-parametros';
import {
  AVISO_DO_ENVIO_PENDENTE,
  type EnvioPendente,
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import { descartarRecusasDoServidor, marcarRecusaDoServidor } from '../../shared/formulario';

const MENSAGEM_DE_DUPLICIDADE = 'Resolução já cadastrada. Informe um identificador diferente.';
const MENSAGEM_DE_DUPLICIDADE_PARCIAL =
  'Um dos grupos pendentes já existe com esse identificador. Os grupos já criados foram salvos — confira os dados existentes antes de tentar novamente.';

/** O que um POST leva: repetido sem mudança enquanto o pedido não tiver resposta final. */
interface DadosDaCriacao {
  readonly resolucao: string;
  readonly valores: ValoresDoGrupoDeCriacao;
}

interface Envio {
  readonly indice: number;
  readonly grupo: FormGroup<PesoGrupoForm>;
  readonly pendencia: EnvioPendente<DadosDaCriacao>;
  readonly result: ApiResult<string>;
}

interface GrupoNaoCriado {
  readonly grupo: FormGroup<PesoGrupoForm>;
  readonly indice: number;
}

interface SituacaoDaResolucao {
  readonly algumSucesso: boolean;
  /** Há grupo criado ou pedido sem resposta final sob este identificador. */
  readonly travada: boolean;
}

/**
 * O cadastro de uma nova resolução: um POST por grupo de curso, sem endpoint de lote. Os
 * grupos já criados ficam travados e presos ao identificador da resolução; só os demais são
 * reenviados. O grupo cujo pedido ficou sem resposta final também fica travado, e é reenviado com
 * a mesma chave e os mesmos dados. Pede a trava de gravação ao enviar.
 */
@Injectable()
export class CriacaoDeResolucao {
  private readonly api = inject(PesosEnemApi);
  private readonly store = inject(PesosEnemStore);
  private readonly gravacao = inject(GravacaoDosPesosEnem);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly envios = new EnviosPorItem<DadosDaCriacao>();
  private readonly tituloDaRecusa = (problem: ProblemDetails) =>
    this.problemI18n.resolve(problem).title;

  readonly form = criarFormularioDeResolucao();
  readonly aberto = signal(false);
  readonly erro = signal<string | null>(null);
  readonly estadoGrupos = signal<ReadonlyMap<number, EstadoOperacao>>(new Map());
  private readonly recusa = signal('');
  /** Dentro do drawer: o andamento e a recusa, que só fazem sentido com ele aberto. */
  readonly anuncio = computed(() =>
    this.gravacao.criando() ? 'Criando a resolução.' : this.recusa(),
  );

  constructor() {
    this.form.controls.baseLegalGlobal.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((valor) => this.propagarBaseLegal(valor));
  }

  abrir(): void {
    if (this.gravacao.gravando() || !this.store.podeCadastrar()) {
      return;
    }
    this.limparMensagens();
    // Com pedido sem resposta final, o cadastro volta como foi enviado.
    if (this.envioSemResposta() === undefined) {
      this.prepararFormulario();
      this.estadoGrupos.set(new Map());
    } else {
      this.erro.set(AVISO_DO_ENVIO_PENDENTE);
    }
    this.aberto.set(true);
  }

  temEnvioPendente(resolucao: string): boolean {
    return this.envioSemResposta()?.valoresDoReenvio()?.resolucao === resolucao;
  }

  private envioSemResposta(): EnvioPendente<DadosDaCriacao> | undefined {
    return this.envios.pendenteEntre(this.form.controls.grupos.controls.map(codigoDoGrupo));
  }

  private prepararFormulario(): void {
    this.form.controls.resolucao.enable();
    this.form.setControl(
      'grupos',
      new FormArray(
        this.store.grupos().map((grupo) => criarGrupoDeCriacao(grupo, this.store.areas())),
      ),
    );
    this.form.reset({ resolucao: '', baseLegalGlobal: '' });
  }

  private limparMensagens(): void {
    this.erro.set(null);
    this.recusa.set('');
  }

  fechar(): void {
    this.aberto.set(false);
  }

  /**
   * Ligado a `(closed)` do drawer, que dispara em qualquer caminho de fechamento. Sem recarregar
   * aqui, fechar depois de um sucesso parcial deixaria os grupos já criados invisíveis até um
   * reload manual. Com um envio em voo, quem recarrega é a resposta dele: recarregar aqui veria
   * só o estado de antes do envio e a recarga legítima seria descartada.
   */
  aoFechar(): void {
    if (!this.gravacao.criando() && this.algumGrupoCriado()) {
      this.gravacao.recarregar();
    }
  }

  criar(): void {
    this.limparMensagens();
    descartarRecusasDoServidor(this.form);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.erro.set(this.envioSemResposta() ? AVISO_DO_ENVIO_PENDENTE : null);
      return;
    }
    const naoCriados = this.gruposNaoCriados();
    if (naoCriados.length > 0) {
      this.enviar(this.form.controls.resolucao.value.trim(), naoCriados);
    }
  }

  private gruposNaoCriados(): GrupoNaoCriado[] {
    return this.form.controls.grupos.controls
      .map((grupo, indice) => ({ grupo, indice }))
      .filter(({ indice }) => this.estadoGrupos().get(indice) !== 'ok');
  }

  private algumGrupoCriado(): boolean {
    return [...this.estadoGrupos().values()].some((estado) => estado === 'ok');
  }

  /** O valor global é o pré-preenchimento dos grupos intocados, não criados e destravados:
   *  propagá-lo aos outros mostraria uma base legal que nunca foi enviada. */
  private propagarBaseLegal(valor: string): void {
    this.form.controls.grupos.controls.forEach((grupo, indice) => {
      const editavel = this.estadoGrupos().get(indice) !== 'ok' && !grupo.disabled;
      if (editavel && grupo.controls.baseLegal.pristine) {
        grupo.controls.baseLegal.setValue(valor, { emitEvent: false });
      }
    });
  }

  private enviar(resolucao: string, naoCriados: readonly GrupoNaoCriado[]): void {
    if (!this.gravacao.tentar('criando')) {
      return;
    }
    this.limparMensagens();
    forkJoin(naoCriados.map(({ grupo, indice }) => this.chamar(grupo, indice, resolucao)))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((envios) => {
        this.gravacao.liberar();
        this.concluir(resolucao, envios);
      });
  }

  private chamar(grupo: FormGroup<PesoGrupoForm>, indice: number, resolucao: string) {
    const pendencia = this.envios.doItem(codigoDoGrupo(grupo));
    const pedidoDeCriacaoDoGrupo = pendencia.valoresDoReenvio() ?? {
      resolucao,
      valores: grupo.getRawValue(),
    };
    return this.api
      .criar(
        comandoDeCriacao(pedidoDeCriacaoDoGrupo.valores, pedidoDeCriacaoDoGrupo.resolucao),
        pendencia.contexto(pedidoDeCriacaoDoGrupo),
      )
      .pipe(map((result): Envio => ({ indice, grupo, pendencia, result })));
  }

  private concluir(resolucao: string, envios: readonly Envio[]): void {
    this.registrarEnvios(envios);
    if (envios.every((envio) => envio.result.ok)) {
      this.concluirComSucesso(resolucao);
      return;
    }
    this.concluirComFalhas(envios);
  }

  private registrarEnvios(envios: readonly Envio[]): void {
    const novoEstado = new Map(this.estadoGrupos());
    for (const envio of envios) {
      envio.pendencia.concluir(envio.result);
      if (!envio.result.ok) {
        travarEnquantoAguardaReenvio(envio.grupo, envio.pendencia);
      }
      novoEstado.set(envio.indice, envio.result.ok ? 'ok' : 'erro');
    }
    this.estadoGrupos.set(novoEstado);
  }

  private concluirComSucesso(resolucao: string): void {
    this.notifications.success('Resolução criada', resolucao);
    this.gravacao.anunciar(`Resolução ${resolucao} criada.`);
    // Zera o estado antes de fechar: `aoFechar` também checa sucesso parcial, e recarregaria de
    // novo se ainda visse grupos criados aqui.
    this.estadoGrupos.set(new Map());
    this.aberto.set(false);
    this.gravacao.recarregar();
  }

  private concluirComFalhas(envios: readonly Envio[]): void {
    const falhas = falhasDosEnvios(envios);
    const pendencia = this.envioSemResposta();
    const situacao = this.situacaoDaResolucao(pendencia !== undefined);
    const desfecho = this.recusarFalhas(falhas, situacao.travada);
    // Se o drawer foi fechado com os envios em voo, `aoFechar` rodou antes de qualquer
    // resultado e não viu sucesso: recarregar agora é a única forma de mostrar o que foi criado.
    if (!this.aberto() && situacao.algumSucesso) {
      this.gravacao.recarregar();
    }
    const contagem = { falhas, total: envios.length };
    this.mostrarNoBanner(textoDoBanner(contagem, desfecho, situacao), pendencia);
    this.avisarRecusa(desfecho.ultimoProblema);
  }

  /** O sucesso conta o que foi criado neste envio ou num anterior. */
  private situacaoDaResolucao(semResposta: boolean): SituacaoDaResolucao {
    const algumSucesso = this.algumGrupoCriado();
    return { algumSucesso, travada: algumSucesso || semResposta };
  }

  private mostrarNoBanner(
    texto: string | null,
    pendencia: EnvioPendente<DadosDaCriacao> | undefined,
  ): void {
    this.erro.set(pendencia ? comAvisoDoEnvioPendente(texto, pendencia) : texto);
  }

  private recusarFalhas(
    falhas: readonly FalhaDoGrupo[],
    travada: boolean,
  ): DesfechoDasRecusasDosGrupos {
    this.travarResolucao(travada);
    const resolucao = travada ? undefined : this.form.controls.resolucao;
    const desfecho = recusarGrupos(falhas, resolucao, this.tituloDaRecusa);
    if (desfecho.duplicidade && !travada) {
      this.marcarResolucaoDuplicada();
    }
    return desfecho;
  }

  /** Grupos criados ou sem resposta final ficam presos ao identificador: mudá-lo mandaria os
   *  demais para outra resolução. Travar limpa o erro do campo, e a duplicidade vai ao banner.
   *  Vem antes das recusas, porque destravar também limpa o erro. */
  private travarResolucao(travada: boolean): void {
    const control = this.form.controls.resolucao;
    if (travada) {
      control.disable();
    } else if (control.disabled) {
      control.enable();
    }
  }

  private avisarRecusa(ultimoProblema: ProblemDetails | null): void {
    this.recusa.set(this.erro() ? '' : 'Revise os campos indicados.');
    if (ultimoProblema !== null && ultimoProblema.status >= 500) {
      this.notifications.errorFromProblem(ultimoProblema);
    }
  }

  /** "Informe um identificador diferente" só é uma instrução que o operador consegue seguir
   *  com o campo da resolução ainda editável; com sucesso parcial ele está travado, e o aviso
   *  vai só ao banner. */
  private marcarResolucaoDuplicada(): void {
    const control = this.form.controls.resolucao;
    marcarRecusaDoServidor(control, PAR_JA_EXISTE_CODE, MENSAGEM_DE_DUPLICIDADE);
  }
}

function codigoDoGrupo(grupo: FormGroup<PesoGrupoForm>): string {
  return grupo.controls.grupoCurso.value.codigo;
}

function falhasDosEnvios(envios: readonly Envio[]): FalhaDoGrupo[] {
  return envios.flatMap(({ grupo, result }) =>
    result.ok ? [] : [{ grupo, problem: result.problem }],
  );
}

/** Sem resposta em nenhum dos grupos, não se afirma que não foram criados. */
function textoDoBanner(
  { falhas, total }: { readonly falhas: readonly FalhaDoGrupo[]; readonly total: number },
  desfecho: DesfechoDasRecusasDosGrupos,
  situacao: SituacaoDaResolucao,
): string | null {
  const problemas = falhas.map(({ problem }) => problem);
  const semResposta = textoDosGruposSemResposta(problemas, total);
  if (semResposta !== null) return semResposta;
  const contagem = contagemDosGruposRecusados(problemas, total, 'criados');
  return mensagemDoBanner(contagem, desfecho, situacao);
}

/** Com resolução duplicada e nada criado, o aviso fica no campo da resolução e o banner leva só
 *  as mensagens dos outros grupos, que não têm campo. */
function mensagemDoBanner(
  contagem: string,
  { duplicidade, semCampo }: DesfechoDasRecusasDosGrupos,
  { algumSucesso, travada }: SituacaoDaResolucao,
): string | null {
  const partes: string[] = [];
  if (duplicidade && algumSucesso) {
    partes.push(MENSAGEM_DE_DUPLICIDADE_PARCIAL);
  } else if (!duplicidade || travada) {
    partes.push(contagem);
  }
  partes.push(...semCampo);
  return partes.length > 0 ? partes.join(' ') : null;
}
