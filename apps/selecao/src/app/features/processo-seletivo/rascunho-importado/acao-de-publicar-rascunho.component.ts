import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  RascunhosDeProcessosSeletivosApi,
  type PublicarProcessoSeletivoRequest,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  problemaInesperado,
  tituloDaFalhaParaExibir,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import type { ConfirmacaoDeGravacao } from '../wizard/passo-do-wizard';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { confirmacaoDaPublicacao } from '../wizard/passos/revisao/confirmacao-da-publicacao';
import { DialogoDeConfirmacaoDaPublicacaoComponent } from '../wizard/passos/revisao/dialogo-de-confirmacao-da-publicacao.component';
import { ProntidaoDaPublicacao } from '../wizard/passos/revisao/prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../wizard/passos/revisao/servicos/conferencia-da-publicacao.service';
import {
  PUBLICACAO_NAO_CONFIRMADA,
  PublicacaoDoProcesso,
} from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../wizard/shared/motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import {
  LinkDoProcessoJaCriadoComponent,
  processoJaCriado,
} from './link-do-processo-ja-criado.component';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import {
  ID_DO_MOTIVO_DA_PUBLICACAO,
  IDS_DO_MOTIVO_DA_PUBLICACAO,
} from './motivo-da-publicacao-impedida';

@Component({
  selector: 'sel-acao-de-publicar-rascunho',
  imports: [
    DialogoDeConfirmacaoDaPublicacaoComponent,
    LinkDoProcessoJaCriadoComponent,
    FalhaDaApiComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  templateUrl: './acao-de-publicar-rascunho.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AcaoDePublicarRascunhoComponent {
  protected readonly processoJaCriado = processoJaCriado;
  readonly motivoDoImpedimento = input<string | null>(null);
  protected readonly idsDoMotivoDaPublicacao = IDS_DO_MOTIVO_DA_PUBLICACAO;
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly operacoes = inject(OperacoesDePublicacaoDoRascunho);
  private readonly conferencia = inject(ConferenciaDaPublicacao);
  private readonly publicacao = inject(PublicacaoDoProcesso);
  private readonly prontidao = inject(ProntidaoDaPublicacao);
  private readonly catalogo = inject(CatalogoDeFases);
  private readonly router = inject(Router);
  private readonly elemento: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly rascunhos = inject(RascunhosDeProcessosSeletivosApi);
  private readonly leitura = inject(RascunhoAbertoService);
  private readonly cadastro = inject(CadastroInicial);
  protected readonly publicacaoImpedida = computed(() => this.motivoDoImpedimento() !== null);
  protected readonly verificando = signal(false);
  protected readonly emAndamento = computed(() => this.verificando() || this.store.salvando());
  // A publicação confirmada segue em curso enquanto a resposta é aceita e a página ainda navega.
  protected readonly publicacaoEmCurso = computed(
    () => this.store.salvando() || this.operacoes.aguardaConfirmacao(),
  );
  protected readonly motivoEmAndamento = computed(
    () => this.emAndamento() || this.motivoDoImpedimento() === ID_DO_MOTIVO_DA_PUBLICACAO,
  );
  protected readonly idDoMotivoDaPublicacao = ID_DO_MOTIVO_DA_PUBLICACAO;
  protected readonly textoDaAcaoEmAndamento = TEXTO_DA_ACAO_EM_ANDAMENTO;
  protected readonly rascunhoAindaExiste = signal(false);
  protected readonly falhaDaVerificacao = signal(false);
  protected readonly problemaDaVerificacao = signal<ProblemDetails | null>(null);
  protected readonly mensagens = signal<readonly string[]>([]);
  protected readonly confirmacao = signal<ConfirmacaoDeGravacao | null>(null);

  protected problemaParaExibicao(problema: ProblemDetails): ProblemDetails {
    return this.operacoes.envio().tipo === 'recusada' ? { ...problema, errors: [] } : problema;
  }

  protected pedirConfirmacao(): void {
    if (this.publicacaoImpedida()) return;
    const resultado = this.conferencia.validar();
    if (!resultado.valid) {
      this.mostrarMensagens(resultado.messages ?? []);
      return;
    }
    this.mensagens.set([]);
    this.confirmacao.set(this.resumoDaPublicacao());
  }

  private resumoDaPublicacao(): ConfirmacaoDeGravacao {
    return confirmacaoDaPublicacao(
      this.store.draft(),
      this.prontidao.tiposAto(),
      this.catalogo.fasePorId(),
    );
  }

  protected cancelar(): void {
    if (!this.publicacaoEmCurso()) this.confirmacao.set(null);
  }

  protected async confirmar(): Promise<void> {
    if (!this.confirmacao() || this.publicacaoImpedida()) return;
    try {
      await this.publicar();
    } finally {
      this.confirmacao.set(null);
    }
  }

  protected async repetirPublicacao(): Promise<void> {
    const envio = this.operacoes.envio();
    if (envio.tipo !== 'sem-resposta' || this.emAndamento()) return;
    await this.publicar(envio.pedido);
  }

  private async publicar(pedido?: PublicarProcessoSeletivoRequest): Promise<void> {
    const geracao = this.store.geracao();
    const resultado = await this.publicacao.persistir(pedido);
    if (geracao !== this.store.geracao()) return;
    const problema = this.operacoes.problemaDaPublicacao();
    if (!resultado.valid && !this.publicacao.jaPublicado()) {
      this.mostrarMensagens(this.mensagensDaPublicacao(resultado.messages ?? [], problema));
    } else await this.router.navigate(['/processo-seletivo', this.store.processoSeletivoId()]);
  }

  private mensagensDaPublicacao(
    mensagens: readonly string[],
    problema: ProblemDetails | null,
  ): readonly string[] {
    return mensagens.filter(
      (mensagem) =>
        (!problema || mensagem !== tituloDaFalhaParaExibir(problema)) &&
        !(this.operacoes.envio().tipo === 'aceita' && mensagem === PUBLICACAO_NAO_CONFIRMADA),
    );
  }

  protected async verificarPublicacao(): Promise<void> {
    const id = this.store.processoSeletivoId();
    if (!id || this.emAndamento()) return;
    const geracao = this.store.geracao();
    this.iniciarVerificacao();
    try {
      await this.relerRascunho(id, geracao);
    } catch {
      if (this.store.geracao() === geracao) this.falhaDaVerificacao.set(true);
    } finally {
      if (this.store.geracao() === geracao) this.verificando.set(false);
    }
  }

  private iniciarVerificacao(): void {
    this.verificando.set(true);
    this.falhaDaVerificacao.set(false);
    this.rascunhoAindaExiste.set(false);
    this.problemaDaVerificacao.set(null);
  }

  private async relerRascunho(id: string, geracao: number): Promise<void> {
    const resultado = await firstValueFrom(this.rascunhos.obter(id));
    if (this.store.geracao() !== geracao) return;
    if (resultado.ok) this.aplicarReleitura(resultado.headers.get('ETag'));
    else if (resultado.status === 404) await this.verificarProcesso(id, geracao);
    else this.problemaDaVerificacao.set(resultado.problem);
  }

  private aplicarReleitura(etag: string | null): void {
    if (!etag) {
      this.problemaDaVerificacao.set(problemaInesperado(200));
      return;
    }
    this.leitura.conferirRevisao(etag);
    this.rascunhoAindaExiste.set(!this.leitura.revisaoDivergente());
  }

  private async verificarProcesso(id: string, geracao: number): Promise<void> {
    const resultado = await this.cadastro.obterDetalhe(id);
    if (this.store.geracao() !== geracao) return;
    if (
      resultado.ok &&
      resultado.data.situacao.codigo === SituacaoDoProcessoSeletivoCodigo.PUBLICADO
    ) {
      this.store.hidratar(resultado.data);
      await this.router.navigate(['/processo-seletivo', id]);
    } else if (!resultado.ok) this.problemaDaVerificacao.set(resultado.problem);
    else this.falhaDaVerificacao.set(true);
  }

  private mostrarMensagens(mensagens: readonly string[]): void {
    this.mensagens.set(mensagens);
    setTimeout(() =>
      this.elemento.nativeElement.querySelector<HTMLElement>('#pendencias-da-publicacao')?.focus(),
    );
  }
}
