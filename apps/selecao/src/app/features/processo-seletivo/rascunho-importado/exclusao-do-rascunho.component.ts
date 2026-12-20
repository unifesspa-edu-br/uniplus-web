import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  comRecusaDePermissaoTratadaNaChamada,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { gravarNoPasso, respostaFoiDescartada } from '../wizard/shared/gravacao/gravacao-no-passo';
import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { AcoesDaRecusaNoRascunhoComponent } from './acoes-da-recusa-no-rascunho.component';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { motivoDaIndisponibilidade, outraAcaoEmAndamento } from './outra-acao-em-andamento';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

const IDENTIFICADOR_DO_AVISO = 'exclusao-outra-acao';

type Estado =
  | { tipo: 'parado' | 'confirmando' | 'excluindo' | 'excluido' }
  | { tipo: 'recusado'; problema: ProblemDetails };

@Component({
  selector: 'sel-exclusao-do-rascunho',
  imports: [
    ConfirmDialogComponent,
    FalhaDaApiComponent,
    AcoesDaRecusaNoRascunhoComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  templateUrl: './exclusao-do-rascunho.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExclusaoDoRascunhoComponent {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly leitura = inject(RascunhoAbertoService);
  private readonly documentoGuardado = inject(DocumentoCorrigidoGuardado);
  private readonly operacoes = inject(OperacoesDePublicacaoDoRascunho);
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private readonly router = inject(Router);
  private readonly notificacao = inject(NotificationService);
  readonly recarregar = output<void>();
  protected readonly estado = signal<Estado>({ tipo: 'parado' });
  readonly excluido = computed(() => this.estado().tipo === 'excluido');
  readonly excluindo = computed(() => this.estado().tipo === 'excluindo');
  protected readonly id = this.store.processoSeletivoId;
  protected readonly indisponivel = outraAcaoEmAndamento(
    this.store,
    this.leitura,
    this.operacoes,
    this.documentoGuardado,
  );
  protected readonly identificadorDoAviso = IDENTIFICADOR_DO_AVISO;
  protected readonly motivo = motivoDaIndisponibilidade(
    this.store,
    this.leitura,
    this.operacoes,
    this.documentoGuardado,
  );
  protected readonly idDoMotivo = computed(() => (this.motivo() ? IDENTIFICADOR_DO_AVISO : null));

  protected pedirConfirmacao(): void {
    if (!this.indisponivel()) this.estado.set({ tipo: 'confirmando' });
  }
  protected cancelar(): void {
    this.estado.set({ tipo: 'parado' });
  }
  protected repetir(botao: HTMLButtonElement): void {
    if (this.indisponivel()) return;
    botao.focus();
    void this.confirmar();
  }
  protected async confirmar(): Promise<void> {
    if (this.indisponivel()) {
      this.cancelar();
      return;
    }
    const leitura = this.leitura.estado();
    const id = this.id();
    if (leitura.tipo !== 'aberto' || !id) {
      this.cancelar();
      return;
    }
    await this.enviar(id, leitura.etag);
  }
  private async enviar(id: string, etag: string): Promise<void> {
    this.estado.set({ tipo: 'excluindo' });
    const resultado = await gravarNoPasso(this.store, () =>
      firstValueFrom(this.api.excluir(id, etag, comRecusaDePermissaoTratadaNaChamada())),
    );
    if (respostaFoiDescartada(resultado)) return;
    if (!resultado.ok) {
      this.recusar(resultado.problem);
      return;
    }
    this.estado.set({ tipo: 'excluido' });
    this.notificacao.success('Processo importado excluído.');
    await this.router.navigate(['/processo-seletivo']);
  }
  private recusar(problema: ProblemDetails): void {
    this.leitura.registrarRecusa(problema.status ?? 0);
    this.estado.set({ tipo: 'recusado', problema });
  }
}
