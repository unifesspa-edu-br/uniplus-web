import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import {
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { nomeDaBanca } from '../bancas/nome-da-banca';
import { RotulosDoCatalogo } from '../bancas/rotulos-do-catalogo';
import { nomeCompletoDaExigencia, nomeDaExigencia } from '../exigencias/nome-da-exigencia';
import { AVISO_DO_ARQUIVO_RETIRADO } from '../exigencias/textos-das-exigencias';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { blocosAusentes, ordemPassaAoPreenchimento } from './blocos-da-configuracao';
import { mudancasDoArquivo } from './mudancas-do-arquivo';
import { NomesDoArquivo } from './nomes-do-arquivo.service';

/** Listas maiores que esta começam fechadas, com o total à vista. */
const ITENS_A_VISTA = 10;

@Component({
  selector: 'sel-resumo-do-arquivo',
  standalone: true,
  imports: [FalhaDeLeituraComponent, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resumo-do-arquivo.component.html',
  styles: `
    .resumo-do-arquivo {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }
    summary {
      cursor: pointer;
      min-block-size: var(--touch-min);
      padding-block: var(--space-2);
    }
  `,
})
export class ResumoDoArquivoComponent {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly rotulos = inject(RotulosDoCatalogo);
  private readonly documentos = inject(CatalogoDeDocumentos);
  private readonly bancas = inject(CatalogoDeBancas);
  private readonly nomes = inject(NomesDoArquivo);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly itensAVista = ITENS_A_VISTA;
  protected readonly avisoDoArquivoRetirado = AVISO_DO_ARQUIVO_RETIRADO;
  protected readonly leituraDosNomes = acompanharLeitura({
    falha: this.nomes.erro,
    pendente: this.nomes.carregando,
    recarregar: () => this.nomes.carregar(),
    destino: () => this.host.nativeElement.querySelector<HTMLElement>('.resumo-do-arquivo'),
  });
  protected readonly grupos = computed(() => {
    const publicado = this.edicao.base()?.documento;
    const arquivo = this.edicao.documentoParaMostrar();
    if (!publicado || !arquivo) return [];
    const contexto = this.edicao.contextoDoNomeDasExigencias();
    const tipos = this.documentos.tiposDocumento();
    return mudancasDoArquivo(publicado, arquivo, {
      exigencia: (item) => nomeCompletoDaExigencia(nomeDaExigencia(item, tipos, contexto)),
      banca: (item) => nomeDaBanca(item, this.bancas.bancas(), this.rotulos.mapa()),
    });
  });
  protected readonly blocosQueSaem = computed(() => {
    const publicado = this.edicao.base()?.documento;
    const arquivo = this.edicao.documento();
    return publicado && arquivo ? blocosAusentes(publicado, arquivo) : [];
  });
  protected readonly ordemPassaAoPreenchimento = computed(() => {
    const publicado = this.edicao.base()?.documento;
    const arquivo = this.edicao.documento();
    return !!publicado && !!arquivo && ordemPassaAoPreenchimento(publicado, arquivo);
  });
  protected readonly retiraDocumentoExigido = computed(() => {
    const exigencias = this.edicao.documento()?.documentosExigidos?.exigencias ?? [];
    const chaves = new Set(exigencias.map(({ chave }) => chave));
    const publicadas = this.edicao.base()?.documento.documentosExigidos?.exigencias ?? [];
    return publicadas.some(({ chave }) => !chaves.has(chave));
  });
}
