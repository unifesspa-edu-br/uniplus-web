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
import { CODIGO_ESPERA_ESGOTADA } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { editalEmEnvio } from '../wizard/shared/anexo-edital/etapas-do-envio-do-edital';
import { envioEmAndamento } from '../wizard/shared/anexos-do-edital/anexos-do-edital';
import { gravarNoPasso, respostaFoiDescartada } from '../wizard/shared/gravacao/gravacao-no-passo';
import {
  CODIGO_JA_PUBLICADO,
  LinkDoProcessoJaPublicadoComponent,
} from './link-do-processo-ja-publicado.component';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

type Estado =
  | { tipo: 'parado' | 'confirmando' | 'excluindo' | 'excluido' }
  | { tipo: 'recusado'; problema: ProblemDetails };

@Component({
  selector: 'sel-exclusao-do-rascunho',
  imports: [ConfirmDialogComponent, FalhaDaApiComponent, LinkDoProcessoJaPublicadoComponent],
  templateUrl: './exclusao-do-rascunho.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExclusaoDoRascunhoComponent {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly leitura = inject(RascunhoAbertoService);
  private readonly operacoes = inject(OperacoesDePublicacaoDoRascunho);
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private readonly router = inject(Router);
  private readonly notificacao = inject(NotificationService);
  readonly recarregar = output<void>();
  protected readonly estado = signal<Estado>({ tipo: 'parado' });
  readonly excluido = computed(() => this.estado().tipo === 'excluido');
  readonly excluindo = computed(() => this.estado().tipo === 'excluindo');
  protected readonly codigoJaPublicado = CODIGO_JA_PUBLICADO;
  protected readonly codigoEspera = CODIGO_ESPERA_ESGOTADA;
  protected readonly id = this.store.processoSeletivoId;
  protected readonly indisponivel = computed(
    () =>
      this.store.operacaoEmAndamento() ||
      this.operacoes.aguardaConfirmacao() ||
      this.leitura.revisaoDivergente() ||
      this.store.draft().identificacao.uploads.some(editalEmEnvio) ||
      this.store
        .draft()
        .publicacao.anexos.some((anexo) => envioEmAndamento(anexo) || anexo.retirando),
  );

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
    if (problema.status === 412) this.leitura.revisaoDivergente.set(true);
    this.estado.set({ tipo: 'recusado', problema });
  }
}
