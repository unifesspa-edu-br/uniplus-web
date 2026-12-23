import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import type { IdentificacaoDoFormularioDaConvocacao } from '@uniplus/shared-data/selecao';
import {
  type DocumentoExigido,
  type ErroDoServidor,
  FormularioDoCandidatoComponent,
} from '@uniplus/shared-inscricao/formulario';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  DadoDirective,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListaDeDadosComponent,
  PageHeaderComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { codigoComNome, conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';

import { AcoesDaInscricaoComponent } from '../formulario/acoes-da-inscricao.component';
import { ConfirmacaoDeSaidaComponent } from '../formulario/confirmacao-de-saida.component';
import { formularioAlterado } from '../formulario/edicoes-nao-salvas';
import { codigoDoCampoDoAviso } from '../formulario/orientacao-do-aviso-de-edicao';
import { PendenciasDaInscricaoComponent } from '../formulario/pendencias-da-inscricao.component';
import { respostasFixasDaConta } from '../formulario/respostas-da-conta';
import type { AvisoDeEdicao } from '../formulario/tipos-das-edicoes-nao-salvas';
import { AvisosDoConflitoComponent } from './avisos-do-conflito.component';
import { DiaDaConvocacao } from './dia-da-convocacao';
import { GravacaoDoRascunho } from './gravacao-do-rascunho';
import { LeituraDaConvocacao } from './leitura-da-convocacao';
import { type RascunhoNaTela, rascunhoNaTela } from './rascunho-na-tela';
import {
  recusasJuntoDasRespostas,
  recusasNoFormulario,
  resumoDasRecusas,
} from './recusa-do-rascunho';

/**
 * Um formulário que a convocação pede, como a habilitação: o curso e a modalidade da convocação, em que
 * ponto está o prazo de envio e, com o prazo aberto, o formulário com o que a pessoa já respondeu. O que
 * ela digita fica só na memória da página até ser salvo como rascunho.
 */
@Component({
  selector: 'ptl-formulario-da-convocacao-page',
  standalone: true,
  imports: [
    AcoesDaInscricaoComponent,
    AlertComponent,
    AvisosDoConflitoComponent,
    ConfirmacaoDeSaidaComponent,
    DadoDirective,
    FalhaDeLeituraComponent,
    FormularioDoCandidatoComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    PageHeaderComponent,
    PendenciasDaInscricaoComponent,
    RegiaoDeAvisoComponent,
    RouterLink,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [LeituraDaConvocacao, GravacaoDoRascunho, DiaDaConvocacao],
  templateUrl: './formulario-da-convocacao.page.html',
  styleUrl: './formulario-da-convocacao.page.css',
})
export class FormularioDaConvocacaoPage {
  private readonly usuario = inject(UserContextService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cabecalho = viewChild.required(PageHeaderComponent);
  protected readonly naTela = viewChild(FormularioDoCandidatoComponent);
  private readonly saida = viewChild.required(ConfirmacaoDeSaidaComponent);
  private readonly resultado = viewChild<ElementRef<HTMLElement>>('resultado');
  protected readonly leitura = inject(LeituraDaConvocacao);
  protected readonly gravacao = inject(GravacaoDoRascunho);
  protected readonly dia = inject(DiaDaConvocacao);
  protected readonly anuncio = new AnunciadorAoLeitorDeTela();

  readonly processoId = input.required<string>();
  readonly convocacaoId = input.required<string>();
  /** O código do formulário na convocação. */
  readonly codigo = input.required<string>();

  private readonly pedido = computed<IdentificacaoDoFormularioDaConvocacao>(() => ({
    processoSeletivoId: this.processoId(),
    convocacaoId: this.convocacaoId(),
    formularioCodigo: this.codigo(),
  }));

  protected readonly acompanhamento = acompanharLeitura({
    falha: computed(() => {
      const estado = this.leitura.estado();
      return estado.tipo === 'falha' ? estado.mensagem : null;
    }),
    pendente: computed(() => this.leitura.estado().tipo === 'carregando'),
    recusada: computed(() => this.leitura.estado().tipo === 'inexistente'),
    recarregar: () => this.leitura.abrir(this.pedido()),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });

  protected readonly respostasFixas = computed(() =>
    respostasFixasDaConta(
      this.usuario.user(),
      this.leitura.carregada()?.formulario.formulario ?? null,
    ),
  );
  protected readonly modalidade = computed(() => {
    const convocacao = this.leitura.carregada()?.convocacao;
    return convocacao ? codigoComNome(convocacao.modalidadeCodigo, convocacao.modalidadeNome) : '';
  });

  private readonly rascunho = computed<RascunhoNaTela | null>(() => {
    const carga = this.leitura.carregada();
    const formulario = this.naTela();
    if (!carga || !formulario) return null;
    const preenchimento = {
      simulacao: formulario.simulacao(),
      termosAceitos: formulario.termosAceitos(),
    };
    return rascunhoNaTela(carga.gravado, preenchimento, this.respostasFixas());
  });
  protected readonly alterado = computed(() => {
    const rascunho = this.rascunho();
    return rascunho !== null && formularioAlterado(rascunho.edicao);
  });

  private readonly recusas = computed(() => {
    const recusa = this.gravacao.recusa();
    const carga = this.leitura.carregada();
    const rascunho = this.rascunho();
    if (!recusa || !carga || !rascunho) return [];
    return recusasNoFormulario(recusa, carga.formulario.formulario, rascunho.simulacao);
  });
  /** Só muda quando o conteúdo muda: o formulário trata uma lista nova como outra recusa. */
  protected readonly recusasDasRespostas = computed<readonly ErroDoServidor[]>(
    () => recusasJuntoDasRespostas(this.recusas()),
    { equal: conteudoIgualSemOrdemDeChaves },
  );
  protected readonly resumoDasRecusas = computed(() =>
    resumoDasRecusas(this.recusas(), this.naTela()?.errosVigentes() ?? []),
  );

  private readonly anuncioDaSituacao = computed(() => {
    const situacao = this.leitura.carregada()?.situacao;
    return situacao ? `${situacao.titulo}. ${situacao.texto}` : null;
  });

  protected readonly DOCUMENTOS_FORA_DA_PAGINA: readonly DocumentoExigido[] = [];
  /** Com ela o formulário marca as recusas sem levar o foco a um campo: ele vai ao resumo. */
  protected readonly FOCO_NO_RESUMO = 'resumo-das-recusas';

  constructor() {
    this.abrirOFormularioDoEndereco();
    this.anunciarASituacao();
    this.focarOResultado();
  }

  confirmarSaida(): boolean | Promise<boolean> {
    return !this.alterado() || this.saida().confirmar();
  }

  protected salvar(depoisDeSalvar?: () => void): void {
    const rascunho = this.rascunho();
    if (rascunho) this.gravacao.salvar(rascunho, depoisDeSalvar);
  }

  protected salvarESair(): void {
    this.salvar(() => {
      void this.router.navigate(['/inscricao'], { state: { rascunhoSalvo: true } });
    });
  }

  protected irAoAviso(aviso: AvisoDeEdicao): void {
    const navegacao = this.naTela()?.navegacao;
    if (aviso.ocorrenciaRemovida) navegacao?.irAoInicioDoGrupo(aviso.codigo);
    else navegacao?.irAoCampo(this.campoDoAviso(aviso));
  }

  private campoDoAviso(aviso: AvisoDeEdicao): string {
    if (!aviso.ocorrenciaId) return codigoDoCampoDoAviso(aviso, this.leitura.formularios());
    return [aviso.codigo, aviso.ocorrenciaId, aviso.campoDoGrupo].filter(Boolean).join('.');
  }

  /** O roteador reaproveita a página ao ir de uma convocação para outra: cada endereço abre de novo. */
  private abrirOFormularioDoEndereco(): void {
    effect(() => {
      const pedido = this.pedido();
      untracked(() => {
        this.gravacao.recomecar();
        this.leitura.abrir(pedido);
      });
      afterNextRender(() => this.cabecalho().focar(), { injector: this.injector });
    });
  }

  private anunciarASituacao(): void {
    effect(() => {
      const texto = this.anuncioDaSituacao();
      if (texto !== null) untracked(() => this.anuncio.dizer(texto));
    });
  }

  private focarOResultado(): void {
    effect(() => {
      if (this.gravacao.recusa() === null && this.gravacao.conflito() === null) return;
      const focar = (): void => this.resultado()?.nativeElement.focus();
      afterNextRender(focar, { injector: this.injector });
    });
  }
}
