import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AlertComponent, TagComponent } from '@uniplus/shared-ui/components';

import { bloqueioDoMomento } from '../processo-seletivo/wizard/shared/bloqueio-com-motivo';
import { MotivoDaIndisponibilidadeComponent } from '../processo-seletivo/wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';

import type { RecusaAoAbrir } from './abertura-de-arquivo';
import type { ArquivoExibido } from './exibicao-da-inscricao';
import { varianteDaSituacaoDoArquivo } from './situacao-do-arquivo';
import { AGUARDE_ARQUIVO, AGUARDE_OUTRO_ARQUIVO } from './textos-da-abertura';

let semente = 0;

/**
 * Os arquivos que o candidato enviou, um por linha, cada um com a situação e o botão que o abre. Com
 * um arquivo sendo aberto, os botões ficam indisponíveis, mas continuam focáveis: o foco não sai do
 * que foi acionado.
 */
@Component({
  selector: 'sel-arquivos-da-inscricao',
  standalone: true,
  imports: [AlertComponent, TagComponent, MotivoDaIndisponibilidadeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './arquivos-da-inscricao.component.html',
  styleUrl: './arquivos-da-inscricao.component.css',
})
export class ArquivosDaInscricaoComponent {
  readonly arquivos = input.required<readonly ArquivoExibido[]>();
  /** O arquivo cujo acesso está sendo pedido, ou `null`. */
  readonly abrindo = input<string | null>(null);
  readonly recusa = input<RecusaAoAbrir | null>(null);

  /** O candidato pediu para abrir o arquivo; emitido dentro do clique, que o navegador exige. */
  readonly abrir = output<string>();

  protected readonly prefixo = `arquivos-da-inscricao-${++semente}`;
  protected readonly aguardeArquivo = AGUARDE_ARQUIVO;
  protected readonly aguardeOutroArquivo = AGUARDE_OUTRO_ARQUIVO;
  protected readonly varianteDaSituacaoDoArquivo = varianteDaSituacaoDoArquivo;
  protected readonly haOutroArquivo = computed(() =>
    this.arquivos().some((arquivo) => this.outroArquivoAbrindo(arquivo)),
  );

  protected outroArquivoAbrindo(arquivo: ArquivoExibido): boolean {
    return this.abrindo() !== null && this.abrindo() !== arquivo.id;
  }

  protected bloqueioDaLinha(arquivo: ArquivoExibido, indice: number) {
    return bloqueioDoMomento([
      { ativa: () => this.abrindo() === arquivo.id, valor: `${this.prefixo}-aguarde-${indice}` },
      {
        ativa: () => this.outroArquivoAbrindo(arquivo),
        valor: `${this.prefixo}-aguarde-o-outro`,
      },
    ]);
  }

  protected pedirParaAbrir(arquivo: ArquivoExibido, indice: number): void {
    if (!this.bloqueioDaLinha(arquivo, indice).bloqueado) this.abrir.emit(arquivo.id);
  }
}
