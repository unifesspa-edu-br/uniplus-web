import { PROVEDORES_DE_CATALOGO_VAZIO } from './catalogos-vazios-do-assistente.testing';
import { fornecerVocabulariosDaRegra } from './wizard/shared/deliberacao/vocabularios-da-regra.testing';
import { VocabulariosDaRegra } from './wizard/shared/deliberacao/vocabularios-da-regra.service';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { apiOk } from '@uniplus/shared-core/http';
import { TipoProcessoDto, TiposProcessoApi } from '@uniplus/shared-data/configuracao';
import { UnidadeDto, UnidadesApi } from '@uniplus/shared-data/organizacao';
import { GeoApi } from '@uniplus/shared-data/geo';
import {
  ClassificacaoDoProcessoApi,
  CronogramaDoProcessoApi,
  DocumentosEAtosDoProcessoApi,
  FormulariosDoProcessoApi,
  FundamentoIsencaoDto,
  ProcessosSeletivosApi,
  PublicacaoDoProcessoApi,
  VagasDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { errorResult, mockProblemDetails } from '@uniplus/shared-testing';
import { vi } from 'vitest';
import { RepeticaoDaGravacao } from './editor/repeticao-da-gravacao.service';
import { GravacaoDoProcesso } from './wizard/shared/gravacao/gravacao-do-processo';
import type { CriterioDesempateConfigurado } from './wizard/processo-seletivo.models';

export type Montagem = ReturnType<typeof montarPagina>;

export function elementoDoMotivo(pagina: HTMLElement, id: string | null): HTMLElement | null {
  return id === null ? null : pagina.querySelector<HTMLElement>(`[id="${id}"]`);
}

export function idsRepetidos(pagina: HTMLElement): string[] {
  const ids = [...pagina.querySelectorAll('[id]')].map((elemento) => elemento.id);
  return ids.filter((id, indice) => ids.indexOf(id) !== indice);
}

export async function gravarSemResposta(montagem: Montagem): Promise<void> {
  const injetor = montagem.fixture.debugElement.injector;
  vi.spyOn(injetor.get(RepeticaoDaGravacao)['releitura'], 'reler').mockResolvedValue('falhou');
  const falha = errorResult(mockProblemDetails({ status: 503, code: 'erro' }));
  let tentativas = 0;
  await injetor
    .get(GravacaoDoProcesso)
    .gravarPasso(
      'taxa',
      { valor: 1 },
      () => of(++tentativas === 1 ? falha : apiOk(undefined, 204, new HttpHeaders())),
      'Pagamento',
    );
  montagem.fixture.detectChanges();
}

export const CRITERIO_POR_AREA: CriterioDesempateConfigurado = {
  regraCodigo: 'DESEMPATE_MAIOR_NOTA_AREA_ENEM',
  regraVersao: '1',
  etapaRef: '',
  idadeMinima: '',
  dado: '',
  operador: '',
  valor: '',
  areas: ['REDACAO'],
};

const tiposProcessoApiStub = {
  listar: () => of(apiOk<readonly TipoProcessoDto[]>([], 200, new HttpHeaders())),
};

const unidadesApiStub = {
  listar: () => of(apiOk<readonly UnidadeDto[]>([], 200, new HttpHeaders())),
};

/** O passo 2 injeta a Geo para o seletor de município; esta suíte não busca nada. */
const geoApiStub = {
  listarCidades: () => of(apiOk<readonly never[]>([], 200, new HttpHeaders())),
};

/** O passo de pagamento lê o catálogo de fundamentos ao montar. */
export const listarFundamentos = () =>
  of(apiOk<readonly FundamentoIsencaoDto[]>([], 200, new HttpHeaders()));

/**
 * A page provê `CadastroInicial`, que injeta o client de Processo
 * Seletivo. Nenhum teste desta suíte chega a gravar — o stub existe para o
 * grafo de injeção fechar sem `HttpClient` real.
 */
const processosSeletivosApiStub = { listarFundamentosIsencao: listarFundamentos };

/** A permissão de publicar é a que o fluxo de publicação exige; as demais ficam negadas. */
export const concedeSoPublicar = (codigo: string): boolean =>
  codigo === 'selecao:processos:publicar';

export const PAGE_PROVIDERS = [
  fornecerVocabulariosDaRegra(),
  provideRouter([]),
  ...PROVEDORES_DE_CATALOGO_VAZIO,
  { provide: TiposProcessoApi, useValue: tiposProcessoApiStub },
  { provide: UnidadesApi, useValue: unidadesApiStub },
  { provide: GeoApi, useValue: geoApiStub },
  { provide: ProcessosSeletivosApi, useValue: processosSeletivosApiStub },
  { provide: DocumentosEAtosDoProcessoApi, useValue: {} },
  { provide: PublicacaoDoProcessoApi, useValue: {} },
  { provide: FormulariosDoProcessoApi, useValue: {} },
  { provide: ClassificacaoDoProcessoApi, useValue: {} },
  { provide: VagasDoProcessoApi, useValue: {} },
  { provide: CronogramaDoProcessoApi, useValue: {} },
  { provide: PermissoesService, useValue: { tem: concedeSoPublicar } },
];

/** Compila a página com os provedores que fecham o grafo de injeção sem HTTP real. */
export function semVocabulariosDaRegraDaPagina(): void {
  TestBed.overrideComponent(ProcessoSeletivoPage, {
    remove: { providers: [VocabulariosDaRegra] },
  });
}

export async function configurarPagina(): Promise<void> {
  TestBed.configureTestingModule({
    imports: [ProcessoSeletivoPage],
    providers: PAGE_PROVIDERS,
  });
  semVocabulariosDaRegraDaPagina();
  await TestBed.compileComponents();
}

export function montarPagina() {
  const fixture = TestBed.createComponent(ProcessoSeletivoPage);
  fixture.detectChanges();
  const page = fixture.componentInstance;
  return { fixture, page, store: page.store };
}
