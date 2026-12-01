import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import {
  CronogramaDoProcessoApi,
  ProcessosSeletivosApi,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { apiOk } from '@uniplus/shared-core/http';
import { errorResult, mockProblemDetails } from '@uniplus/shared-testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  configurarPagina,
  listarFundamentos,
  montarPagina,
} from './processo-seletivo.page.testing';
import { CronogramaPassoComponent } from './wizard/passos/cronograma/cronograma.component';
import { FormularioPassoComponent } from './wizard/passos/formulario/formulario.component';
import { GravacaoDoCronograma } from './wizard/passos/cronograma/servicos/gravacao-do-cronograma.service';
import { GravacaoDosFormularios } from './wizard/passos/formulario/servicos/gravacao-dos-formularios.service';
import { LeituraDoProcessoNoFormulario } from './wizard/passos/formulario/servicos/leitura-do-processo-no-formulario.service';
import { GravacaoDosCamposPressupostos } from './wizard/shared/campos-pressupostos.service';
import { CadastroInicial } from './wizard/shared/cadastro-inicial.service';
import { ReleituraDoSnapshot } from './wizard/shared/releitura-do-snapshot.service';

describe('Repetição dos documentos exigidos', () => {
  beforeEach(async () => {
    await configurarPagina();
    TestBed.overrideProvider(ProcessosSeletivosApi, {
      useValue: { listarFundamentosIsencao: listarFundamentos },
    });
    TestBed.overrideProvider(CronogramaDoProcessoApi, { useValue: {} });
  });

  async function clicarEEsperar(fixture: ReturnType<typeof montarPagina>['fixture']) {
    const pagina = fixture.componentInstance as unknown as { repetirGravacao: () => Promise<void> };
    const avancar = vi.spyOn(pagina, 'repetirGravacao');
    const botao = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
      (elemento) => elemento.textContent?.includes('Repetir a gravação'),
    );
    botao?.click();
    await avancar.mock.results[0].value;
  }

  const processo = {
    cronogramaFases: [],
    formularios: [],
    etapas: [],
    regrasDerivacao: [],
  } as unknown as ProcessoSeletivoDto;

  function prepararRespostasDosDocumentos(): void {
    Object.assign(TestBed.inject(ProcessosSeletivosApi), {
      obter: () => of(apiOk(processo, 200, new HttpHeaders())),
    });
    const api = TestBed.inject(CronogramaDoProcessoApi);
    const falha = errorResult(mockProblemDetails({ status: 503 }));
    const sucesso = apiOk(undefined, 204, new HttpHeaders());
    Object.assign(api, {
      definirDocumentosExigidos: vi
        .fn()
        .mockReturnValueOnce(of(falha))
        .mockReturnValue(of(sucesso)),
    });
  }

  function prepararApisDosDocumentos(
    montagem: ReturnType<typeof montarPagina>,
    injetor: import('@angular/core').Injector,
  ): void {
    prepararRespostasDosDocumentos();
    vi.spyOn(injetor.get(GravacaoDosCamposPressupostos), 'garantirCampos').mockResolvedValue({
      tipo: 'garantidos',
    });
    vi.spyOn(
      montagem.fixture.debugElement.injector.get(ReleituraDoSnapshot),
      'reler',
    ).mockResolvedValue('lida');
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    montagem.store.processoSeletivoId.set('processo');
  }

  async function gravarDocumentosDoFormulario(
    montagem: ReturnType<typeof montarPagina>,
  ): Promise<void> {
    const injetor = montagem.fixture.debugElement.query(
      By.directive(FormularioPassoComponent),
    ).injector;
    prepararApisDosDocumentos(montagem, injetor);
    prepararFormulario(montagem, injetor);
    montagem.store.documentosExigidosAguardandoFormulario.set(true);
    await injetor.get(GravacaoDosFormularios).gravar('processo', [], () => undefined);
  }

  function prepararFormulario(
    montagem: ReturnType<typeof montarPagina>,
    injetor: import('@angular/core').Injector,
  ): void {
    vi.spyOn(injetor.get(LeituraDoProcessoNoFormulario), 'ler').mockResolvedValue(
      apiOk(processo, 200, new HttpHeaders()),
    );
    vi.spyOn(
      montagem.fixture.debugElement.injector.get(CadastroInicial),
      'definirReferenciaTemporalDados',
    ).mockResolvedValue({ ok: true });
  }

  async function gravarDocumentosDoCronograma(
    montagem: ReturnType<typeof montarPagina>,
  ): Promise<void> {
    const injetor = montagem.fixture.debugElement.query(
      By.directive(CronogramaPassoComponent),
    ).injector;
    prepararApisDosDocumentos(montagem, injetor);
    const servico = injetor.get(GravacaoDoCronograma);
    prepararCronograma(servico);
    await servico.persistir();
  }

  function prepararCronograma(servico: GravacaoDoCronograma): void {
    const partes = servico as unknown as Record<string, (...argumentos: never[]) => unknown>;
    for (const metodo of [
      'gravarFases',
      'recolherIdentificadoresDasFases',
      'gravarEtapas',
      'recolherIdentificadores',
    ]) {
      vi.spyOn(partes, metodo).mockResolvedValue(null);
    }
    vi.spyOn(partes, 'recusaDasOpcoes').mockReturnValue(null);
    const conferencia = (
      servico as unknown as { conferencia: { validar: () => { valid: boolean } } }
    ).conferencia;
    vi.spyOn(conferencia, 'validar').mockReturnValue({ valid: true });
  }

  it.each([
    ['Formulários', gravarDocumentosDoFormulario],
    ['Cronograma', gravarDocumentosDoCronograma],
  ] as const)('informa a origem de documentos: %s', async (passo, gravar) => {
    const montagem = montarPagina();
    await gravar(montagem);
    montagem.fixture.detectChanges();
    await clicarEEsperar(montagem.fixture);
    montagem.fixture.detectChanges();
    expect(montagem.fixture.nativeElement.textContent).toContain(
      `Falta gravar novamente o passo ${passo}`,
    );
  });
});
