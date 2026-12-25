import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { AtoDoProcessoDto } from '@uniplus/shared-data/selecao';
import { EmptyStateComponent } from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import {
  avisoDePublicacaoCorrigida,
  avisoDePublicacaoSubstituida,
  type NaturezaDaCorrecao,
} from '@uniplus/shared-utils';

import { rotuloDoAto } from './apresentacao-do-ato';
import { ArquivosDoAtoComponent } from './arquivos-do-ato.component';
import { BotaoAbrirDocumentoComponent } from './botao-abrir-documento.component';

function naturezaDaCorrecao(codigo: 'RETIFICACAO' | 'ERRATA'): NaturezaDaCorrecao {
  return codigo === 'RETIFICACAO' ? 'retificacao' : 'errata';
}

/**
 * Os atos publicados pelo processo — o edital, as retificações e os documentos avulsos —, cada um
 * com a data do ato, o instante da publicação e os documentos. Só apresenta: abrir um documento e
 * corrigir um ato são pedidos à página.
 */
@Component({
  selector: 'sel-atos-do-processo',
  standalone: true,
  imports: [ArquivosDoAtoComponent, BotaoAbrirDocumentoComponent, DateBrPipe, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './atos-do-processo.component.html',
  styleUrl: './atos-do-processo.component.css',
})
export class AtosDoProcessoComponent {
  readonly atos = input.required<readonly AtoDoProcessoDto[]>();
  readonly podeAbrir = input.required<(documentoId: string) => boolean>();
  /** Os atos que a tela oferece para corrigir. */
  readonly corrigiveis = input<readonly AtoDoProcessoDto[]>([]);
  /** O documento cujo acesso está sendo pedido, para o botão anunciar a espera. */
  readonly abrindo = input<string | null>(null);

  readonly corrigir = output<AtoDoProcessoDto>();
  readonly abrir = output<string>();

  protected readonly rotuloDoAto = rotuloDoAto;

  private readonly idsCorrigiveis = computed(
    () => new Set(this.corrigiveis().map((ato) => ato.id)),
  );
  private readonly porId = computed(() => new Map(this.atos().map((ato) => [ato.id, ato])));
  protected admiteCorrecao(ato: AtoDoProcessoDto): boolean {
    return this.idsCorrigiveis().has(ato.id);
  }

  /** O ato que este corrige, para citar na linha. */
  protected atoQueEsteCorrige(ato: AtoDoProcessoDto): AtoDoProcessoDto | undefined {
    return ato.atoCorrigidoId === null ? undefined : this.porId().get(ato.atoCorrigidoId);
  }

  protected avisoDaCorrecao(correcao: NonNullable<AtoDoProcessoDto['corrigidaPor']>) {
    return avisoDePublicacaoCorrigida(
      naturezaDaCorrecao(correcao.natureza.codigo),
      rotuloDoAto(correcao),
    );
  }

  protected avisoDaSubstituicao(
    substituicao: NonNullable<AtoDoProcessoDto['substituidaPor']>,
  ): string {
    return avisoDePublicacaoSubstituida(substituicao.dataDoAto);
  }

  /** O documento que o aviso da linha abre; sem ele, o aviso é só texto. */
  protected documentoDoAto(id: string) {
    const documento = this.porId().get(id)?.documentoPrincipal;
    return documento && this.podeAbrir()(documento.documentoAPublicarId) ? documento : undefined;
  }

  /** O ato que ainda não está na lista tem o documento em processamento; o que está, não abre. */
  protected textoSemBotao(id: string, aviso: { aviso: string; semDocumento: string }): string {
    return this.porId().has(id) ? aviso.aviso : aviso.semDocumento;
  }
}
