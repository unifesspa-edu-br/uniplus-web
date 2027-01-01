import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { motivoDaRecusa, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  SituacaoDoDocumentoDoResultadoCodigo,
  type DocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  type LeituraAcompanhada,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';

import { resumoDaRecusa } from '../../wizard/shared/resumo-da-recusa';
import { TEXTOS_DO_DOCUMENTO } from './textos-do-documento-gerado';

const { PRONTO, FALHOU, DESCARTADO, SUBSTITUIDO } = SituacaoDoDocumentoDoResultadoCodigo;

/** O documento que o sistema gera: pedir a geração e saber como anda. */
@Component({
  selector: 'sel-documentos-gerados',
  standalone: true,
  imports: [TituloDoAvisoPipe, AlertComponent, FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './documentos-gerados.component.html',
})
export class DocumentosGeradosComponent {
  readonly textos = input(TEXTOS_DO_DOCUMENTO);
  readonly classeDoTitulo = input('');
  /** `id` do texto que diz por que o botão de gerar está indisponível. */
  readonly motivoDaEspera = input('resultado-documento-andamento');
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
    const textos = this.textos();
    if (this.pedindo()) return textos.pedindo;
    const documento = this.documento();
    if (documento !== null) return textos.situacao(documento);
    if (this.porLer() && this.leitura().visivel()) return '';
    return this.porLer() ? textos.consultando : textos.nenhum;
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
    if (this.documento() === null) return this.textos().gerar;
    const desatualizado = this.pronto() && this.desatualizado();
    const refaz = this.falhou() || this.descartado() || desatualizado;
    return refaz ? this.textos().gerarDeNovo : null;
  });
  private readonly pronto = computed(() => this.documento()?.situacao.codigo === PRONTO);

  protected readonly mensagensDaRecusa = computed(() => {
    const problema = this.recusa();
    if (problema === null) return [];
    if (!problema.errors?.length) return [motivoDaRecusa(problema)];
    return resumoDaRecusa(
      problema,
      (causa) => causa.message,
      () => problema.title,
    );
  });
}
