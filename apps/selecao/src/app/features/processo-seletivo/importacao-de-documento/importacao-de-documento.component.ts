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
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { ItensDoDiagnosticoComponent } from '../rascunho-importado/itens-do-diagnostico.component';
import type { ImportacaoConcluida } from '../rascunho-importado/importacao-concluida';
import { lerDocumentoEscolhido } from './leitura-do-documento-escolhido';

const CODIGO_UNIDADE_FORA_DA_PERMISSAO =
  'uniplus.selecao.rascunho_de_processo_seletivo.unidade_fora_da_permissao';

type EstadoDaImportacao =
  | { tipo: 'parada' | 'enviando' }
  | { tipo: 'arquivoRecusado'; mensagem: string }
  | { tipo: 'recusada'; problema: ProblemDetails; semResposta: boolean }
  | { tipo: 'criada'; importacao: ImportacaoConcluida };

@Component({
  selector: 'sel-importacao-de-documento',
  standalone: true,
  imports: [RouterLink, AlertComponent, FalhaDaApiComponent, ItensDoDiagnosticoComponent],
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
  protected readonly escolhaBloqueada = computed(() => {
    const estado = this.estado();
    return estado.tipo === 'enviando' || (estado.tipo === 'recusada' && estado.semResposta);
  });
  protected readonly codigoUnidadeForaDaPermissao = CODIGO_UNIDADE_FORA_DA_PERMISSAO;

  constructor() {
    effect(() => this.titulo()?.nativeElement.focus());
  }

  protected async escolher(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    entrada.value = '';
    if (!arquivo || this.escolhaBloqueada()) return;
    this.estado.set({ tipo: 'enviando' });
    await this.lerEEnviar(arquivo);
  }

  private async lerEEnviar(arquivo: File): Promise<void> {
    const leitura = await lerDocumentoEscolhido(arquivo);
    if (this.destruicao.destroyed) return;
    if (!leitura.ok) {
      this.estado.set({ tipo: 'arquivoRecusado', mensagem: leitura.mensagem });
      return;
    }
    this.texto = leitura.texto;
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
