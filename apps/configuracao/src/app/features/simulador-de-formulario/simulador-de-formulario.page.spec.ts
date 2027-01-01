import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { VENDOR_MIME_TOKEN, apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { GEO_BASE_PATH } from '@uniplus/shared-data/geo';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SimuladorDeFormularioPage } from './simulador-de-formulario.page';
import { CASO, APRESENTACAO } from './simulador-de-formulario.page.testing';

const BASE = 'http://localhost:5000';

const ID = '01960000-0000-7000-0000-0000000000a1';

const MANTER = 'configuracao:modelos-formulario:manter';

describe('SimuladorDeFormularioPage', () => {
  let permissoesConcedidas: string[] = [MANTER];
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  const fixture = { detectChanges: (): void => harness.detectChanges() };

  beforeEach(async () => {
    permissoesConcedidas = [MANTER];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'simulador', component: SimuladorDeFormularioPage }]),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        { provide: GEO_BASE_PATH, useValue: BASE },
        {
          provide: PermissoesService,
          useValue: { tem: (codigo: string) => permissoesConcedidas.includes(codigo) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  const abrir = (url = '/simulador'): Promise<SimuladorDeFormularioPage> =>
    harness.navigateByUrl(url, SimuladorDeFormularioPage);

  // Nenhuma chamada além das que cada teste espera: abrir e responder não falam com a API.
  afterEach(() => http.verify());

  const tela = (): HTMLElement => harness.routeNativeElement as HTMLElement;
  const importar = async (conteudo: string): Promise<void> => {
    const input = tela().querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', {
      value: [new File([conteudo], 'caso.json', { type: 'application/json' })],
      configurable: true,
    });
    input.dispatchEvent(new Event('change'));
    // A leitura do arquivo termina numa tarefa seguinte do navegador: espera a tela reagir a ele.
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(
        tela().querySelector('#simulador-arquivo-erro, insc-formulario-do-candidato'),
      ).not.toBeNull();
    });
  };
  const botao = (texto: string): HTMLButtonElement =>
    Array.from(tela().querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find(
      (b) => b.textContent?.trim() === texto,
    ) as HTMLButtonElement;

  it('abre o caso do corpus sem chamada à API, com o aviso de simulação, e esconde a aldeia do endereço urbano', async () => {
    await abrir();
    await importar(JSON.stringify(CASO));

    expect(tela().querySelector('.aviso-de-simulacao')?.textContent).toContain('nada é gravado');
    expect(tela().textContent).toContain('TIPO_ENDERECO');
    expect(tela().textContent).not.toContain('NOME_ALDEIA');
  });

  it('o arquivo fora da forma mostra o erro com o caminho do problema', async () => {
    await abrir();
    await importar('{"paginas": []}');

    expect(tela().querySelector('#simulador-arquivo-erro')?.textContent).toContain('(em regras)');
  });

  it('importar outro arquivo cancela a conferência em andamento', async () => {
    await abrir();
    await importar(JSON.stringify(CASO));
    botao('Conferir com o servidor').click();
    const req = http.expectOne(`${BASE}/api/configuracao/admin/avaliacoes-de-formulario`);

    await importar(JSON.stringify({ ...CASO, respostas: {} }));

    // O formulário do arquivo anterior já está na tela: espera a leitura do novo chegar a ela.
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(req.cancelled).toBe(true);
    });
    expect(tela().querySelector('.simulador-formulario__conferencia')?.textContent?.trim()).toBe(
      '',
    );
  });

  it('a recusa do servidor lista todas as recusas, cada uma com a sua mensagem e o seu campo', async () => {
    await abrir();
    await importar(JSON.stringify(CASO));

    botao('Conferir com o servidor').click();
    http.expectOne(`${BASE}/api/configuracao/admin/avaliacoes-de-formulario`).flush(
      {
        title: 'Regras recusadas',
        status: 422,
        code: 'uniplus.configuracao.regras_recusadas',
        errors: [
          {
            code: 'uniplus.teste.primeira',
            message: 'Primeira recusa.',
            field: 'paginas[0].itens[1]',
          },
          {
            code: 'uniplus.teste.segunda',
            message: 'Segunda recusa.',
            field: 'paginas[2].itens[0]',
          },
          { code: 'uniplus.teste.conjunto', message: 'Recusa do conjunto.' },
        ],
      },
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    fixture.detectChanges();

    const itens = tela().querySelectorAll('.simulador-formulario__conferencia ul > li');
    expect(itens).toHaveLength(3);
    expect(itens[1].textContent).toContain('Onde: paginas[2].itens[0]');
    expect(itens[2].textContent).not.toContain('Onde');
  });

  it('conferir com o servidor só faz a avaliação sem cadastro e mostra a divergência', async () => {
    await abrir();
    await importar(JSON.stringify(CASO));

    botao('Conferir com o servidor').click();
    const req = http.expectOne(`${BASE}/api/configuracao/admin/avaliacoes-de-formulario`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.respostas).toEqual({ TIPO_ENDERECO: 'URBANO' });
    req.flush({
      paginas: [{ codigo: 'DADOS', visivel: 'VERDADEIRO' }],
      campos: [
        {
          dadoCodigo: 'TIPO_ENDERECO',
          paginaCodigo: 'DADOS',
          estado: 'RESOLVIDO',
          regras: {
            visivel: 'VERDADEIRO',
            obrigatorio: 'VERDADEIRO',
            restricoesVioladas: [],
            impedido: 'FALSO',
          },
          opcoes: null,
        },
        {
          dadoCodigo: 'NOME_ALDEIA',
          paginaCodigo: 'DADOS',
          estado: 'INDETERMINADO',
          regras: {
            visivel: 'VERDADEIRO',
            obrigatorio: 'VERDADEIRO',
            restricoesVioladas: [],
            impedido: 'FALSO',
          },
          opcoes: null,
        },
      ],
      grupos: [],
      termos: [],
    });
    fixture.detectChanges();

    const linhas = Array.from(
      tela().querySelectorAll('tbody tr') as NodeListOf<HTMLTableRowElement>,
    ).map((tr) =>
      Array.from(tr.querySelectorAll('td') as NodeListOf<HTMLTableCellElement>)
        .map((td) => td.textContent?.trim())
        .join(' '),
    );
    expect(linhas).toContain('Campo NOME_ALDEIA visivel "FALSO" "VERDADEIRO"');
  });

  const listaDeModelos = (ativo = true): void => {
    const req = http.expectOne(
      (r) =>
        r.url === `${BASE}/api/configuracao/admin/modelos-formulario` && !r.params.has('ativo'),
    );
    req.flush([{ id: ID, codigo: 'INSC', descritivo: { nome: 'Inscrição' }, ativo }]);
  };
  const apresentacao = (): void => {
    const req = http.expectOne(
      `${BASE}/api/configuracao/admin/modelos-formulario/${ID}/apresentacao`,
    );
    expect(req.request.context.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'formulario',
      version: 2,
    });
    req.flush(APRESENTACAO);
    harness.detectChanges();
  };

  it('sem parâmetro abre na origem arquivo, sem chamada à API', async () => {
    await abrir();

    expect(tela().querySelector('input[type="file"]')).not.toBeNull();
    expect(tela().querySelector('ui-select')).toBeNull();
  });

  it('?modelo= na URL lista os modelos e carrega a apresentação do modelo', async () => {
    await abrir(`/simulador?modelo=${ID}`);
    listaDeModelos();
    apresentacao();

    expect(tela().querySelector('input[type="file"]')).toBeNull();
    expect((tela().querySelector('select') as HTMLSelectElement).value).toBe(ID);
    expect(tela().textContent).toContain('cadastro institucional');
    expect(tela().querySelector('.aviso-de-simulacao')?.textContent).toContain('nada é gravado');
    expect(tela().textContent).toContain('Nome social');
  });

  it('o link para editar o modelo aparece só com a permissão de manter modelos', async () => {
    await abrir(`/simulador?modelo=${ID}`);
    listaDeModelos();
    apresentacao();
    expect(tela().textContent).toContain('Editar o modelo');
  });

  it('sem a permissão de manter modelos, o simulador não oferece editar o modelo', async () => {
    permissoesConcedidas = ['configuracao:modelos-formulario:consultar'];
    await abrir(`/simulador?modelo=${ID}`);
    listaDeModelos();
    apresentacao();
    expect(tela().textContent).not.toContain('Editar o modelo');
  });

  it('?modelo= de um modelo desativado o mostra escolhido, marcado como desativado', async () => {
    await abrir(`/simulador?modelo=${ID}`);
    listaDeModelos(false);
    apresentacao();

    const select = tela().querySelector('select') as HTMLSelectElement;
    expect(select.value).toBe(ID);
    expect(select.selectedOptions[0]?.textContent).toContain('INSC — Inscrição (desativado)');
  });

  it('?modelo= de um modelo além da primeira página o mostra escolhido', async () => {
    await abrir(`/simulador?modelo=${ID}`);
    const listagem = `${BASE}/api/configuracao/admin/modelos-formulario`;
    http
      .expectOne((r) => r.url === listagem && !r.params.has('cursor'))
      .flush([{ id: 'outro', codigo: 'OUTRO', descritivo: { nome: 'Outro' }, ativo: true }], {
        headers: { Link: `<${listagem}?cursor=p2&direction=next>; rel="next"` },
      });
    const segunda = http.expectOne((r) => r.url === listagem && r.params.get('cursor') === 'p2');
    expect(segunda.request.params.get('direction')).toBe('next');
    segunda.flush([{ id: ID, codigo: 'INSC', descritivo: { nome: 'Inscrição' }, ativo: true }]);
    apresentacao();

    const select = tela().querySelector('select') as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.value)).toEqual(['', 'outro', ID]);
    expect(select.value).toBe(ID);
  });

  it('escolher a origem modelo e o modelo põe o modelo na URL e o carrega', async () => {
    await abrir();
    botao('Modelo de formulário').click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/simulador?origem=modelo');
    listaDeModelos();
    harness.detectChanges();

    const select = tela().querySelector('select') as HTMLSelectElement;
    select.value = ID;
    select.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe(`/simulador?modelo=${ID}`);
    apresentacao();
    expect(tela().textContent).toContain('Nome social');
  });

  const urlDe = (id: string) =>
    `${BASE}/api/configuracao/admin/modelos-formulario/${id}/apresentacao`;
  const recusarDe = (id: string, status: number, title: string): void =>
    http
      .expectOne(urlDe(id))
      .flush(
        { type: 'about:blank', title, status },
        { status, statusText: 'Recusa', headers: { 'Content-Type': 'application/problem+json' } },
      );

  it('a falha ao carregar o modelo oferece tentar de novo e leva o foco ao seletor quando dá certo', async () => {
    await abrir(`/simulador?modelo=${ID}`);
    listaDeModelos();
    recusarDe(ID, 503, 'Serviço indisponível');
    harness.detectChanges();

    expect(tela().querySelector('ui-alert')?.textContent).toContain(
      'Não foi possível carregar o modelo',
    );
    const tentar = botao('Tentar novamente');
    tentar.focus();
    tentar.click();
    harness.detectChanges();
    apresentacao();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(tela().textContent).toContain('Nome social');
    expect(botao('Tentar novamente')).toBeUndefined();
    expect(document.activeElement).toBe(tela().querySelector('select'));
  });

  it('o modelo que não existe mais mostra a recusa, sem nova tentativa, e o seletor segue disponível', async () => {
    await abrir(`/simulador?modelo=${ID}`);
    listaDeModelos();
    recusarDe(ID, 404, 'Modelo não encontrado');
    harness.detectChanges();

    expect(tela().querySelector('ui-alert')?.textContent).toContain('Modelo não encontrado');
    expect(botao('Tentar novamente')).toBeUndefined();
    expect(tela().querySelector('select')).not.toBeNull();
  });

  it('a falha ao listar os modelos oferece tentar de novo e leva o foco ao seletor quando dá certo', async () => {
    await abrir('/simulador?origem=modelo');
    http
      .expectOne(
        (r) =>
          r.url === `${BASE}/api/configuracao/admin/modelos-formulario` && !r.params.has('ativo'),
      )
      .flush(
        { type: 'about:blank', title: 'Falha ao listar', status: 503 },
        {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    harness.detectChanges();
    const tentar = botao('Tentar novamente');
    tentar.focus();
    tentar.click();
    harness.detectChanges();
    listaDeModelos();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(botao('Tentar novamente')).toBeUndefined();
    expect(document.activeElement).toBe(tela().querySelector('select'));
  });

  it('ao trocar de modelo durante a tentativa, a falha do novo modelo é a primeira dele', async () => {
    const outro = '01960000-0000-7000-0000-0000000000a2';
    await abrir(`/simulador?modelo=${ID}`);
    listaDeModelos();
    recusarDe(ID, 503, 'Serviço indisponível');
    harness.detectChanges();
    const tentar = botao('Tentar novamente');
    tentar.focus();
    tentar.click();
    harness.detectChanges();
    const pedidoAntigo = http.expectOne(urlDe(ID));
    // A pessoa vai direto ao outro modelo com a leitura em curso; a leitura antiga é cancelada.
    await abrir(`/simulador?modelo=${outro}`);
    expect(pedidoAntigo.cancelled).toBe(true);
    // O novo modelo também falha: a falha é a primeira dele, sem a frase da nova tentativa.
    recusarDe(outro, 503, 'Serviço indisponível');
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(tela().textContent).not.toContain('também falhou');
    expect(tela().querySelector('ui-alert')?.textContent).toContain(
      'Não foi possível carregar o modelo',
    );
    // O botão do novo modelo funciona: a tentativa pedida nele corre e dá certo.
    const tentarDeNovo = botao('Tentar novamente');
    tentarDeNovo.focus();
    tentarDeNovo.click();
    harness.detectChanges();
    http.expectOne(urlDe(outro)).flush(APRESENTACAO);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(tela().textContent).toContain('Nome social');
    expect(botao('Tentar novamente')).toBeUndefined();
    expect(document.activeElement).toBe(tela().querySelector('select'));
  });
});
