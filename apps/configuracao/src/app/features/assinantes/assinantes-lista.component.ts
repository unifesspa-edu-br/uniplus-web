import {
  ChangeDetectionStrategy,
  Component,
  OutputEmitterRef,
  computed,
  input,
  output,
} from '@angular/core';
import { AssinanteDto } from '@uniplus/shared-data/configuracao';
import {
  EmptyStateComponent,
  IconButtonComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { AcaoComConfirmacao } from './confirmacoes-das-acoes';
import { aguardaAceite, estaAtivo, nuncaAceitou, rotuloDoAceite } from './rotulos-do-assinante';

export const ID_DO_CADASTRO_DE_ASSINANTE = 'cfg-assinantes-novo';
export const ID_DO_TITULO_DA_LISTA = 'cfg-assinantes-list-title';
const MOTIVO = 'A lista de assinantes está sendo atualizada.';

/** Os assinantes de uma unidade, na ordem em que a API os devolve. */
@Component({
  selector: 'cfg-assinantes-lista',
  standalone: true,
  imports: [
    EmptyStateComponent,
    IconButtonComponent,
    IndisponivelPeloMotivoDirective,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './assinantes-lista.component.html',
})
export class AssinantesListaComponent {
  readonly assinantes = input.required<readonly AssinanteDto[]>();
  /** Há escrita em curso, ou a recarga que a segue ainda não terminou. */
  readonly gravando = input.required<boolean>();
  readonly carregando = input.required<boolean>();

  readonly cadastrar = output<void>();
  readonly reenviar = output<AssinanteDto>();
  readonly verContatos = output<AssinanteDto>();
  readonly editar = output<AssinanteDto>();
  readonly transferir = output<AssinanteDto>();
  readonly confirmar = output<{ acao: AcaoComConfirmacao; assinante: AssinanteDto }>();

  protected readonly aceite = rotuloDoAceite;
  protected readonly aguardaAceite = aguardaAceite;
  protected readonly estaAtivo = estaAtivo;
  protected readonly nuncaAceitou = nuncaAceitou;
  protected readonly idDoCadastro = ID_DO_CADASTRO_DE_ASSINANTE;
  protected readonly idDoTitulo = ID_DO_TITULO_DA_LISTA;
  protected readonly indisponivel = computed(() => this.carregando() || this.gravando());
  protected readonly motivo = computed(() => (this.indisponivel() ? MOTIVO : ''));

  protected acionarCadastro(): void {
    if (!this.indisponivel()) this.cadastrar.emit();
  }

  /** Uma ação só parte com a lista em dia: ela vai sobre a versão lida. */
  protected acionar(saida: OutputEmitterRef<AssinanteDto>, assinante: AssinanteDto): void {
    if (!this.indisponivel()) saida.emit(assinante);
  }

  protected pedir(acao: AcaoComConfirmacao, assinante: AssinanteDto): void {
    if (!this.indisponivel()) this.confirmar.emit({ acao, assinante });
  }
}
