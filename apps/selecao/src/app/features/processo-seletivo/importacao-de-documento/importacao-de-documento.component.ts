import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  computed,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AceitesPendentes } from '@uniplus/shared-auth/bootstrap';
import {
  ChaveDeSubstituicao,
  CODIGO_ACEITE_DO_TERMO_PENDENTE,
  comChave,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  RascunhosDeProcessosSeletivosApi,
  type RascunhoCriadoResponse,
} from '@uniplus/shared-data/selecao';
import { RecusaDoDocumentoEnviadoComponent } from '../recusas-do-documento/recusa-do-documento-enviado.component';
import { ItensDoDiagnosticoComponent } from '../rascunho-importado/itens-do-diagnostico.component';
import type { ImportacaoConcluida } from '../rascunho-importado/importacao-concluida';
import { EscolhaDeDocumentoComponent } from './escolha-de-documento.component';
import { bloqueioComMotivo } from '../wizard/shared/bloqueio-com-motivo';
import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { ENVIO_DO_DOCUMENTO, IMPORTACAO_SEM_RESPOSTA } from './motivo-da-importacao-do-documento';

type EstadoDaImportacao =
  | { tipo: 'parada' | 'enviando' }
  | { tipo: 'arquivoRecusado'; mensagem: string }
  | { tipo: 'recusada'; problema: ProblemDetails; semResposta: boolean }
  | { tipo: 'criada'; importacao: ImportacaoConcluida };

@Component({
  selector: 'sel-importacao-de-documento',
  standalone: true,
  imports: [
    RouterLink,
    AlertComponent,
    RecusaDoDocumentoEnviadoComponent,
    ItensDoDiagnosticoComponent,
    EscolhaDeDocumentoComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './importacao-de-documento.component.html',
})
export class ImportacaoDeDocumentoComponent {
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private readonly router = inject(Router);
  private readonly destruicao = inject(DestroyRef);
  private readonly injetor = inject(Injector);
  private readonly chave = new ChaveDeSubstituicao();
  private texto = '';
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('tituloResultado');
  protected readonly estado = signal<EstadoDaImportacao>({ tipo: 'parada' });
  protected readonly envioDoDocumento = ENVIO_DO_DOCUMENTO;
  protected readonly importacaoSemResposta = IMPORTACAO_SEM_RESPOSTA;
  private readonly bloqueioDaEscolha = bloqueioComMotivo([
    {
      ativa: computed(() => this.estado().tipo === 'enviando'),
      valor: ENVIO_DO_DOCUMENTO.id,
    },
    {
      ativa: computed(() => {
        const estado = this.estado();
        return estado.tipo === 'recusada' && estado.semResposta;
      }),
      valor: IMPORTACAO_SEM_RESPOSTA,
    },
  ]);
  protected readonly escolhaIndisponivel = this.bloqueioDaEscolha.bloqueado;
  protected readonly motivoDaEscolha = this.bloqueioDaEscolha.motivo;

  constructor() {
    effect(() => this.titulo()?.nativeElement.focus());
  }

  protected iniciarLeitura(): void {
    this.estado.set({ tipo: 'enviando' });
  }

  protected recusarArquivo(mensagem: string): void {
    this.estado.set({ tipo: 'arquivoRecusado', mensagem });
  }

  protected async enviarDocumento(texto: string): Promise<void> {
    this.texto = texto;
    await this.efetuarEnvio();
  }

  protected async enviar(): Promise<void> {
    const estado = this.estado();
    if (estado.tipo !== 'recusada' || !estado.semResposta) return;
    this.estado.set({ tipo: 'enviando' });
    await this.efetuarEnvio();
  }

  private async efetuarEnvio(): Promise<void> {
    const resposta = await comChave(this.chave, this.texto, (contexto) =>
      this.api.criar(this.texto, contexto.set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true)),
    );
    if (this.destruicao.destroyed) return;
    if (!resposta.resultado.ok) {
      this.registrarRecusa(resposta.resultado.problem, resposta.inconclusiva);
      return;
    }
    this.registrarCriacao(resposta.resultado.data);
  }

  private registrarCriacao({ id, diagnosticos }: RascunhoCriadoResponse): void {
    const importacao = { rascunhoId: id, diagnosticos };
    this.estado.set({ tipo: 'criada', importacao });
    this.injetor.get(NotificationService).success('Processo importado.');
    void this.router
      .navigate(['/processo-seletivo/rascunhos', id], { state: { importacao } })
      .catch(() => false);
  }

  private registrarRecusa(problema: ProblemDetails, semResposta: boolean): void {
    if (problema.code === CODIGO_ACEITE_DO_TERMO_PENDENTE) {
      this.injetor.get(AceitesPendentes).solicitar();
    }
    this.estado.set({ tipo: 'recusada', problema, semResposta });
  }
}
