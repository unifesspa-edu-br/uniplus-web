import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { type ApiResult } from '@uniplus/shared-core/http';
import { RouterLink } from '@angular/router';
import { EMPTY, map, of, switchMap } from 'rxjs';
import {
  PapelDaPublicacaoPrevistaCodigo,
  RecursosDaInscricaoApi,
  SELECAO_BASE_PATH,
  certamePublicadoRequest,
  type CertamePublicadoDto,
} from '@uniplus/shared-data/selecao';
import {
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { PublicacoesRepository } from '../../publicacoes/publicacoes.repository';
import { documentosDoResultado } from './documentos-do-resultado';
import { FALHA_SEM_RESPOSTA, desfechoDe } from '../recursos/carga-do-recurso';
import { lerNaPagina } from '../recursos/leitura-da-pagina';
import { prazoNaLista } from '../recursos/prazo-na-lista';
import { fimDoPrazoPorExtenso } from '../recursos/prazo-do-recurso';
import { instanteEmBelem } from '../instante-em-belem';
import { HabilitacaoNoResultadoComponent } from './habilitacao-no-resultado.component';
import { MotivoNoResultadoComponent } from './motivo-no-resultado.component';

@Component({
  selector: 'ptl-resultado-da-inscricao',
  imports: [
    RouterLink,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    SpinnerComponent,
    HabilitacaoNoResultadoComponent,
    MotivoNoResultadoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultado-da-inscricao.component.html',
  host: { tabindex: '-1' },
})
export class ResultadoDaInscricaoComponent {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly publicacoes = inject(PublicacoesRepository);
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly processoId = input.required<string>();
  readonly nomeDoProcesso = input.required<string>();
  protected readonly data = instanteEmBelem;
  protected readonly fimDoPrazo = fimDoPrazoPorExtenso;
  protected readonly papel = PapelDaPublicacaoPrevistaCodigo;

  private readonly registro = computed(() => this.processoId());
  protected readonly resultados = lerNaPagina({
    parametros: () => this.processoId(),
    ler: (id) => this.api.listarResultados(id).pipe(map(desfechoDe)),
    registro: this.registro,
    destino: () => this.host.nativeElement,
  });
  protected readonly documentosDoResultado = documentosDoResultado;
  protected readonly publicacoesLidas = lerNaPagina({
    parametros: () => (this.resultados.dado()?.length ? this.processoId() : undefined),
    ler: (id) => {
      if (!id) return of({ ok: true as const, dado: null });
      const { url, context } = certamePublicadoRequest(this.basePath, id);
      return this.http.get<ApiResult<CertamePublicadoDto>>(url, { context }).pipe(
        switchMap((certame) => {
          if (id !== this.processoId()) return EMPTY;
          if (!certame.ok) return of({ ok: false as const, falha: FALHA_SEM_RESPOSTA });
          return consultarPublicacoes(this.publicacoes, id, certame.data.identificadorLegivel);
        }),
      );
    },
    registro: this.registro,
    destino: () => this.host.nativeElement,
  });
  protected readonly recursos = lerNaPagina({
    parametros: () => this.processoId(),
    ler: (id) => this.api.listar(id).pipe(map(desfechoDe)),
    registro: this.registro,
    destino: () => this.host.nativeElement,
  });
  protected readonly prazos = computed(
    () => this.recursos.dado()?.map((recurso) => prazoNaLista(this.processoId(), recurso)) ?? [],
  );
  protected readonly prazosSemResultado = computed(() =>
    this.prazos().filter(
      (prazo) =>
        !this.resultados.dado()?.some((r) => r.prazoDeRecurso?.prazoDeRecursoId === prazo.id),
    ),
  );
}

function consultarPublicacoes(
  repositorio: PublicacoesRepository,
  id: string,
  identificadorLegivel: string,
) {
  return repositorio.buscarPorCertames([{ processoSeletivoId: id, identificadorLegivel }]).pipe(
    map((mapa) => {
      const publicacoes = mapa.get(id);
      return publicacoes
        ? { ok: true as const, dado: publicacoes }
        : { ok: false as const, falha: FALHA_SEM_RESPOSTA };
    }),
  );
}
