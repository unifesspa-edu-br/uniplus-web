import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { AppConfigService, resolveConfiguracaoWebUrl } from '@uniplus/shared-data/config';
import { RecusaDoCampoComponent, type RecusaDoCampo } from '@uniplus/shared-ui/components';

@Component({
  selector: 'sel-quadro-de-remanejamento',
  standalone: true,
  imports: [RecusaDoCampoComponent],
  templateUrl: './quadro-de-remanejamento.component.html',
  styleUrl: './quadro-de-remanejamento.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuadroDeRemanejamentoComponent {
  private readonly config = inject(AppConfigService);
  readonly linhas = input<readonly { modalidadeCodigo: string; destinos: readonly string[] }[]>([]);
  readonly rotulos = input<Readonly<Record<string, string>>>({});
  readonly definidoNoCadastro = input(false);
  readonly ligacoes = input<readonly { modalidadeCodigo: string; id: string }[]>([]);
  readonly recusas = input<readonly RecusaDoCampo[]>([]);
  readonly ordemDaRecusaDoBloco = input<number | undefined>();
  readonly recusasPorLinha = input<Readonly<Record<number, readonly RecusaDoCampo[]>>>({});
  readonly ordensDasRecusas = input<Readonly<Record<number, readonly { ordem: number }[]>>>({});

  nome(codigo: string): string {
    const nome = this.rotulos()[codigo];
    return nome ? `${codigo} — ${nome}` : codigo;
  }

  url(id: string): string {
    return `${resolveConfiguracaoWebUrl(this.config.config())}/modalidades/${encodeURIComponent(id)}`;
  }
}
