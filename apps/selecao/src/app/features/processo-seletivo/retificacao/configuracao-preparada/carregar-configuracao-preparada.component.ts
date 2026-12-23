import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { EscolhaDeDocumentoComponent } from '../../importacao-de-documento/escolha-de-documento.component';
import { UltimaLeituraDeDocumento } from '../../importacao-de-documento/ultima-leitura-de-documento';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { configuracaoCompletaDoArquivo } from './configuracao-completa-do-arquivo';
import {
  incorporarConfiguracaoPreparada,
  type ResultadoDaIncorporacao,
} from './incorporar-configuracao-preparada';
import { ResumoDoArquivoComponent } from './resumo-do-arquivo.component';

const JSON_ILEGIVEL = 'Não foi possível ler o arquivo JSON. Confira o arquivo e envie novamente.';
const EDICAO_MUDOU_DURANTE_A_LEITURA =
  'A configuração desta tela mudou enquanto o arquivo era lido. Carregue o arquivo de novo.';

@Component({
  selector: 'sel-carregar-configuracao-preparada',
  standalone: true,
  imports: [ConfirmDialogComponent, EscolhaDeDocumentoComponent, ResumoDoArquivoComponent],
  providers: [UltimaLeituraDeDocumento],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carregar-configuracao-preparada.component.html',
  styleUrl: './carregar-configuracao-preparada.component.css',
})
export class CarregarConfiguracaoPreparadaComponent {
  /** Há mudança na configuração que se perde quando o arquivo a substitui. */
  readonly haAlteracoes = input(false);
  readonly arquivoAplicado = output<void>();
  protected readonly edicao = inject(RetificacaoEmEdicao);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injetor = inject(Injector);
  private readonly resumo = viewChild<ElementRef<HTMLElement>>('resumo');
  protected readonly resultado = signal<ResultadoDaIncorporacao | null>(null);
  protected readonly documentoAConfirmar = signal<DocumentoDaConfiguracao | null>(null);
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

  protected carregarParaAcrescentar(texto: string): void {
    const base = this.edicao.base();
    const atual = this.edicao.documento();
    if (!base || !atual || !this.leituraAtual()) return;
    const conteudo = conteudoDoJson(texto);
    if (!conteudo) return this.recusar(JSON_ILEGIVEL);
    const preparada = conteudo.valor as DocumentoDaConfiguracao;
    const resultado = incorporarConfiguracaoPreparada(base.documento, atual, preparada);
    if ('documento' in resultado) this.edicao.aplicarCarga(resultado.documento);
    this.resultado.set(resultado);
  }

  protected carregarParaSubstituir(texto: string): void {
    const base = this.edicao.base();
    if (!base) return;
    const conteudo = conteudoDoJson(texto);
    if (!conteudo) return this.recusar(JSON_ILEGIVEL);
    const resultado = configuracaoCompletaDoArquivo(base.documento, conteudo.valor);
    if ('recusas' in resultado) this.resultado.set(resultado);
    else this.confirmarOuSubstituir(resultado.documento);
  }

  private confirmarOuSubstituir(documento: DocumentoDaConfiguracao): void {
    if (!this.haAlteracoes() || this.edicao.arquivoCompleto()) return this.substituir(documento);
    this.documentoAConfirmar.set(documento);
  }

  protected confirmarSubstituicao(): void {
    const documento = this.documentoAConfirmar();
    this.documentoAConfirmar.set(null);
    if (documento) this.substituir(documento);
  }

  protected cancelarSubstituicao(): void {
    this.documentoAConfirmar.set(null);
    this.focar('sel-escolha-de-documento button');
  }

  private substituir(documento: DocumentoDaConfiguracao): void {
    if (!this.leituraAtual()) {
      this.resultado.set({ recusas: [EDICAO_MUDOU_DURANTE_A_LEITURA] });
      return;
    }
    this.edicao.usarArquivoCompleto(documento);
    this.arquivoAplicado.emit();
    this.focar('#titulo-do-arquivo-em-uso');
  }

  private focar(seletor: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(seletor)?.focus(), {
      injector: this.injetor,
    });
  }

  private leituraAtual(): boolean {
    return (
      this.baseDaLeitura === this.edicao.base() &&
      this.revisaoDaLeitura === this.edicao.revisaoDaEdicao()
    );
  }
}

function conteudoDoJson(texto: string): { readonly valor: unknown } | null {
  try {
    return { valor: JSON.parse(texto) };
  } catch {
    return null;
  }
}
