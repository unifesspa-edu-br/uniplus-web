import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { RecusaDoCampoComponent, type RecusaDoCampo } from '../recusa-do-campo/recusa-do-campo';

/** Um arquivo cujo nome a pessoa edita; quem usa o componente aplica as regras do nome. */
export interface NomeDeArquivo {
  readonly id: string;
  /** O arquivo como a pessoa o escolheu. */
  readonly nomeArquivo: string;
  /** O nome que a pessoa edita. */
  readonly nome: string;
  /** O nome completo com que o arquivo será baixado. */
  readonly nomeBaixado: string;
  /** Por que o nome não serve; `null` quando serve. */
  readonly erro: string | null;
  /** As recusas que a API fez a este arquivo. */
  readonly recusas: readonly RecusaDoCampo[];
}

export interface NomeEditado {
  readonly id: string;
  readonly nome: string;
}

/**
 * A lista em que a pessoa edita o nome de cada arquivo, com o nome com que ele será baixado e o
 * que impede o nome de ser aceito.
 *
 * Os ids do campo, da dica, do erro e das recusas começam por `prefixoDosIds` e terminam com o id
 * do arquivo, para quem usa poder levar o foco a um deles.
 */
@Component({
  selector: 'ui-nomes-dos-arquivos',
  imports: [RecusaDoCampoComponent],
  templateUrl: './nomes-dos-arquivos.html',
  styleUrl: './nomes-dos-arquivos.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NomesDosArquivosComponent {
  readonly arquivos = input.required<readonly NomeDeArquivo[]>();
  readonly prefixoDosIds = input.required<string>();
  /** O nome acessível da lista. */
  readonly nomeDaLista = input.required<string>();
  /** O começo do rótulo de cada campo; o nome do arquivo vem em seguida. */
  readonly rotuloDoNome = input.required<string>();
  readonly desabilitado = input(false);

  readonly nomeEditado = output<NomeEditado>();

  protected readonly idsDeDescricao = idsDeDescricao;

  protected editar(id: string, evento: Event): void {
    this.nomeEditado.emit({ id, nome: (evento.target as HTMLInputElement).value });
  }
}
