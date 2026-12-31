import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import {
  EXTENSOES_DO_ANEXO,
  LIMITE_DE_ANEXOS_DO_ATO,
  TAMANHO_MAXIMO_DO_ANEXO_MB,
  nomeNoDownload,
  recusaDoNomeDoAnexo,
  type ArquivoDoAto,
  type EnviosDeArquivos,
} from '@uniplus/shared-data/envio-de-documentos';
import {
  FileUploadComponent,
  NomesDosArquivosComponent,
  type NomeDeArquivo,
  type NomeEditado,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { ESPERA_DA_PUBLICACAO } from './motivos-de-espera';

/**
 * Os anexos opcionais do documento: o envio dos arquivos e, para cada um já selado, o campo do
 * nome com que a pessoa o recebe ao baixar. A lista de envios é do formulário, que a esvazia a
 * cada abertura e confere o nome de cada anexo antes de publicar.
 */
@Component({
  selector: 'sel-anexos-da-publicacao',
  imports: [FileUploadComponent, NomesDosArquivosComponent],
  templateUrl: './anexos-da-publicacao.component.html',
  styleUrl: './anexos-da-publicacao.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'region',
    'aria-labelledby': 'pub-anexos-titulo',
    '[attr.aria-describedby]': 'descritoPelaEspera()',
  },
})
export class AnexosDaPublicacaoComponent {
  protected readonly descritoPelaEspera = computed(() =>
    this.desabilitado() ? ESPERA_DA_PUBLICACAO.id : null,
  );
  readonly envios = input.required<EnviosDeArquivos>();
  readonly desabilitado = input(false);
  /** Onde o arquivo confirmado pode ser aberto antes de publicar. */
  readonly permitirBaixar = input(false);
  readonly itemBaixado = output<string>();
  readonly limite = input(LIMITE_DE_ANEXOS_DO_ATO);
  readonly recusasPorDocumento = input<ReadonlyMap<string, readonly RecusaDoProblema[]>>(new Map());

  protected readonly extensoesDoAnexo = EXTENSOES_DO_ANEXO;
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly tamanhoMaximoMb = TAMANHO_MAXIMO_DO_ANEXO_MB;
  protected readonly nomes = computed(() =>
    this.envios()
      .selados()
      .map((anexo) => this.nomeDoAnexo(anexo)),
  );

  protected renomear({ id, nome }: NomeEditado): void {
    this.envios().renomear(id, nome);
  }

  private nomeDoAnexo(anexo: ArquivoDoAto): NomeDeArquivo {
    return {
      id: anexo.id,
      nomeArquivo: anexo.nomeArquivo,
      nome: anexo.nome,
      nomeBaixado: nomeNoDownload(anexo.nome, anexo.nomeArquivo),
      erro: recusaDoNomeDoAnexo(anexo.nome, anexo.nomeArquivo),
      recusas: this.recusasPorDocumento().get(anexo.documentoAPublicarId ?? '') ?? [],
    };
  }
}
