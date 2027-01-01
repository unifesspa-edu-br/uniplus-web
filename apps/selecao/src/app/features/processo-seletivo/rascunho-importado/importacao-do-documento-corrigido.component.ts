import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  DestroyRef,
  computed,
  effect,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  comRecusaDePermissaoTratadaNaChamada,
  ehPedidoNaoEnviado,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { CODIGO_ESPERA_ESGOTADA } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  RascunhosDeProcessosSeletivosApi,
  type RascunhoSubstituidoResponse,
} from '@uniplus/shared-data/selecao';
import { EscolhaDeDocumentoComponent } from '../importacao-de-documento/escolha-de-documento.component';
import { RecusaDoDocumentoEnviadoComponent } from '../recusas-do-documento/recusa-do-documento-enviado.component';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { gravarNoPasso, respostaFoiDescartada } from '../wizard/shared/gravacao/gravacao-no-passo';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { AcoesDaRecusaNoRascunhoComponent } from './acoes-da-recusa-no-rascunho.component';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { ItensDoDiagnosticoComponent } from './itens-do-diagnostico.component';
import { motivoDaIndisponibilidade, outraAcaoEmAndamento } from './outra-acao-em-andamento';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

const IDENTIFICADOR_DA_DESCRICAO = 'descricao-da-importacao-corrigida';
const IDENTIFICADOR_DO_AVISO = 'importacao-corrigida-outra-acao';

type EstadoDaImportacaoCorrigida =
  | { tipo: 'parado' | 'enviando' | 'relendo' }
  | { tipo: 'retido'; aviso: string }
  | { tipo: 'arquivoRecusado'; mensagem: string }
  | { tipo: 'recusado'; problema: ProblemDetails }
  | {
      tipo: 'corrigido' | 'corrigidoSemReleitura';
      diagnosticos: RascunhoSubstituidoResponse['diagnosticos'];
    };

function recusaPermiteReenviarOMesmoArquivo(problema: ProblemDetails): boolean {
  return (
    ehPedidoNaoEnviado(problema) ||
    problema.status === 0 ||
    problema.status === 412 ||
    problema.status === 428 ||
    (problema.status ?? 0) >= 500
  );
}

@Component({
  selector: 'sel-importacao-do-documento-corrigido',
  imports: [
    EscolhaDeDocumentoComponent,
    RecusaDoDocumentoEnviadoComponent,
    AcoesDaRecusaNoRascunhoComponent,
    ItensDoDiagnosticoComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  templateUrl: './importacao-do-documento-corrigido.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportacaoDoDocumentoCorrigidoComponent {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly leitura = inject(RascunhoAbertoService);
  private readonly operacoes = inject(OperacoesDePublicacaoDoRascunho);
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private readonly notificacao = inject(NotificationService);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('tituloResultado');
  protected readonly documentoGuardado = inject(DocumentoCorrigidoGuardado);
  readonly recarregar = output<void>();
  readonly corrigido = output<void>();
  protected readonly estado = signal<EstadoDaImportacaoCorrigida>(
    this.documentoGuardado.texto() === null
      ? { tipo: 'parado' }
      : { tipo: 'retido', aviso: 'O arquivo escolhido continua guardado.' },
  );
  protected readonly id = this.store.processoSeletivoId;
  private readonly outraAcao = outraAcaoEmAndamento(
    this.store,
    this.leitura,
    this.operacoes,
    this.documentoGuardado,
  );
  protected readonly indisponivel = computed(
    () => this.outraAcao() || this.estado().tipo === 'enviando',
  );
  protected readonly identificadorDaDescricao = IDENTIFICADOR_DA_DESCRICAO;
  protected readonly identificadorDoAviso = IDENTIFICADOR_DO_AVISO;
  protected readonly motivo = motivoDaIndisponibilidade(
    this.store,
    this.leitura,
    this.operacoes,
    this.documentoGuardado,
  );
  protected readonly idDoMotivo = computed(() => (this.motivo() ? IDENTIFICADOR_DO_AVISO : null));
  protected readonly descricaoDoBotao = computed(() =>
    idsDeDescricao(IDENTIFICADOR_DA_DESCRICAO, this.idDoMotivo()),
  );

  constructor() {
    effect(() => this.titulo()?.nativeElement.focus());
    inject(DestroyRef).onDestroy(() => this.documentoGuardado.terminarLeitura());
  }

  protected recusarArquivo(mensagem: string): void {
    this.documentoGuardado.terminarLeitura();
    this.documentoGuardado.descartar();
    this.estado.set({ tipo: 'arquivoRecusado', mensagem });
  }

  protected iniciarLeitura(): void {
    this.documentoGuardado.descartar();
    this.documentoGuardado.iniciarLeitura();
  }

  protected receberDocumento(texto: string): void {
    this.documentoGuardado.terminarLeitura();
    this.documentoGuardado.guardar(texto);
    const aviso = this.outraAcao()
      ? 'Outra ação estava em andamento. O arquivo continua guardado; envie quando ela terminar.'
      : 'O arquivo escolhido continua guardado.';
    this.estado.set({ tipo: 'retido', aviso });
    void this.enviar();
  }

  protected descartarArquivo(): void {
    if (this.indisponivel()) return;
    this.documentoGuardado.descartar();
    this.estado.set({ tipo: 'parado' });
  }

  protected async enviar(): Promise<void> {
    if (this.indisponivel()) return;
    const estado = this.leitura.estado();
    const id = this.id();
    const texto = this.documentoGuardado.texto();
    if (estado.tipo !== 'aberto' || !id || texto === null) return;
    this.estado.set({ tipo: 'enviando' });
    const resultado = await this.substituirDocumento(id, texto, estado.etag);
    if (respostaFoiDescartada(resultado)) return;
    if (!resultado.ok) return this.recusar(resultado.problem);
    await this.concluir(id, resultado.data.diagnosticos);
  }

  private substituirDocumento(id: string, texto: string, revisao: string) {
    return gravarNoPasso(this.store, () =>
      firstValueFrom(
        this.api.substituir(id, texto, revisao, comRecusaDePermissaoTratadaNaChamada()),
      ),
    );
  }

  protected deveConferir(problema: ProblemDetails): boolean {
    return (
      (problema.status === 0 || (problema.status ?? 0) >= 500) &&
      problema.code !== CODIGO_ESPERA_ESGOTADA
    );
  }

  private recusar(problema: ProblemDetails): void {
    if (!recusaPermiteReenviarOMesmoArquivo(problema)) this.documentoGuardado.descartar();
    this.leitura.registrarRecusa(problema.status ?? 0);
    this.estado.set({ tipo: 'recusado', problema });
  }

  private async concluir(
    id: string,
    diagnosticos: RascunhoSubstituidoResponse['diagnosticos'],
  ): Promise<void> {
    this.documentoGuardado.descartar();
    this.estado.set({ tipo: 'relendo' });
    const resultado = await this.leitura.atualizar(id);
    this.exibirResultadoDaReleitura(resultado, diagnosticos);
  }

  private exibirResultadoDaReleitura(
    resultado: 'atualizado' | 'falhou' | 'cancelado',
    diagnosticos: RascunhoSubstituidoResponse['diagnosticos'],
  ): void {
    if (resultado === 'cancelado') return;
    if (resultado === 'falhou') {
      this.estado.set({ tipo: 'corrigidoSemReleitura', diagnosticos });
      return;
    }
    this.corrigido.emit();
    this.estado.set({ tipo: 'corrigido', diagnosticos });
    this.notificacao.success('Documento corrigido importado.');
  }
}
