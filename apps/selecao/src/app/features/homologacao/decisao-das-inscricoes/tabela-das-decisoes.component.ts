import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyStateComponent, TagComponent } from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import { bloqueioDoMomento } from '../../processo-seletivo/wizard/shared/bloqueio-com-motivo';
import type { LinhaDaDecisao } from './linha-da-decisao';

@Component({
  selector: 'sel-tabela-das-decisoes',
  standalone: true,
  imports: [RouterLink, EmptyStateComponent, TagComponent, DateBrPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-das-decisoes.component.html',
  styleUrl: './tabela-das-decisoes.component.css',
})
export class TabelaDasDecisoesComponent {
  readonly linhas = input.required<readonly LinhaDaDecisao[]>();
  readonly idDoEstado = input.required<string>();
  readonly carregando = input.required<boolean>();
  readonly podeAgir = input.required<boolean>();
  readonly resultadoPublicado = input(false);
  readonly linkDasNotasDoEnem = input.required<readonly string[] | null>();
  readonly deferir = output<LinhaDaDecisao>();
  readonly indeferir = output<LinhaDaDecisao>();

  protected aoDeferir(linha: LinhaDaDecisao, indice: number): void {
    if (!this.bloqueioDaLinha(linha, indice).bloqueado) this.deferir.emit(linha);
  }
  protected aoIndeferir(linha: LinhaDaDecisao): void {
    if (!this.carregando()) this.indeferir.emit(linha);
  }
  protected bloqueioDaLinha(linha: LinhaDaDecisao, indice: number) {
    return bloqueioDoMomento([
      { ativa: () => !linha.podeDeferir, valor: 'bloqueio-decisao-' + indice },
      { ativa: () => this.carregando(), valor: () => this.idDoEstado() },
    ]);
  }
}
