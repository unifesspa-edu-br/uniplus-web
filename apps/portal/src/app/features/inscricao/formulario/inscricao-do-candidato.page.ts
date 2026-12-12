import { AberturaPorAncora } from './abertura-por-ancora';
import type { EnvioConfirmado } from '../envio-confirmado';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  type OnInit,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { Router } from '@angular/router';
import { RespostaExibidaComponent } from '@uniplus/shared-inscricao/resposta-da-inscricao';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import {
  AGUARDE_A_VERIFICACAO,
  FormularioDoCandidatoComponent,
  localizarCampo,
  type PassoPrefixado,
  type ValorJson,
} from '@uniplus/shared-inscricao/formulario';
import {
  acompanharLeitura,
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  StepsComponent,
} from '@uniplus/shared-ui/components';

import type { PendenciaDoFormulario } from './preenchimento-dos-formularios';
import { PendenciasDaInscricaoComponent } from './pendencias-da-inscricao.component';
import { AcoesDaInscricaoComponent } from './acoes-da-inscricao.component';
import { AvisoDaSituacaoDaInscricaoComponent } from './aviso-da-situacao-da-inscricao.component';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { AvaliacaoDaInscricaoEstado } from './avaliacao-da-inscricao.estado';
import {
  derivadosDoFormulario,
  diaDoEnvio,
  idadeDaInscricao,
  pressupostosDe,
} from './derivados-da-inscricao';
import { DiaDoEnvio } from './dia-do-envio';
import { EscolhaDoCurso, PASSO_DO_CURSO } from './escolha-do-curso';
import { EscolhaDoCursoComponent } from './escolha-do-curso.component';
import { ConferenciaDaGravacao } from './conferencia-da-gravacao';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { tituloDoFormulario } from './formularios-da-inscricao';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import { ERRO_LISTA_AUSENTE } from './lista-de-espera';
import { valorGravadoDoAviso, valoresDoGrupoDoAviso } from './valores-do-aviso-de-edicao';
import { codigoDoCampoDoAviso, orientacaoDoAviso } from './orientacao-do-aviso-de-edicao';
import { PreenchimentoDosFormularios, type RecusaDoResumo } from './preenchimento-dos-formularios';
import { ReavaliacaoDaInscricao } from './reavaliacao-da-inscricao';
import type { AvisoDeEdicao } from './tipos-das-edicoes-nao-salvas';
import { respostasFixasDaConta } from './respostas-da-conta';

/**
 * A inscrição do candidato num processo: os formulários da versão em que está a inscrição, preenchidos
 * em passos, um por vez, salvos como rascunho ou enviados de uma vez. O rascunho fica só na memória da página e no servidor. A
 * página compõe: quem lê a inscrição é `LeituraDaInscricao`, quem escolhe o curso é `EscolhaDoCurso`
 * quem escreve é `GravacaoDaInscricao` e quem sabe o que já foi preenchido em cada formulário é
 * `PreenchimentoDosFormularios`.
 */
@Component({
  selector: 'ptl-inscricao-do-candidato-page',
  standalone: true,
  imports: [
    AcoesDaInscricaoComponent,
    PendenciasDaInscricaoComponent,
    AvisoDaSituacaoDaInscricaoComponent,
    AlertComponent,
    EscolhaDoCursoComponent,
    FalhaDeLeituraComponent,
    FormularioDoCandidatoComponent,
    RegiaoDeAvisoComponent,
    IndicadorDaLeituraDirective,
    PageHeaderComponent,
    RespostaExibidaComponent,
    SpinnerComponent,
    StepsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    AnuncioDaInscricao,
    AvaliacaoDaInscricaoEstado,
    LeituraDaInscricao,
    EscolhaDoCurso,
    ConferenciaDaGravacao,
    GravacaoDaInscricao,
    ReavaliacaoDaInscricao,
    DiaDoEnvio,
    PreenchimentoDosFormularios,
    AberturaPorAncora,
  ],
  templateUrl: './inscricao-do-candidato.page.html',
  styleUrl: './inscricao-do-candidato.page.css',
})
export class InscricaoDoCandidatoPage implements OnInit {
  private readonly usuario = inject(UserContextService);
  private readonly reavaliacao = inject(ReavaliacaoDaInscricao);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  protected readonly leitura = inject(LeituraDaInscricao);
  protected readonly escolha = inject(EscolhaDoCurso);
  protected readonly gravacao = inject(GravacaoDaInscricao);
  protected readonly avaliacao = inject(AvaliacaoDaInscricaoEstado);
  protected readonly anuncio = inject(AnuncioDaInscricao);
  protected readonly dia = inject(DiaDoEnvio);
  protected readonly preenchimento = inject(PreenchimentoDosFormularios);
  protected readonly acompanhamento = acompanharLeitura({
    falha: this.leitura.erroAoCarregar,
    pendente: computed(() => this.leitura.estado() === 'carregando'),
    recarregar: () => this.leitura.recarregar(),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });

  readonly processoId = input.required<string>();

  protected readonly PASSO_DO_CURSO = PASSO_DO_CURSO;
  protected readonly SEM_PASSOS: readonly PassoPrefixado[] = [];
  /** O aviso do bloco de documentos quando as respostas não pedem nada nesta fase. */
  protected readonly semDocumentos =
    'Você não envia documentos nesta etapa. Os documentos que comprovam o que você declarou podem ser ' +
    'pedidos em outras etapas do processo seletivo, conforme o edital.';

  private readonly instancias = viewChildren(FormularioDoCandidatoComponent);
  private readonly cursoDaTela = viewChild(EscolhaDoCursoComponent);

  /** As ocorrências de grupo já gravadas: a API só aceita arquivo de uma ocorrência que a inscrição tem. */
  protected readonly ocorrenciasGravadas = computed(
    () =>
      new Set(
        Object.values(this.leitura.inscricao()?.formulario.grupos ?? {}).flatMap((ocorrencias) =>
          ocorrencias.map((ocorrencia) => ocorrencia.id),
        ),
      ),
  );

  /** Cada formulário como a tela o mostra; só muda quando a inscrição é lida de novo. */
  protected readonly formularios = computed(() =>
    this.leitura.formularios().map((carregado) => ({
      carregado,
      codigo: carregado.formulario.codigo,
      titulo: tituloDoFormulario(carregado.formulario),
      exibicao: carregado.formulario.formulario,
    })),
  );
  protected readonly respostasFixas = computed(
    () =>
      new Map(
        this.leitura
          .formularios()
          .map((f) => [
            f.formulario.codigo,
            respostasFixasDaConta(this.usuario.user(), f.formulario),
          ]),
      ),
  );

  /**
   * Os dados que o sistema calcula das respostas e que cada formulário cita. Voltam ao formulário como
   * pressupostos, então só mudam quando o valor muda: senão cada simulação emitida geraria outra.
   */
  private readonly derivadosPorFormulario = computed(
    () => {
      const respostas = this.preenchimento.simulacao().respostas ?? {};
      const dia = diaDoEnvio(this.dia.envio());
      const guardada = this.leitura.inscricao()?.formulario.derivados['IDADE_NA_DATA_DO_ENVIO'];
      const idade = idadeDaInscricao(this.gravacao.enviada(), guardada);
      return new Map(
        this.leitura
          .formularios()
          .map((f) => [
            f.formulario.codigo,
            derivadosDoFormulario(f.formulario, respostas, dia, idade),
          ]),
      );
    },
    { equal: (a, b) => JSON.stringify([...a]) === JSON.stringify([...b]) },
  );
  protected readonly pressupostos = computed<
    ReadonlyMap<string, Readonly<Record<string, ValorJson>>>
  >(
    () =>
      new Map(
        [...this.derivadosPorFormulario()].map(([codigo, d]) => [
          codigo,
          {
            ...pressupostosDe(d),
            ...(this.preenchimento.simulacao().respostas?.['DATA_NASCIMENTO'] === undefined
              ? {}
              : {
                  DATA_NASCIMENTO: this.preenchimento.simulacao().respostas?.['DATA_NASCIMENTO'],
                }),
          },
        ]),
      ),
    { equal: (a, b) => JSON.stringify([...a]) === JSON.stringify([...b]) },
  );

  protected readonly passoDaRecusa = computed(() =>
    this.escolha.temRecusa() ? PASSO_DO_CURSO : null,
  );

  /** A contagem de pendências fica de fora de propósito: não se repete no fechamento. */
  protected readonly motivoDoEnvioBloqueado = computed<string | null>(() => {
    const partes: string[] = [];
    if (this.escolha.semCurso()) partes.push('Escolha o curso.');
    if (this.escolha.faltaLista()) partes.push(ERRO_LISTA_AUSENTE);
    if (this.preenchimento.aguardaVerificacaoDosDocumentos()) partes.push(AGUARDE_A_VERIFICACAO);
    return partes.length > 0 ? partes.join(' ') : null;
  });

  /** O motivo do envio bloqueado só vira aviso de erro depois que o candidato tenta enviar ou avançar sem o curso. */
  protected readonly tentouEnviar = signal(false);

  protected readonly faltaCorrigir = computed(() => this.preenchimento.pendencias().length > 0);

  protected readonly avaliacaoNaTela = computed(() =>
    this.escolha.comOpcoesDeCurso(this.avaliacao.naTela()),
  );

  constructor() {
    this.preenchimento.acompanhar(this.instancias);
    inject(AberturaPorAncora).acompanhar(this.instancias);
    this.reavaliacao.acompanhar(
      computed(() => (this.preenchimento.pronto() ? this.preenchimento : undefined)),
    );
    effect(() => {
      if (!this.preenchimento.pronto()) return;
      const simulacao = this.preenchimento.simulacao();
      untracked(() => this.reavaliacao.respostasMudaram(simulacao));
    });
    this.acompanharFocoDoCurso();
    this.abrirOComprovanteDoEnvio();
  }

  /** Só o envio confirmado traz recibo: a recusa e a falha deixam o candidato no formulário. */
  private abrirOComprovanteDoEnvio(): void {
    effect(() => {
      const recibo = this.gravacao.recibo();
      if (recibo === null) return;
      const destino = ['/inscricao', 'comprovante', recibo.inscricaoId, recibo.numeroDoComprovante];
      untracked(
        () =>
          void this.router.navigate(destino, {
            info: { envioConfirmado: recibo } satisfies EnvioConfirmado,
          }),
      );
    });
  }

  private acompanharFocoDoCurso(): void {
    effect(() => {
      const pedido = this.escolha.pedidoDeFoco();
      if (pedido !== null) untracked(() => this.irAoCampoRecusado(pedido.primeira));
    });
  }

  ngOnInit(): void {
    this.carregar();
  }

  protected carregar(): void {
    this.leitura.carregar(this.processoId());
  }

  protected escolherOferta(valor: string | null): void {
    this.escolha.escolherOferta(valor);
    this.reavaliacao.ofertaMudou();
  }

  protected escolherSegundaOferta(valor: string | null): void {
    this.escolha.escolherSegundaOferta(valor);
    this.reavaliacao.ofertaMudou();
  }

  /** O curso é obrigatório: mostra a recusa no passo Curso, com o foco no campo. */
  protected recusarCursoAusente(): void {
    this.tentouEnviar.set(true);
    if (this.escolha.semCurso()) this.escolha.recusarCursoAusente();
    else if (this.escolha.faltaLista()) this.escolha.recusarListaAusente();
  }

  /** O candidato vai ao curso que falta escolher, com o foco no campo e sem mostrar recusa. */
  protected irAoCurso(): void {
    this.irAoPassoDoCurso(() => this.cursoDaTela()?.campoPendente() ?? null);
  }

  /** O candidato vai ao campo que o servidor recusou, no formulário dele. */
  protected irARecusa(recusa: RecusaDoResumo): void {
    this.preenchimento.irAoFormulario(recusa.formularioCodigo, (formulario) =>
      formulario.irAoCampoDaRecusa(recusa.campo),
    );
  }

  /** A avaliação pede um campo que o formulário aberto não tem: o candidato vai ao formulário dono dele. */
  protected irAoCampoDeOutroFormulario(campo: string): void {
    const dono = this.leitura
      .formularios()
      .find((f) => localizarCampo(f.formulario.formulario, campo) !== null);
    if (dono === undefined) return;
    this.preenchimento.irAoFormulario(dono.formulario.codigo, (formulario) =>
      formulario.navegacao.irAoCampo(campo),
    );
  }

  protected readonly orientacaoDoAviso = orientacaoDoAviso;

  protected irAoCampoDoAviso(aviso: AvisoDeEdicao): void {
    if (aviso.formularioCodigo === null) {
      this.irAoPassoDoCurso(
        () => this.cursoDaTela()?.campoRecusado(aviso.codigo === 'ofertaCursoId') ?? null,
      );
      return;
    }
    this.preenchimento.irAoFormulario(aviso.formularioCodigo, (formulario) => {
      if (aviso.ocorrenciaRemovida) return formulario.navegacao.irAoInicioDoGrupo(aviso.codigo);
      return formulario.navegacao.irAoCampo(this.codigoDoDestinoDoAviso(aviso));
    });
  }

  private codigoDoDestinoDoAviso(aviso: AvisoDeEdicao): string {
    return aviso.ocorrenciaId
      ? [aviso.codigo, aviso.ocorrenciaId, aviso.campoDoGrupo].filter(Boolean).join('.')
      : codigoDoCampoDoAviso(aviso, this.leitura.formularios());
  }

  protected readonly valoresDoGrupoDoAviso = valoresDoGrupoDoAviso;
  protected readonly valorGravadoDoAviso = valorGravadoDoAviso;

  /**
   * Troca de formulário: o foco vai ao título dele e a área de aviso ao leitor de tela anuncia a
   * posição.
   */
  protected escolherFormulario(indice: number): void {
    const formularios = this.formularios();
    const destino = formularios[indice];
    if (destino === undefined) return;
    this.preenchimento.irAoFormulario(destino.codigo, () => this.focarOTitulo(destino.codigo));
    this.anuncio.dizer(`Formulário ${indice + 1} de ${formularios.length}: ${destino.titulo}.`);
  }

  private focarOTitulo(codigo: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(`#inscricao-${codigo}-formulario`)?.focus();
  }

  protected salvar(): void {
    if (this.preenchimento.pronto()) this.gravacao.salvar(this.preenchimento);
  }

  /** Só sai do formulário depois que o servidor confirma a gravação do rascunho. */
  protected salvarESair(): void {
    if (!this.preenchimento.pronto() || this.gravacao.bloqueada()) return;
    this.gravacao.salvar(this.preenchimento, () => {
      void this.router.navigate(['/inscricao'], { state: { rascunhoSalvo: true } });
    });
  }

  protected irAPendencia(pendencia: PendenciaDoFormulario): void {
    this.preenchimento.irAoFormulario(pendencia.formularioCodigo, (i) =>
      i.conferencia.irAPendencia(pendencia.chave, pendencia),
    );
  }

  protected enviar(): void {
    if (this.gravacao.bloqueada() || !this.preenchimento.pronto()) return;
    this.tentouEnviar.set(true);
    if (this.escolha.semCurso() || this.escolha.faltaLista()) return this.recusarCursoAusente();
    if (this.faltaCorrigir() || this.preenchimento.aguardaVerificacaoDosDocumentos()) {
      this.preenchimento.irAPrimeiraPendencia();
      return;
    }
    this.gravacao.enviar(this.preenchimento);
  }

  /** O campo só existe depois de o passo aparecer: a escolha do foco espera por ele. */
  private irAoCampoRecusado(primeiraRecusada: boolean): void {
    this.irAoPassoDoCurso(() => this.cursoDaTela()?.campoRecusado(primeiraRecusada) ?? null);
  }

  /** O passo do curso é do primeiro formulário. */
  private irAoPassoDoCurso(foco: () => HTMLElement | null): void {
    const primeiro = this.leitura.formularios()[0]?.formulario.codigo;
    if (primeiro === undefined) return;
    this.preenchimento.irAoFormulario(primeiro, (formulario) =>
      formulario.navegacao.irAoPasso(PASSO_DO_CURSO, foco, true),
    );
  }
}
