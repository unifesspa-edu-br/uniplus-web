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
  linkedSignal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { type Observable, map, of } from 'rxjs';
import { type ComprovanteDoRecursoDto, RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { SecoesDoComprovanteComponent } from '@uniplus/shared-inscricao/comprovante';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  CodigoDeVerificacaoComponent,
  DadoDirective,
  DocumentoComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListaDeDadosComponent,
  RegiaoDeAvisoComponent,
  SecaoDeDocumentoComponent,
  SkeletonComponent,
} from '@uniplus/shared-ui/components';

import { caminhoDosRecursos } from './caminhos-do-recurso';
import { type DesfechoDaLeitura, desfechoDe } from './carga-do-recurso';
import { lerNaPagina } from './leitura-da-pagina';
import { ReciboDoRecursoComponent } from './recibo-do-recurso.component';
import type { RecursoRecebido } from './recurso-recebido';
import { type EnvioRecebido, textoDoEnvioRecebido } from './textos-do-envio-do-recurso';

interface Endereco {
  readonly processoId: string;
  readonly prazoId: string;
  readonly numero: string;
}

const VERSAO_INEXISTENTE: DesfechoDaLeitura<never> = {
  ok: false,
  falha: {
    mensagem: 'Não encontramos este comprovante. Confira o endereço ou volte aos recursos.',
    definitiva: true,
  },
};

/** O comprovante de uma versão do recurso, para guardar ou imprimir. */
@Component({
  selector: 'ptl-comprovante-do-recurso-page',
  imports: [
    AlertComponent,
    CodigoDeVerificacaoComponent,
    DadoDirective,
    DocumentoComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    ReciboDoRecursoComponent,
    RegiaoDeAvisoComponent,
    RouterLink,
    SecaoDeDocumentoComponent,
    SecoesDoComprovanteComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './comprovante-do-recurso.page.html',
})
export class ComprovanteDoRecursoPage {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly info = inject(Router).currentNavigation()?.extras.info as
    | RecursoRecebido
    | undefined;
  private readonly documento = viewChild.required(DocumentoComponent);
  protected readonly anuncio = new AnunciadorAoLeitorDeTela();
  private confirmacaoAnunciada = false;

  readonly processoId = input.required<string>();
  readonly prazoId = input.required<string>();
  /** A ordem da versão, a contar de 1, como veio do endereço. */
  readonly numero = input.required<string>();

  private readonly endereco = computed<Endereco>(() => ({
    processoId: this.processoId(),
    prazoId: this.prazoId(),
    numero: this.numero(),
  }));
  protected readonly leitura = lerNaPagina({
    parametros: this.endereco,
    ler: (endereco) => this.ler(endereco),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });
  protected readonly caminhoDosRecursos = computed(() => caminhoDosRecursos(this.processoId()));
  /** Só o primeiro endereço aberto é o do envio que a navegação trouxe. */
  private readonly recebido = linkedSignal<Endereco, EnvioRecebido | null>({
    source: this.endereco,
    computation: (_endereco, anterior) => (anterior ? null : (this.info?.recursoRecebido ?? null)),
  });
  protected readonly confirmacao = computed(() => {
    const recebido = this.recebido();
    return recebido && textoDoEnvioRecebido(recebido);
  });

  constructor() {
    effect(() => {
      if (this.leitura.carregando()) return;
      const pronto = this.leitura.dado() !== null;
      untracked(() => this.aoTerminarALeitura(pronto));
    });
  }

  protected imprimir(): void {
    this.documento().imprimir();
  }

  private ler({
    processoId,
    prazoId,
    numero,
  }: Endereco): Observable<DesfechoDaLeitura<ComprovanteDoRecursoDto>> {
    const versao = Number(numero);
    if (!Number.isInteger(versao) || versao < 1) return of(VERSAO_INEXISTENTE);
    const identificacao = { processoSeletivoId: processoId, prazoDeRecursoId: prazoId };
    return this.api.obterComprovante(identificacao, versao).pipe(map(desfechoDe));
  }

  /** Na nova tentativa, quem leva o foco ao título é o acompanhamento da leitura. */
  private aoTerminarALeitura(pronto: boolean): void {
    const focar = pronto && this.leitura.acompanhamento.fase() !== 'tentando';
    afterNextRender(
      () => {
        if (focar) this.documento().focar();
        this.anunciarConfirmacao();
      },
      { injector: this.injector },
    );
  }

  /** O envio foi recebido ainda que o comprovante não abra: a confirmação é dita uma vez, de todo modo. */
  private anunciarConfirmacao(): void {
    const texto = this.confirmacao();
    if (texto === null || this.confirmacaoAnunciada) return;
    this.confirmacaoAnunciada = true;
    this.anuncio.dizer(texto);
  }
}
