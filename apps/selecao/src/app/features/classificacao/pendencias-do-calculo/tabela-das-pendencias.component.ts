import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { PendenciaDaInscricaoNoCalculoDto } from '@uniplus/shared-data/selecao';

/** As inscrições de uma causa. Não mostra nome, CPF nem modalidade. */
@Component({
  selector: 'sel-tabela-das-pendencias',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-das-pendencias.component.html',
  styleUrl: './tabela-das-pendencias.component.css',
})
export class TabelaDasPendenciasComponent {
  readonly linhas = input.required<readonly PendenciaDaInscricaoNoCalculoDto[]>();
  /** O nome da causa, que identifica a tabela para o leitor de tela. */
  readonly titulo = input.required<string>();
  /** O texto da linha sem edição; `null` quando a causa nunca traz edição, e a coluna não aparece. */
  readonly linhaSemEdicao = input.required<string | null>();
}
