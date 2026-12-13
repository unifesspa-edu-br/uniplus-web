import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { EscolhaDeDocumentoComponent } from '../../importacao-de-documento/escolha-de-documento.component';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import {
  incorporarConfiguracaoPreparada,
  type ResultadoDaIncorporacao,
} from './incorporar-configuracao-preparada';

@Component({
  selector: 'sel-carregar-configuracao-preparada',
  standalone: true,
  imports: [EscolhaDeDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carregar-configuracao-preparada.component.html',
})
export class CarregarConfiguracaoPreparadaComponent {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly resumo = viewChild<ElementRef<HTMLElement>>('resumo');
  protected readonly resultado = signal<ResultadoDaIncorporacao | null>(null);
  private baseDaLeitura = this.edicao.base();
  private revisaoDaLeitura = this.edicao.revisaoDaEdicao();

  constructor() {
    effect(() => this.resumo()?.nativeElement.focus());
    effect(() => {
      this.edicao.revisaoDaEdicao();
      this.resultado.set(null);
    });
  }

  protected iniciar(): void {
    this.baseDaLeitura = this.edicao.base();
    this.revisaoDaLeitura = this.edicao.revisaoDaEdicao();
    this.resultado.set(null);
  }

  protected recusar(mensagem: string): void {
    if (this.leituraAtual()) this.resultado.set({ recusas: [mensagem] });
  }

  protected carregar(texto: string): void {
    const base = this.edicao.base();
    const atual = this.edicao.documento();
    if (!base || !atual || !this.leituraAtual()) return;
    let preparada: DocumentoDaConfiguracao;
    try {
      preparada = JSON.parse(texto) as DocumentoDaConfiguracao;
    } catch {
      this.recusar('Não foi possível ler o arquivo JSON. Confira o arquivo e envie novamente.');
      return;
    }
    const resultado = incorporarConfiguracaoPreparada(base.documento, atual, preparada);
    if ('documento' in resultado) this.edicao.aplicarCarga(resultado.documento);
    this.resultado.set(resultado);
  }

  private leituraAtual(): boolean {
    return (
      this.baseDaLeitura === this.edicao.base() &&
      this.revisaoDaLeitura === this.edicao.revisaoDaEdicao()
    );
  }
}
