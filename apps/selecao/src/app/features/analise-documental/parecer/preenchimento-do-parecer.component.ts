import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import { SOMENTE_AS_MENSAGENS_DA_API } from '@uniplus/shared-ui/components';

import type { ResultadoDoEnvio } from '../../comum-das-bancas/envio-conferido';
import { AssumirCadastroComponent } from '../cadastro/assumir-cadastro.component';
import { DocumentosDoCadastroPipe } from '../cadastro/documentos-do-cadastro.pipe';
import { LeituraDoCadastro, type AcaoConcluida } from '../cadastro/leitura-do-cadastro';
import {
  providenciaDaRecusa,
  retiradaPelaRecusaDoAto,
  type ProvidenciaDaRecusa,
} from '../cadastro/providencia-da-recusa';
import { tituloDoRegistro } from '../cadastro/titulo-do-registro';
import { rotaDaVotacao } from '../rota-da-analise-documental';
import { aceiteSegundoARecusa } from './aceite-do-cadastro';
import { AvisoDoParecerVigenteComponent } from './aviso-do-parecer-vigente.component';
import {
  EnvioDoParecer,
  PARECER_REGISTRADO,
  PARECER_REGISTRADO_SEM_AS_MUDANCAS,
  PARECER_SEM_ACESSO,
} from './envio-do-parecer';
import { EstadoDoParecer } from './estado-do-parecer';
import { FormularioDoParecerComponent } from './formulario-do-parecer.component';
import { MotivosSemParecerComponent, motivosSemParecer } from './motivos-sem-parecer.component';
import { preencheOParecer } from './preenche-o-parecer';
import { TextoNaoRegistradoComponent } from './texto-nao-registrado.component';

const NAO_REGISTRADO = 'O parecer não foi registrado';

/**
 * A área de ação do cadastro na análise documental: o parecer de quem está com ele, ou por que não
 * há formulário e, se couber, «Assumir».
 */
@Component({
  selector: 'sel-preenchimento-do-parecer',
  standalone: true,
  imports: [
    AssumirCadastroComponent,
    AvisoDoParecerVigenteComponent,
    DocumentosDoCadastroPipe,
    FormularioDoParecerComponent,
    MotivosSemParecerComponent,
    TextoNaoRegistradoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'form-grid form-grid--1col' },
  template: `
    @if (leitura.emTela(); as emTela) {
      @if (leitura.cadastro(); as cadastro) {
        <h2 #titulo tabindex="-1" data-titulo-do-parecer>Parecer</h2>
        @if (!preenche()) {
          <sel-motivos-sem-parecer [motivos]="motivos()" [rotaDaVotacao]="paginaNaVotacao()" />
        }
      }
      <!-- Fora das condições do cadastro lido: a recusa não se perde quando ele muda. -->
      <sel-assumir-cadastro [aberto]="emTela" [cadastro]="leitura.cadastro()" />
      @if (leitura.cadastro(); as cadastro) {
        @if (preenche()) {
          @if (cadastro.parecerVigente) {
            <sel-aviso-do-parecer-vigente
              [cadastro]="cadastro"
              [documentos]="cadastro | selDocumentosDoCadastro"
            />
          }
          <sel-formulario-do-parecer
            [cadastro]="cadastro"
            [arquivosDe]="emTela"
            [etag]="leitura.etag()"
            [carregando]="leitura.carregando()"
            [envio]="envio"
          />
        } @else {
          <sel-texto-nao-registrado
            [textos]="estado.textos()"
            [textoDoAceite]="estado.textoDoAceite()"
            [semDesfecho]="envio.podeTerSidoRegistrado()"
          />
        }
      }
    }
  `,
})
export class PreenchimentoDoParecerComponent {
  protected readonly envio = inject(EnvioDoParecer).envio;
  protected readonly estado = inject(EstadoDoParecer);
  protected readonly leitura = inject(LeituraDoCadastro);

  private readonly injector = inject(Injector);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  /** A ação que já levou o foco ao parecer: a releitura seguinte não o move de novo. */
  private focada: AcaoConcluida | null = null;

  readonly preenche = computed(() => preencheOParecer(this.leitura.cadastro()));
  protected readonly motivos = computed(() => {
    const cadastro = this.leitura.cadastro();
    return !cadastro || this.preenche() ? [] : motivosSemParecer(cadastro);
  });
  /** Os motivos como a página os anuncia ao leitor de tela. */
  readonly motivosAnunciados = computed(() => this.motivos().join(' '));
  protected readonly paginaNaVotacao = computed(() => this.paginaDoCadastroNaVotacao());

  constructor() {
    this.focarDepoisDeAssumir();
    this.envio.acompanhar((resultado) => this.reagir(resultado));
    inject(DestroyRef).onDestroy(() => this.envio.descartar());
    effect(() => {
      this.leitura.emTela();
      untracked(() => this.recomecar());
    });
    effect(() => {
      const cadastro = this.leitura.cadastro();
      if (cadastro) untracked(() => this.estado.sincronizar(cadastro));
    });
  }

  /** Depois de «Assumir», o foco vai para o título quando o cadastro termina de ser relido. */
  private focarDepoisDeAssumir(): void {
    effect(() => {
      const acao = this.leitura.acaoConcluida();
      // Sem o cadastro relido ainda não há título: a ação espera a leitura que der certo.
      const relido = !this.leitura.carregando() && !!this.leitura.cadastro();
      if (acao?.foco !== 'parecer' || !relido) return;
      untracked(() => this.focarOTitulo(acao));
    });
  }

  private focarOTitulo(acao: AcaoConcluida): void {
    if (this.focada === acao) return;
    this.focada = acao;
    afterNextRender(
      () => {
        // O botão acionado saiu da tela; quem já foi para outro controle continua onde está.
        if (document.activeElement === document.body) this.titulo()?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  /** Só a banca que decide por votação não recebe os motivos, e o voto dela fica em outra página. */
  private paginaDoCadastroNaVotacao(): readonly string[] | null {
    const emTela = this.leitura.emTela();
    if (!emTela || this.leitura.cadastro()?.impedimentosDoParecer) return null;
    return [...rotaDaVotacao(emTela.local), emTela.avaliacaoId];
  }

  /** O acesso ao cadastro terminou: o que foi lido não fica guardado. */
  descartarOsDados(): void {
    this.estado.descartarOsDados(this.envio.podeTerSidoRegistrado());
    this.envio.encerrarAcesso();
  }

  private reagir(resultado: ResultadoDoEnvio): void {
    // O que vem de uma consulta atualiza o registrado, e não o que a pessoa preencheu.
    if (resultado !== 'aceito' && resultado !== 'recusado') this.estado.conservarOsCampos();
    if (resultado === 'aceito') this.confirmarRegistro('Parecer registrado.');
    else if (resultado === 'registrado') this.confirmarPelaConsulta();
    else if (resultado === 'recusado') this.reagirARecusa();
    else if (resultado === 'nao-registrado') this.atualizarSemRegistro();
    else if (resultado === 'diferente') this.leitura.reler();
    else if (resultado === 'sem-acesso') this.leitura.informarNaRetirada(PARECER_SEM_ACESSO);
  }

  /** O que a pessoa mudou entre o envio e a consulta não foi registrado, e o aviso diz isso. */
  private confirmarPelaConsulta(): void {
    if (this.leitura.retirada()) {
      this.leitura.informarNaRetirada(PARECER_REGISTRADO);
      return;
    }
    const mudou = this.estado.alteradoDesdeOEnvio();
    this.leitura.concluirAcao(mudou ? PARECER_REGISTRADO_SEM_AS_MUDANCAS : PARECER_REGISTRADO);
  }

  /** Depois da retirada, nada se lê de novo: fica só a notícia do registro. */
  private confirmarRegistro(aviso: string): void {
    if (this.leitura.retirada()) {
      this.leitura.informarNaRetirada(PARECER_REGISTRADO);
      return;
    }
    this.estado.confirmarRegistro();
    this.leitura.concluirAcao(aviso);
  }

  private reagirARecusa(): void {
    const providencia = this.responderARecusa();
    if (providencia === 'retirar') this.retirar();
    else if (providencia === 'conferir') this.conferirAcesso();
    else if (providencia === 'reler') this.leitura.reler();
  }

  /** A consulta mostrou que não há parecer novo: a tela passa a mostrar o que vale. */
  private atualizarSemRegistro(): void {
    if (this.responderARecusa() === 'retirar') this.retirar();
    else this.leitura.reler();
  }

  private responderARecusa(): ProvidenciaDaRecusa {
    const problema = this.envio.recusa()?.problema;
    const enviado = this.envio.enviado()?.pedido;
    if (enviado) this.estado.responderOAceite(enviado, aceiteSegundoARecusa(problema));
    return problema ? providenciaDaRecusa(problema) : 'nenhuma';
  }

  /** Tira os dados da tela e conserva o digitado, com o motivo da retirada. */
  private retirar(): void {
    const problema = this.envio.recusa()?.problema;
    if (!problema) return;
    this.leitura.retirar(
      retiradaPelaRecusaDoAto(problema, this.tituloDaRecusa(), SOMENTE_AS_MENSAGENS_DA_API),
    );
  }

  private conferirAcesso(): void {
    void this.leitura.conferirAcesso(this.tituloDaRecusa());
  }

  private tituloDaRecusa(): string {
    return tituloDoRegistro(this.envio.podeTerSidoRegistrado(), NAO_REGISTRADO);
  }

  private recomecar(): void {
    this.estado.limpar();
    this.envio.descartar();
  }
}
