import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { instanteLegivel } from '@uniplus/shared-utils';
import { MinhasDesignacoesPage } from './minhas-designacoes.page';

const ROTA = '/api/selecao/minhas-designacoes';
const DESIGNACAO = {
  designacaoId: 'd1',
  processo: { id: 'p1', nome: 'Processo de seleção' },
  banca: {
    id: 'b1',
    nome: 'Banca de documentos',
    tipoDeAnalise: { codigo: 'D', nome: 'Documental' },
    fase: 'Habilitação',
    etapa: 'Documentos',
  },
  funcao: { codigo: 'INTEGRANTE', rotulo: 'Integrante' },
  titularidade: { codigo: 'TITULAR', rotulo: 'Titular' },
  portaria: { numero: '123', data: '2027-01-01' },
  vigenteDe: '2027-01-02T12:00:00Z',
  vigenteAte: '2027-02-02T12:00:00Z',
  situacao: { codigo: 'EM_EXERCICIO', rotulo: 'Em exercício' },
  estaSubstituindo: false,
};

describe('MinhasDesignacoesPage', () => {
  let fixture: ComponentFixture<MinhasDesignacoesPage>;
  let http: HttpTestingController;
  const texto = () =>
    (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MinhasDesignacoesPage);
    fixture.detectChanges();
  });
  afterEach(() => http.verify());

  it('mostra os dados e os rótulos devolvidos pela API', () => {
    expect(texto()).toContain('Carregando designações');
    http.expectOne(ROTA).flush([DESIGNACAO]);
    fixture.detectChanges();
    for (const valor of [
      'Processo de seleção',
      'Banca de documentos',
      'Documental',
      'Habilitação',
      'Documentos',
      'Integrante',
      'Titular',
      '123',
      '01/01/2027',
      '02/01/2027',
      '02/02/2027',
      'Em exercício',
    ]) {
      expect(texto()).toContain(valor);
    }
    expect(texto()).toContain(
      `De ${instanteLegivel(DESIGNACAO.vigenteDe)} até ${instanteLegivel(DESIGNACAO.vigenteAte)}`,
    );
  });

  it('apresenta duas designações em itens com títulos próprios', () => {
    http.expectOne(ROTA).flush([
      DESIGNACAO,
      {
        ...DESIGNACAO,
        designacaoId: 'd2',
        banca: { ...DESIGNACAO.banca, nome: 'Banca de entrevistas' },
      },
    ]);
    fixture.detectChanges();
    const itens = (fixture.nativeElement as HTMLElement).querySelectorAll('ul > li');
    expect(itens).toHaveLength(2);
    for (const [indice, nome] of ['Banca de documentos', 'Banca de entrevistas'].entries()) {
      const titulo = itens[indice].querySelector('h2');
      expect(titulo?.textContent?.trim()).toBe(nome);
      expect(itens[indice].getAttribute('aria-labelledby')).toBe(titulo?.id);
    }
  });

  it('identifica banca retirada sem mostrar fase', () => {
    http.expectOne(ROTA).flush([{ ...DESIGNACAO, banca: null }]);
    fixture.detectChanges();
    expect(texto()).toContain('Banca retirada do processo');
    expect(texto()).not.toContain('Fase');
  });

  it('informa substituição e vigência sem data final', () => {
    http.expectOne(ROTA).flush([{ ...DESIGNACAO, estaSubstituindo: true, vigenteAte: null }]);
    fixture.detectChanges();
    expect(texto()).toContain('Substituindo neste momento');
    expect(texto()).toContain(`De ${instanteLegivel(DESIGNACAO.vigenteDe)}, sem data de fim`);
  });

  it('explica quando a lista está vazia', () => {
    http.expectOne(ROTA).flush([]);
    fixture.detectChanges();
    expect(texto()).toContain('Você não tem designação em nenhuma banca.');
  });

  it('permite tentar de novo após falha', async () => {
    http.expectOne(ROTA).flush({}, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(texto()).toContain('Não foi possível carregar suas designações.');
    const botao = (fixture.nativeElement as HTMLElement).querySelector('button');
    expect(botao?.textContent).toContain('Tentar novamente');
    botao?.focus();
    botao?.click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(botao);
    http.expectOne(ROTA).flush([DESIGNACAO]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(texto()).toContain('Banca de documentos');
    expect(document.activeElement).toBe((fixture.nativeElement as HTMLElement).querySelector('h1'));
  });
});
