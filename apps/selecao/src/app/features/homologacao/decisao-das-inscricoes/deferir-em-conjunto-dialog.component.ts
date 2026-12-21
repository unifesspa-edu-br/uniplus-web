import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import type { LocalDaDecisao } from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  FalhaDeLeituraComponent,
  SelectComponent,
} from '@uniplus/shared-ui/components';
import { erroDoCampo } from '../../../envio-de-comando/causas-da-recusa';
import { levarOFocoARecusa } from '../../../envio-de-comando/foco-da-recusa';
import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import { bloqueioComMotivo } from '../../processo-seletivo/wizard/shared/bloqueio-com-motivo';
import { MotivoDaIndisponibilidadeComponent } from '../../processo-seletivo/wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { identificadoresDasRazoes } from './razoes-do-parecer';
import {
  razoesDoBotaoEmConjunto,
  razoesDoCampoEmConjunto,
} from './razoes-do-deferimento-em-conjunto';
import {
  TEXTO_CARREGANDO_DOS_MOTIVOS,
  TEXTO_ESCOLHA_O_MOTIVO_PARA_DEFERIR_EM_CONJUNTO,
  TEXTO_PEDIDO_INTERROMPIDO,
} from './textos-da-indisponibilidade-da-decisao';
import { DeferimentoEmConjunto, type EscopoDoDeferimento } from './deferimento-em-conjunto';
import { MotivosDaHomologacao } from './motivos-da-homologacao';
import { textoDaConfirmacao } from './pedido-de-deferimento';
import {
  mudouConfiguracao,
  recusaDaDecisao,
  TEXTO_DA_RESPOSTA_INCERTA_DA_DECISAO,
} from './recusas-da-decisao';

let semente = 0;

@Component({
  selector: 'sel-deferir-em-conjunto-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    FalhaDeLeituraComponent,
    SelectComponent,
    RecusaNoDialogoComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  providers: [MotivosDaHomologacao],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './deferir-em-conjunto-dialog.component.html',
})
export class DeferirEmConjuntoDialogComponent {
  readonly local = input.required<LocalDaDecisao>();
  readonly escopo = input.required<EscopoDoDeferimento>();
  readonly descricaoDoEscopo = input.required<string>();
  readonly quantidade = input.required<number>();
  readonly aberto = model(false);
  readonly decidido = output<number>();
  readonly mudouAConfiguracao = output<void>();
  readonly resultadoFoiPublicado = output<void>();
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private notificadas = 0;
  protected readonly catalogo = inject(MotivosDaHomologacao);
  protected readonly leitura = acompanharLeitura({
    falha: this.catalogo.erro,
    pendente: this.catalogo.carregando,
    recarregar: () => this.catalogo.recarregar(),
    destino: () => document.getElementById(this.idDoCorpo),
  });
  protected readonly servico = inject(DeferimentoEmConjunto);
  protected readonly idDoCorpo = `sel-deferir-conjunto-${++semente}`;
  protected readonly fraseDaOperacao = 'Aguarde o deferimento das inscrições terminar.';
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA_DA_DECISAO;
  protected readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required],
  });
  protected readonly quantidadeAtual = signal<number | null>(null);
  protected readonly repetindo = signal(false);
  protected readonly contagem = computed(() => this.quantidadeAtual() ?? this.quantidade());
  private readonly envioAtual = signal<{ descricao: string; quantidade: number } | null>(null);
  private readonly envioExibido = computed(() =>
    this.servico.incerta() || ['lendo', 'enviando', 'interrompido'].includes(this.servico.etapa())
      ? this.envioAtual()
      : null,
  );
  protected readonly contagemExibida = computed(
    () => this.envioExibido()?.quantidade ?? this.contagem(),
  );
  protected readonly descricaoExibida = computed(
    () => this.envioExibido()?.descricao ?? this.descricaoDoEscopo(),
  );
  protected readonly ocupado = computed(() => ['lendo', 'enviando'].includes(this.servico.etapa()));
  private readonly confirmacaoBloqueada = computed(
    () => this.ocupado() || this.servico.etapa() === 'interrompido' || this.contagem() === 0,
  );
  protected readonly recusa = computed(() => recusaDaDecisao(this.servico.recusa()));
  protected readonly opcoes = computed(() =>
    this.catalogo.favoraveis().map((m) => ({ value: m.id, label: m.descricao })),
  );
  protected readonly confirmacao = computed(() => textoDaConfirmacao(this.contagemExibida()));
  protected readonly identificadores = {
    ...identificadoresDasRazoes(this.idDoCorpo),
    progresso: `${this.idDoCorpo}-progresso`,
    falha: `${this.idDoCorpo}-falha`,
    escolhaOMotivo: `${this.idDoCorpo}-escolha-o-motivo`,
    interrompido: `${this.idDoCorpo}-interrompido`,
  };
  protected readonly textoCarregandoOsMotivos = TEXTO_CARREGANDO_DOS_MOTIVOS;
  protected readonly textoEscolha = TEXTO_ESCOLHA_O_MOTIVO_PARA_DEFERIR_EM_CONJUNTO;
  protected readonly textoInterrompido = TEXTO_PEDIDO_INTERROMPIDO;
  protected readonly semMotivoCadastrado = computed(
    () => !this.catalogo.carregando() && !this.catalogo.erro() && this.opcoes().length === 0,
  );
  private readonly valorDoMotivo = toSignal(this.motivo.valueChanges, {
    initialValue: this.motivo.value,
  });
  private readonly estadoDasRazoes = {
    ocupado: this.ocupado,
    incerta: this.servico.incerta,
    interrompidoSemIncerteza: () =>
      this.servico.etapa() === 'interrompido' && !this.servico.incerta(),
    carregando: this.catalogo.carregando,
    falhaNaLeitura: () => !!this.catalogo.erro() && this.opcoes().length === 0,
    semMotivo: this.semMotivoCadastrado,
    motivoVazio: () =>
      this.servico.etapa() !== 'interrompido' &&
      !this.servico.incerta() &&
      this.contagem() > 0 &&
      !this.valorDoMotivo(),
  };
  private readonly dialogo = viewChild(DialogComponent);
  private readonly idDaOperacao = (): string | null => this.dialogo()?.idDaOperacao ?? null;
  protected readonly bloqueioDoBotao = bloqueioComMotivo(
    razoesDoBotaoEmConjunto(this.estadoDasRazoes, this.identificadores, this.idDaOperacao),
  );
  protected readonly bloqueioDoCampo = bloqueioComMotivo(
    razoesDoCampoEmConjunto(this.estadoDasRazoes, this.identificadores, this.idDaOperacao),
  );

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
      else untracked(() => this.aoFechar());
    });
  }

  protected erroDeMotivo(): string {
    return erroDoCampo(this.recusa(), 'motivoId', '');
  }

  protected async confirmar(): Promise<void> {
    if (this.confirmacaoBloqueada() || this.bloqueioDoBotao.bloqueado()) return;
    const escopo = this.escopo();
    const quantidade = this.quantidadeAtual();
    this.servico.recomecar();
    this.envioAtual.set({ descricao: this.descricaoDoEscopo(), quantidade: this.contagem() });
    await this.servico.executar(
      this.local(),
      this.motivo.value,
      escopo.tipo === 'filtro' && quantidade !== null ? { ...escopo, quantidade } : escopo,
    );
    this.terminar();
  }

  protected async repetir(): Promise<void> {
    if (this.ocupado()) return;
    this.repetindo.set(true);
    try {
      await this.servico.repetir();
    } finally {
      this.repetindo.set(false);
    }
    this.terminar();
  }

  protected fechar(): void {
    if (!this.ocupado()) this.aberto.set(false);
  }

  private terminar(): void {
    if (this.destroyRef.destroyed) return;
    if (this.servico.etapa() === 'interrompido' && mudouConfiguracao(this.servico.recusa())) {
      this.notificarDecididas();
      this.mudouAConfiguracao.emit();
    }
    if (this.servico.etapa() === 'concluido') {
      this.aberto.set(false);
    } else if (this.servico.etapa() === 'contagem-mudou') {
      this.quantidadeAtual.set(this.servico.novaQuantidade());
    } else if (this.servico.recusa()) levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private iniciar(): void {
    if (this.servico.incerta()) return;
    this.notificadas = 0;
    this.servico.recomecar();
    this.envioAtual.set(null);
    this.quantidadeAtual.set(null);
    this.motivo.reset();
    this.catalogo.carregar();
  }

  private aoFechar(): void {
    this.notificarDecididas();
    if (this.servico.resultadoPublicado()) this.resultadoFoiPublicado.emit();
    this.servico.recomecar();
  }

  private notificarDecididas(): void {
    const feitas = this.servico.feitas();
    if (feitas > this.notificadas) {
      this.notificadas = feitas;
      this.decidido.emit(feitas);
    }
  }
}
