import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { ProblemI18nService, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  SituacaoDoDocumentoDoResultadoCodigo,
  type ArquivoDoDocumentoDoResultadoDto,
  type DocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  type LeituraAcompanhada,
} from '@uniplus/shared-ui/components';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';

import { resumoDaRecusa } from '../../wizard/shared/resumo-da-recusa';
import { ESPERA_DA_ABERTURA } from '../motivos-de-espera';

const { EM_GERACAO, PRONTO, FALHOU, DESCARTADO } = SituacaoDoDocumentoDoResultadoCodigo;

/** O documento do resultado: pedir a geração, saber como anda e abrir os arquivos. */
@Component({
  selector: 'sel-documentos-gerados',
  standalone: true,
  imports: [AlertComponent, FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './documentos-gerados.component.html',
  styleUrl: './documentos-gerados.component.css',
})
export class DocumentosGeradosComponent {
  private readonly problemI18n = inject(ProblemI18nService);

  readonly documento = input<DocumentoDoResultadoDto | null>(null);
  /** Há um documento pedido que ainda não foi lido. */
  readonly porLer = input(false);
  readonly pedindo = input(false);
  /** Há uma conferência ou um pedido de geração em curso. */
  readonly ocupado = input(false);
  readonly recusa = input<ProblemDetails | null>(null);
  /** A consulta da situação do documento, com a nova tentativa quando ela falha. */
  readonly leitura = input.required<LeituraAcompanhada>();
  readonly parouDeAcompanhar = input(false);
  /** Os dados mudaram depois que o documento ficou pronto. */
  readonly desatualizado = input(false);
  /** Depois de publicado não se gera outro documento. */
  readonly publicado = input(false);
  readonly podeAbrirArquivos = input(false);
  readonly arquivoAbrindo = input<string | null>(null);
  readonly erroDaAbertura = input<string | null>(null);
  readonly gerar = output<void>();
  readonly atualizar = output<void>();
  readonly abrir = output<ArquivoDoDocumentoDoResultadoDto>();

  protected readonly tamanho = formatarTamanhoDeArquivo;
  protected readonly esperaDaAbertura = ESPERA_DA_ABERTURA.texto;

  protected readonly andamento = computed(() => {
    if (this.pedindo()) return 'Pedindo a geração do documento…';
    const documento = this.documento();
    if (documento !== null) return `Documento: ${documento.situacao.rotulo}.`;
    return this.porLer() ? 'Consultando o documento…' : 'Nenhum documento foi gerado.';
  });

  protected readonly falhou = computed(() => this.documento()?.situacao.codigo === FALHOU);
  protected readonly descartado = computed(() => this.documento()?.situacao.codigo === DESCARTADO);
  protected readonly arquivos = computed(() => {
    const documento = this.documento();
    return documento?.situacao.codigo === PRONTO ? documento.arquivos : [];
  });

  /** O texto do botão de gerar, ou `null` quando não há o que pedir. */
  protected readonly textoDeGerar = computed(() => {
    const documento = this.documento();
    if (this.publicado() || this.porLer()) return null;
    if (documento === null) return 'Gerar documento';
    const situacao = documento.situacao.codigo;
    if (situacao === EM_GERACAO || (situacao === PRONTO && !this.desatualizado())) return null;
    return 'Gerar de novo';
  });

  protected readonly mensagensDaRecusa = computed(() => {
    const problema = this.recusa();
    if (problema === null) return [];
    if (!problema.errors?.length) return [this.problemI18n.resolve(problema).title];
    return resumoDaRecusa(
      problema,
      (causa) => causa.message,
      () => problema.title,
    );
  });
}
