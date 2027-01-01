import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ResultadoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  CampoDeEtiquetasComponent,
  SelectComponent,
  TextareaComponent,
  type UiSelectOption,
} from '@uniplus/shared-ui/components';

import { DATAS_DO_DOCUMENTO, type CampoDeData } from './datas-do-documento';
import type { ErrosDoDocumento } from './erros-dos-documentos';
import type { FormularioDoDocumento, ValoresDoDocumento } from './formulario-do-documento';
import { TAMANHO_DO_ITEM_DO_EDITAL, TAMANHO_MAXIMO_DO_TEXTO } from './regras-do-parecer';

let semente = 0;

export const SEM_ACESSO_AO_DOCUMENTO =
  'Você não tem acesso a este documento e por isso não decide sobre ele.';

/** A decisão sobre um documento; o que o descreve chega pronto, e os arquivos entram projetados. */
@Component({
  selector: 'sel-decisao-do-documento',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    CampoDeEtiquetasComponent,
    SelectComponent,
    TextareaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './decisao-do-documento.component.html',
})
export class DecisaoDoDocumentoComponent {
  readonly titulo = input.required<string>();
  readonly arquivoReenviado = input(false);
  /** A pessoa da família, dita na legenda para distinguir documentos de mesmo nome. */
  readonly pessoa = input('');
  /** A situação de entrega por escrito. */
  readonly situacaoDeEntrega = input('');
  /** O que avisar a quem decide, sem impedir a decisão. */
  readonly aviso = input('');
  /** Quem não tem acesso ao documento não o decide. */
  readonly semAcesso = input(false);
  readonly datasQuandoAceito = input<readonly CampoDeData[]>([]);
  readonly formulario = input.required<FormularioDoDocumento>();
  /** O que está digitado agora; muda a cada alteração do formulário. */
  readonly valores = input.required<ValoresDoDocumento>();
  readonly motivos = input.required<UiSelectOption[]>();
  readonly erros = input<ErrosDoDocumento>({});
  /** A opção escolhida: quem usa o componente devolve o foco a ela se o documento mudar de lugar. */
  readonly resultadoMarcado = output<HTMLElement>();

  protected readonly id = `sel-decisao-${++semente}`;
  protected readonly semAcessoAoDocumento = SEM_ACESSO_AO_DOCUMENTO;
  protected readonly codigo = ResultadoDoDocumentoCodigo;
  protected readonly datas = DATAS_DO_DOCUMENTO;
  protected readonly tamanhoDoItem = TAMANHO_DO_ITEM_DO_EDITAL;
  protected readonly maximo = TAMANHO_MAXIMO_DO_TEXTO.toLocaleString('pt-BR');

  protected marcar(evento: Event): void {
    this.resultadoMarcado.emit(evento.target as HTMLElement);
  }

  protected guardarItemEmDigitacao(texto: string): void {
    const campo = this.formulario().controls.itemEmDigitacao;
    campo.markAsDirty();
    campo.setValue(texto);
  }
}
