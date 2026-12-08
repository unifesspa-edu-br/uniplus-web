import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { paginaDoProblema } from '@uniplus/shared-core/http';
import {
  carregarEsquemasDoDocumento,
  type EsquemasDoDocumento,
} from '@uniplus/shared-data/selecao';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { VisualizacaoDoDocumentoComponent } from './documento/visualizacao-do-documento.component';

@Component({
  selector: 'sel-rascunho-importado',
  standalone: true,
  imports: [RouterLink, VisualizacaoDoDocumentoComponent],
  providers: [RascunhoAbertoService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rascunho-importado.page.html',
})
export class RascunhoImportadoPage {
  protected readonly leitura = inject(RascunhoAbertoService);
  private readonly rota = inject(ActivatedRoute);
  private id = '';
  protected readonly esquemas = signal<EsquemasDoDocumento | null>(null);
  protected readonly falhaDosEsquemas = signal(false);
  protected readonly paginaDoProblema = paginaDoProblema;

  constructor() {
    this.carregarEsquemas();
    this.rota.paramMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      this.id = parametros.get('id') ?? '';
      this.carregar();
    });
  }
  protected async carregarEsquemas(): Promise<void> {
    this.falhaDosEsquemas.set(false);
    try {
      this.esquemas.set(await carregarEsquemasDoDocumento());
    } catch {
      this.falhaDosEsquemas.set(true);
    }
  }
  protected carregar(): void {
    this.leitura.carregar(this.id);
  }
}
