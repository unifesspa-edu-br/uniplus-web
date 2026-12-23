import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Observable, forkJoin, map } from 'rxjs';
import {
  type ComprovanteDoRecursoDto,
  type IdentificacaoDoRecurso,
  RecursosDaInscricaoApi,
  type VersaoDoRecursoDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  CodigoDeVerificacaoComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import { caminhoDaVersao } from './caminhos-do-recurso';
import { type DesfechoDaLeitura, desfechoDe } from './carga-do-recurso';
import { lerNaPagina } from './leitura-da-pagina';
import { ReciboDoRecursoComponent } from './recibo-do-recurso.component';
import { dataDoEnvioPorExtenso } from './situacao-do-recurso';

interface RecursoEnviado {
  readonly comprovante: ComprovanteDoRecursoDto;
  readonly versoes: readonly VersaoDoRecursoDto[];
}

/** O recurso que a pessoa enviou e não pode mais mudar: a versão que vale e todas as enviadas. */
@Component({
  selector: 'ptl-recurso-enviado',
  imports: [
    AlertComponent,
    CodigoDeVerificacaoComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ReciboDoRecursoComponent,
    RouterLink,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recurso-enviado.component.html',
  styleUrl: './recursos.css',
})
export class RecursoEnviadoComponent {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly identificacao = input.required<IdentificacaoDoRecurso>();
  /** O número da última versão enviada. */
  readonly versao = input.required<number>();

  protected readonly leitura = lerNaPagina({
    parametros: () => ({ identificacao: this.identificacao(), versao: this.versao() }),
    ler: ({ identificacao, versao }) => this.ler(identificacao, versao),
    destino: () => this.host.nativeElement.querySelector('h2'),
  });
  protected readonly versoes = computed(() =>
    (this.leitura.dado()?.versoes ?? []).map(({ versao, apresentadaEm, vale }) => ({
      versao,
      vale,
      enviadaEm: dataDoEnvioPorExtenso(apresentadaEm),
      caminho: caminhoDaVersao(this.identificacao(), versao),
    })),
  );
  protected readonly caminhoDoComprovante = computed(() =>
    caminhoDaVersao(this.identificacao(), this.versao()),
  );

  private ler(
    identificacao: IdentificacaoDoRecurso,
    versao: number,
  ): Observable<DesfechoDaLeitura<RecursoEnviado>> {
    return forkJoin([
      this.api.obterComprovante(identificacao, versao),
      this.api.listarVersoes(identificacao),
    ]).pipe(map(([comprovante, versoes]) => juntar(desfechoDe(comprovante), desfechoDe(versoes))));
  }
}

function juntar(
  comprovante: DesfechoDaLeitura<ComprovanteDoRecursoDto>,
  versoes: DesfechoDaLeitura<readonly VersaoDoRecursoDto[]>,
): DesfechoDaLeitura<RecursoEnviado> {
  if (!comprovante.ok) return comprovante;
  if (!versoes.ok) return versoes;
  return { ok: true, dado: { comprovante: comprovante.dado, versoes: versoes.dado } };
}
