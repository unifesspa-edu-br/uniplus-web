import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  EXTENSOES_DO_ANEXO,
  LIMITE_DE_ANEXOS,
  TAMANHO_MAXIMO_DO_ANEXO_MB,
  TAMANHO_MAXIMO_DO_DOCUMENTO_PRINCIPAL_MB,
  nomeNoDownload,
  recusaDoNomeDoAnexo,
  type ArquivoDoAto,
} from '@uniplus/shared-data/envio-de-documentos';
import {
  AlertComponent,
  FileUploadComponent,
  NomesDosArquivosComponent,
  type NomeDeArquivo,
  type NomeEditado,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import type { PublicacaoDaChamada } from './publicacao-da-chamada';

/** Os campos e os arquivos do ato de convocação, dentro do formulário de publicação. */
@Component({
  selector: 'ing-ato-da-chamada',
  standalone: true,
  imports: [ReactiveFormsModule, AlertComponent, FileUploadComponent, NomesDosArquivosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ato-da-chamada.component.html',
})
export class AtoDaChamadaComponent {
  readonly publicacao = input.required<PublicacaoDaChamada>();
  protected readonly ato = computed(() => this.publicacao().ato);
  protected readonly impedimentoDoDocumentoPrincipal = computed(() =>
    this.ato().arquivos.principal.confirmados().length === 0
      ? (this.ato().impedimentos()[0] ?? null)
      : null,
  );
  protected readonly nomes = computed(() =>
    this.ato()
      .arquivos.anexos.selados()
      .map((anexo) => this.nomeNaLista(anexo)),
  );

  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly extensoesDoAnexo = EXTENSOES_DO_ANEXO;
  protected readonly limiteDeAnexos = LIMITE_DE_ANEXOS;
  protected readonly tamanhoMaximoDoAnexoMb = TAMANHO_MAXIMO_DO_ANEXO_MB;
  protected readonly tamanhoMaximoDoPrincipalMb = TAMANHO_MAXIMO_DO_DOCUMENTO_PRINCIPAL_MB;
  protected readonly apenasPdf = ['application/pdf'];

  protected renomear({ id, nome }: NomeEditado): void {
    const anexo = this.ato()
      .arquivos.anexos.selados()
      .find((item) => item.id === id);
    if (anexo?.documentoAPublicarId && anexo.nome !== nome)
      this.publicacao().esquecerRecusaDoAnexo(anexo.documentoAPublicarId);
    this.ato().arquivos.anexos.renomear(id, nome);
  }

  protected retirarAnexo(id: string): void {
    const anexo = this.ato()
      .arquivos.anexos.selados()
      .find((item) => item.id === id);
    if (anexo?.documentoAPublicarId)
      this.publicacao().esquecerRecusaDoAnexo(anexo.documentoAPublicarId);
    this.ato().arquivos.anexos.retirar(id);
  }

  private nomeNaLista(anexo: ArquivoDoAto): NomeDeArquivo {
    const { id, nome, nomeArquivo, documentoAPublicarId } = anexo;
    return {
      id,
      nomeArquivo,
      nome,
      nomeBaixado: nomeNoDownload(nome, nomeArquivo),
      erro: recusaDoNomeDoAnexo(nome, nomeArquivo),
      recusas:
        this.publicacao()
          .recusasDosAnexos()
          .get(documentoAPublicarId ?? '') ?? [],
    };
  }
}
