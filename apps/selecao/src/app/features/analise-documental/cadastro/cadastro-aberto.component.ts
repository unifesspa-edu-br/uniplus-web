import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import type { LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  FalhaDeLeituraComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  ValorEmConsultaComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { AberturaDoArquivo } from './abertura-do-arquivo';
import { CpfPelaBancaComponent } from './cpf-pela-banca.component';
import { CadastroRetiradoComponent } from './cadastro-retirado.component';
import { DadosCalculadosComponent } from './dados-calculados.component';
import { DadosDeclaradosComponent } from './dados-declarados.component';
import { documentosDoCadastro } from './documento-do-cadastro';
import { DocumentosDoCadastroComponent } from './documentos-do-cadastro.component';
import { LeituraDoCadastro, type CadastroAAbrir } from './leitura-do-cadastro';
import { NOME_NAO_DISPONIVEL } from '../linha-do-cadastro';

/**
 * A leitura de um cadastro da banca. O que se faz com ele entra por projeção: `avisosDoCadastro` no
 * topo, a área de ação depois dos documentos e `aposARetirada` quando o cadastro sai da tela. O
 * conteúdo projetado enxerga `LeituraDoCadastro`.
 */
@Component({
  selector: 'sel-cadastro-aberto',
  standalone: true,
  imports: [
    AlertComponent,
    FalhaDeLeituraComponent,
    RegiaoDeAvisoComponent,
    SpinnerComponent,
    ValorEmConsultaComponent,
    CadastroRetiradoComponent,
    CpfPelaBancaComponent,
    DadosCalculadosComponent,
    DadosDeclaradosComponent,
    DocumentosDoCadastroComponent,
  ],
  providers: [AberturaDoArquivo, LeituraDoCadastro],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cadastro-aberto.component.html',
})
export class CadastroAbertoComponent {
  protected readonly nomeNaoDisponivel = NOME_NAO_DISPONIVEL;
  readonly local = input.required<LocalDaBancaDeAvaliacao>();
  readonly avaliacaoId = input.required<string>();
  /** A área de ação mostra os documentos ela mesma. */
  readonly documentosNaAcao = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly abertura = inject(AberturaDoArquivo);
  protected readonly leitura = inject(LeituraDoCadastro);
  private readonly areaDoResultado = viewChild.required<ElementRef<HTMLElement>>('resultado');

  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  protected readonly cadastroEmTela = computed(() => ({
    local: this.local(),
    avaliacaoId: this.avaliacaoId(),
  }));
  protected readonly documentos = computed(() => {
    const cadastro = this.leitura.cadastro();
    return cadastro ? documentosDoCadastro(cadastro) : [];
  });
  protected readonly acompanhamento = acompanharLeitura({
    assunto: 'cadastro',
    falha: this.leitura.falha,
    pendente: this.leitura.carregando,
    recarregar: () => this.leitura.tentarDeNovo(),
    destino: () => this.titulo(),
  });

  constructor() {
    effect(() => {
      const pedido = this.cadastroEmTela();
      untracked(() => this.abrir(pedido));
    });
    effect(() => {
      const acao = this.leitura.acaoConcluida();
      if (acao) untracked(() => this.anunciar(acao.aviso));
    });
    effect(() => {
      if (this.leitura.retiradaPorAcao()) untracked(() => this.focarOResultado());
    });
  }

  protected data(instante: string): string {
    return formatarDataBr(instante, 'datetime');
  }

  private abrir(pedido: CadastroAAbrir): void {
    this.abertura.descartar();
    this.leitura.abrir(pedido);
  }

  private anunciar(aviso: string): void {
    this.anunciador.dizer(aviso);
    this.focarOResultado();
  }

  private focarOResultado(): void {
    afterNextRender(() => this.areaDoResultado().nativeElement.focus(), {
      injector: this.injector,
    });
  }

  private titulo(): HTMLElement | null {
    return this.host.nativeElement.ownerDocument.querySelector('h1');
  }
}
