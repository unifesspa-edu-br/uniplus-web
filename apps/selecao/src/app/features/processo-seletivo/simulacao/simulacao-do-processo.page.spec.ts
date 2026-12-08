import {
  BlocoSistemaCodigo,
  TipoPaginaFormularioCodigo,
  AplicabilidadeCodigo,
  FormatoPermitidoCodigo,
} from '@uniplus/shared-data/selecao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SimulacaoDeFormularioComponent } from '@uniplus/shared-inscricao/formulario';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { GEO_BASE_PATH } from '@uniplus/shared-data/geo';
import {
  type FormularioApresentadoDoProcessoDto,
  SELECAO_BASE_PATH,
} from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';
import { SimulacaoDoProcessoPage } from './simulacao-do-processo.page';

const BASE = 'http://localhost:5000';
const ID = '01960000-0000-7000-0000-000000000515';

const FORMULARIO_DA_HABILITACAO: FormularioApresentadoDoProcessoDto = {
  codigo: 'HABILITACAO',
  obrigatorio: true,
  faseId: null,
  dependenciasDaAvaliacao: null,
  dependenciasDoFator: null,
  formulario: {
    titulo: null,
    paginas: [
      {
        codigo: 'DOCUMENTOS',
        codigoNasRegras: null,
        ordem: 0,
        tipo: { codigo: TipoPaginaFormularioCodigo.BLOCO, rotulo: 'Bloco do sistema' },
        bloco: {
          codigo: BlocoSistemaCodigo.COMPROVACAO_DOCUMENTAL,
          rotulo: 'Comprovação documental',
        },
        apresentacao: { titulo: 'Documentos', descricao: null, aviso: null },
      },
    ],
    termos: [],
    coleta: { itens: [], grupos: [] },
    regras: { paginas: [], termos: [], derivacoes: [], agregados: [] },
    pressupostos: { dados: [], datasDeReferenciaDosDados: [], fusoDoEnvio: null },
  },
  comprovacaoDocumental: [
    {
      rotulo: 'Histórico escolar',
      aplicabilidade: { codigo: AplicabilidadeCodigo.GERAL, rotulo: 'Geral' },
      obrigatorio: true,
      formatos: {
        qualquer: false,
        lista: [codigoComRotulo(FormatoPermitidoCodigo.JPEG, 'Imagem JPEG')],
      },
      prazoDeEmissao: null,
      validade: null,
      modelo: null,
    },
  ],
};

describe('SimulacaoDoProcessoPage', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const montarComFormulario = (): ComponentFixture<SimulacaoDoProcessoPage> => {
    TestBed.configureTestingModule({
      imports: [SimulacaoDoProcessoPage],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        { provide: GEO_BASE_PATH, useValue: BASE },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ id: ID, codigo: 'HABILITACAO' }) },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(SimulacaoDoProcessoPage);
    fixture.detectChanges();

    TestBed.inject(HttpTestingController)
      .expectOne(
        `${BASE}/api/selecao/admin/processos-seletivos/${ID}/formularios/HABILITACAO/apresentacao`,
      )
      .flush(FORMULARIO_DA_HABILITACAO);
    fixture.detectChanges();

    return fixture;
  };

  it('carrega o formulário pelo código, com a comprovação documental, e o simula sem gravar nada', () => {
    const fixture = montarComFormulario();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('h1')?.textContent).toContain('HABILITACAO');
    expect(tela.textContent).toContain('Histórico escolar');
  });

  it('entrega o código do formato ao componente de simulação', () => {
    const fixture = montarComFormulario();
    const simulacao = fixture.debugElement.query(By.directive(SimulacaoDeFormularioComponent))
      .componentInstance as SimulacaoDeFormularioComponent;
    expect(simulacao.documentos()?.[0].formatos.lista).toEqual(['JPEG']);
  });

  it('a recusa do servidor na conferência lista todas as recusas, cada uma com a sua mensagem e o seu campo', () => {
    const fixture = montarComFormulario();
    const tela = fixture.nativeElement as HTMLElement;
    (
      Array.from(tela.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Conferir com o servidor',
      ) as HTMLButtonElement
    ).click();

    TestBed.inject(HttpTestingController)
      .expectOne(`${BASE}/api/configuracao/admin/avaliacoes-de-formulario`)
      .flush(
        {
          title: 'Regras recusadas',
          status: 422,
          code: 'uniplus.configuracao.regras_recusadas',
          errors: [
            { code: 'uniplus.teste.primeira', message: 'Primeira recusa.', field: 'paginas[0]' },
            { code: 'uniplus.teste.segunda', message: 'Segunda recusa.', field: 'termos[1]' },
          ],
        },
        {
          status: 422,
          statusText: 'Unprocessable Entity',
          headers: { 'content-type': 'application/problem+json' },
        },
      );
    fixture.detectChanges();

    const itens = tela.querySelectorAll('.simulador-formulario__conferencia ul > li');
    expect(itens).toHaveLength(2);
    expect(itens[1].textContent).toContain('Onde: termos[1]');
  });
});
