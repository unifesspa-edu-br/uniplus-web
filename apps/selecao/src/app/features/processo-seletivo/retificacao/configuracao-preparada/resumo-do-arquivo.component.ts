import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import {
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { AVISO_DO_ARQUIVO_RETIRADO } from '../exigencias/textos-das-exigencias';
import { OrdemDeOcupacaoComponent } from '../../wizard/shared/preenchimento-das-vagas/ordem-de-ocupacao.component';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { blocosAusentes, ordemPassaAoPreenchimento } from './blocos-da-configuracao';
import { mudancasDoArquivo } from './mudancas-do-arquivo';
import { NomesDoArquivo } from './nomes-do-arquivo.service';
import { mudancasDoPreenchimento } from './preenchimento-no-resumo';
import { SituacoesDoArquivoComponent } from './situacoes-do-arquivo.component';

@Component({
  selector: 'sel-resumo-do-arquivo',
  standalone: true,
  imports: [
    FalhaDeLeituraComponent,
    OrdemDeOcupacaoComponent,
    SituacoesDoArquivoComponent,
    SpinnerComponent,
  ],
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
  protected readonly nomes = inject(NomesDoArquivo);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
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
    return publicado && arquivo
      ? mudancasDoArquivo(publicado, arquivo, this.nomes.dosCadastros())
      : [];
  });
  /** Espera os nomes das regras, como as listas acima. */
  protected readonly preenchimento = computed(() => {
    const publicado = this.edicao.base()?.documento;
    const arquivo = this.edicao.documento();
    return publicado && arquivo && !this.leituraDosNomes.pendente()
      ? mudancasDoPreenchimento(publicado, arquivo, this.nomes.dosCadastros())
      : [];
  });
  protected readonly ordemDeOcupacao = computed(() => {
    const publicada = this.edicao.base()?.documento.preenchimentoDasVagas?.ordemDeOcupacao ?? [];
    const ordem = this.edicao.documento()?.preenchimentoDasVagas?.ordemDeOcupacao ?? [];
    return JSON.stringify(ordem) === JSON.stringify(publicada) ? [] : ordem;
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
