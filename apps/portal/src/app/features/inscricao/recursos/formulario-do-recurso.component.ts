import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { DecisaoContestadaDto } from '@uniplus/shared-data/selecao';
import { FormularioDoCandidatoComponent } from '@uniplus/shared-inscricao/formulario';
import { AlertComponent, IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import { DiaCorrente } from '../dia-corrente';
import { caminhoDaVersao } from './caminhos-do-recurso';
import type { PreenchimentoDoRecurso } from './corpo-do-recurso';
import { DecisoesDoRecursoComponent } from './decisoes-do-recurso.component';
import { EnvioDoRecurso } from './envio-do-recurso';
import { LeituraDoRecurso } from './leitura-do-recurso';
import { OrientacaoDaSessaoEncerradaComponent } from './orientacao-da-sessao-encerrada.component';
import { mudouDesdeAPartida } from './partida-do-recurso';
import { textoDoEnvioRecebido } from './textos-do-envio-do-recurso';

const ID_DO_ANDAMENTO = 'recurso-andamento';
const ID_DO_AVISO = 'recurso-aviso-do-envio';

/**
 * O recurso a apresentar ou a alterar: as decisões, o formulário e o envio. O que a pessoa escreve só
 * existe aqui, em memória. Continua na tela quando o prazo termina ou a sessão acaba, para ser copiado.
 */
@Component({
  selector: 'ptl-formulario-do-recurso',
  imports: [
    AlertComponent,
    DecisoesDoRecursoComponent,
    FormularioDoCandidatoComponent,
    IndisponivelPeloMotivoDirective,
    OrientacaoDaSessaoEncerradaComponent,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-do-recurso.component.html',
  styleUrl: './formulario-do-recurso.component.css',
})
export class FormularioDoRecursoComponent {
  private readonly injector = inject(Injector);
  protected readonly leitura = inject(LeituraDoRecurso);
  protected readonly envio = inject(EnvioDoRecurso);
  private readonly formulario = viewChild(FormularioDoCandidatoComponent);
  private readonly encerramento = viewChild<ElementRef<HTMLElement>>('encerramento');
  private readonly tituloDoEnvio = viewChild<ElementRef<HTMLElement>>('tituloDoEnvio');

  protected readonly dia = new DiaCorrente({
    fuso: () => this.leitura.partida()?.formulario.formulario.pressupostos.fusoDoEnvio ?? null,
    carga: this.leitura.partida,
  });
  protected readonly semDocumentos =
    'Esta página ainda não recebe arquivos. Se o edital pedir documento para o recurso, siga a orientação dele.';
  protected readonly SEM_LISTA_DE_DOCUMENTOS = [];
  protected readonly ID_DO_ANDAMENTO = ID_DO_ANDAMENTO;
  protected readonly ID_DO_AVISO = ID_DO_AVISO;
  protected readonly textoDoEnvioRecebido = textoDoEnvioRecebido;

  protected readonly marcadas = linkedSignal<readonly DecisaoContestadaDto[]>(
    () => this.leitura.partida()?.decisoesMarcadas ?? [],
  );
  protected readonly enviando = computed(() => this.envio.operacao() === 'enviando');
  protected readonly naUltimaSecao = computed(() => this.formulario()?.naUltimaSecao() ?? false);
  /** Com a decisão recusada, o foco vai a ela, que vem antes; o formulário não o leva ao campo. */
  protected readonly recusaForaDoFormulario = computed(() =>
    this.envio.recusasDasDecisoes().length > 0 ? 'decisoes' : null,
  );
  protected readonly textoDoBotao = computed(() => {
    if (this.enviando()) return 'Enviando…';
    return this.leitura.modo() === 'alterar' ? 'Enviar alteração' : 'Enviar recurso';
  });
  /** O texto que explica por que o botão não pode ser usado: o andamento ou o aviso já na tela. */
  protected readonly idDoMotivo = computed(() => {
    if (this.envio.operacao() !== null) return ID_DO_ANDAMENTO;
    return this.envio.motivoDaIndisponibilidade() === null ? null : ID_DO_AVISO;
  });
  private readonly preenchimento = computed<PreenchimentoDoRecurso | null>(() => {
    const formulario = this.formulario();
    return formulario
      ? {
          simulacao: formulario.simulacao(),
          termosAceitos: formulario.termosAceitos(),
          decisoesMarcadas: this.marcadas(),
        }
      : null;
  });
  /** Há na tela o que a pessoa perderia ao sair. */
  readonly temConteudoNaoEnviado = computed(() => {
    const partida = this.leitura.partida();
    const naTela = this.preenchimento();
    if (partida === null || naTela === null || this.envio.recebido() !== null) return false;
    return mudouDesdeAPartida(partida, naTela);
  });

  constructor() {
    effect(() => {
      if (this.envio.aviso()?.tipo !== 'encerrado') return;
      afterNextRender(() => this.encerramento()?.nativeElement.focus(), {
        injector: this.injector,
      });
    });
  }

  protected marcar(decisoes: readonly DecisaoContestadaDto[]): void {
    this.marcadas.set(decisoes);
    this.envio.esquecerRecusasDasDecisoes();
  }

  protected enviar(): void {
    const formulario = this.formulario();
    if (this.envio.motivoDaIndisponibilidade() !== null || !formulario) return;
    if (formulario.conferencia.concluirTodas() > 0)
      return formulario.conferencia.irAPrimeiraPendencia();
    const preenchimento = this.preenchimento();
    if (preenchimento) void this.envio.enviar(preenchimento);
  }

  /** O botão some durante a conferência: o foco vai antes ao título da parte, que não sai da tela. */
  protected tentarConferirDeNovo(): void {
    this.tituloDoEnvio()?.nativeElement.focus();
    void this.envio.tentarConferirDeNovo();
  }

  protected caminhoDaVersao(versao: number) {
    const identificacao = this.leitura.identificacao();
    return identificacao && caminhoDaVersao(identificacao, versao);
  }
}
