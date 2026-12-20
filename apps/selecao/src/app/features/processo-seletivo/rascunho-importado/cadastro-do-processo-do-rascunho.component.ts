import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  ChaveDeSubstituicao,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  type ApiFailure,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { ehIdentificadorDoProcesso } from '../identificador-do-processo';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { atoDigitadoPendente } from '../wizard/shared/ato-digitado';
import { gravarNoPasso, respostaFoiDescartada } from '../wizard/shared/gravacao/gravacao-no-passo';
import { MotivoDaIndisponibilidadeComponent } from '../wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { AVISO_DE_ATO_DIGITADO } from '../wizard/shared/saida-com-ato-digitado.guard';
import { AcoesDaRecusaNoRascunhoComponent } from './acoes-da-recusa-no-rascunho.component';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { motivoDaIndisponibilidade, outraAcaoEmAndamento } from './outra-acao-em-andamento';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

const IDENTIFICADOR_DO_AVISO = 'cadastro-outra-acao';

type Estado =
  | { tipo: 'parado' | 'confirmando' | 'cadastrando' | 'cadastrado' }
  | { tipo: 'recusado'; problema: ProblemDetails | null; desfechoIncerto: boolean };

@Component({
  selector: 'sel-cadastro-do-processo-do-rascunho',
  imports: [
    RouterLink,
    ConfirmDialogComponent,
    FalhaDaApiComponent,
    AcoesDaRecusaNoRascunhoComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  templateUrl: './cadastro-do-processo-do-rascunho.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadastroDoProcessoDoRascunhoComponent {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly leitura = inject(RascunhoAbertoService);
  private readonly guardado = inject(DocumentoCorrigidoGuardado);
  private readonly operacoes = inject(OperacoesDePublicacaoDoRascunho);
  private readonly api = inject(RascunhosDeProcessosSeletivosApi);
  private readonly router = inject(Router);
  private readonly notificacao = inject(NotificationService);
  private readonly chave = new ChaveDeSubstituicao();
  protected readonly outraAcao = outraAcaoEmAndamento(
    this.store,
    this.leitura,
    this.operacoes,
    this.guardado,
  );
  private estadoAnterior: Estado = { tipo: 'parado' };
  protected readonly estado = signal<Estado>({ tipo: 'parado' });
  protected readonly id = this.store.processoSeletivoId;
  protected readonly atoPendente = atoDigitadoPendente(this.store);
  protected readonly avisoDoAto = AVISO_DE_ATO_DIGITADO;
  protected readonly indisponivel = computed(() => this.outraAcao() || this.cadastrando());
  protected readonly identificadorDoAviso = IDENTIFICADOR_DO_AVISO;
  protected readonly motivo = motivoDaIndisponibilidade(
    this.store,
    this.leitura,
    this.operacoes,
    this.guardado,
  );
  protected readonly idDoMotivo = computed(() => (this.motivo() ? IDENTIFICADOR_DO_AVISO : null));
  readonly cadastrado = computed(() => this.estado().tipo === 'cadastrado');
  readonly cadastrando = computed(() => this.estado().tipo === 'cadastrando');
  readonly recarregar = output<void>();

  protected pedirConfirmacao(): void {
    if (this.indisponivel()) return;
    this.estadoAnterior = this.estado();
    this.estado.set({ tipo: 'confirmando' });
  }
  protected cancelar(): void {
    this.estado.set(
      this.estadoAnterior.tipo === 'recusado' ? this.estadoAnterior : { tipo: 'parado' },
    );
  }
  protected repetir(botao: HTMLButtonElement): void {
    if (this.indisponivel()) return;
    botao.focus();
    void this.confirmar();
  }
  protected async confirmar(): Promise<void> {
    if (this.cadastrando()) return;
    const leitura = this.leitura.estado();
    const id = this.id();
    if (this.indisponivel() || leitura.tipo !== 'aberto' || !leitura.etag || !id) {
      this.cancelar();
      return;
    }
    await this.enviar(id, leitura.etag);
  }
  private async enviar(id: string, etag: string): Promise<void> {
    this.estado.set({ tipo: 'cadastrando' });
    const contexto = this.chave.contextoPara({ id, etag });
    contexto.set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true);
    const resposta = await gravarNoPasso(this.store, () =>
      firstValueFrom(this.api.cadastrarProcesso(id, etag, contexto)),
    );
    if (respostaFoiDescartada(resposta)) return;
    if (!resposta.ok) return this.recusar(resposta);
    await this.concluirCadastro(resposta.status, resposta.data);
  }
  private async concluirCadastro(status: number, processo: { id: string } | null): Promise<void> {
    if (
      status !== 201 ||
      typeof processo?.id !== 'string' ||
      !ehIdentificadorDoProcesso(processo.id)
    ) {
      this.estado.set({ tipo: 'recusado', problema: null, desfechoIncerto: true });
      return;
    }
    this.chave.renovar();
    this.estado.set({ tipo: 'cadastrado' });
    this.notificacao.success('Processo cadastrado. Ele ainda não foi publicado.');
    await this.router.navigate(['/processo-seletivo', processo.id]);
  }
  private recusar(falha: ApiFailure): void {
    const desfechoIncerto = this.chave.recusada(falha);
    this.leitura.registrarRecusa(falha.problem.status ?? falha.status);
    this.estado.set({ tipo: 'recusado', problema: falha.problem, desfechoIncerto });
  }
}
