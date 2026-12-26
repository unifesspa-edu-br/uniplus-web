import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { ProblemI18nService, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  SituacaoDoDocumentoDoResultadoCodigo,
  type DocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  type LeituraAcompanhada,
} from '@uniplus/shared-ui/components';

import { resumoDaRecusa } from '../../wizard/shared/resumo-da-recusa';

const { PRONTO, FALHOU, DESCARTADO, SUBSTITUIDO } = SituacaoDoDocumentoDoResultadoCodigo;

/** O documento do resultado: pedir a geração e saber como anda. */
@Component({
  selector: 'sel-documentos-gerados',
  standalone: true,
  imports: [AlertComponent, FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './documentos-gerados.component.html',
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
  readonly gerar = output<void>();
  readonly atualizar = output<void>();

  protected readonly andamento = computed(() => {
    if (this.pedindo()) return 'Pedindo a geração do documento…';
    const documento = this.documento();
    if (documento !== null) return `Documento: ${documento.situacao.rotulo}.`;
    if (this.porLer() && this.leitura().visivel()) return '';
    return this.porLer() ? 'Consultando o documento…' : 'Nenhum documento foi gerado.';
  });

  protected readonly falhou = computed(() => this.documento()?.situacao.codigo === FALHOU);
  protected readonly descartado = computed(() => this.documento()?.situacao.codigo === DESCARTADO);

  protected readonly substituido = computed(
    () => this.documento()?.situacao.codigo === SUBSTITUIDO,
  );

  /**
   * O texto do botão de gerar, ou `null` quando não há o que pedir. Situação que a tela não
   * conhece não permite agir.
   */
  protected readonly textoDeGerar = computed(() => {
    if (this.publicado() || this.porLer()) return null;
    if (this.documento() === null) return 'Gerar documento';
    const desatualizado = this.pronto() && this.desatualizado();
    return this.falhou() || this.descartado() || desatualizado ? 'Gerar de novo' : null;
  });
  private readonly pronto = computed(() => this.documento()?.situacao.codigo === PRONTO);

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
