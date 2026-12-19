import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { beforeEach, describe, expect, it } from 'vitest';
import { ModalidadePage } from './modalidade.page';
import { MODALIDADES_ROUTES } from './modalidades.routes';
import { AC, BASE, URL, URL_CATALOGO } from './modalidades-de-teste.testing';

describe('Leitura da modalidade', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([{ path: 'modalidades', children: MODALIDADES_ROUTES }]),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        { provide: PermissoesService, useValue: { tem: () => false } },
      ],
    });
  });

  async function abrir(id = AC.id) {
    const navegador = await RouterTestingHarness.create();
    await navegador.navigateByUrl(`/modalidades/${id}`, ModalidadePage);
    TestBed.tick();
    return navegador;
  }

  async function atualizar(navegador: RouterTestingHarness) {
    await navegador.fixture.whenStable();
    navegador.detectChanges();
    TestBed.tick();
  }

  function responderApoios() {
    const servidor = TestBed.inject(HttpTestingController);
    servidor.expectOne((pedido) => pedido.url === URL).flush([AC]);
    servidor.expectOne(URL_CATALOGO).flush([]);
  }

  function recusar(url: string, status: number, titulo: string) {
    TestBed.inject(HttpTestingController)
      .expectOne(url)
      .flush(
        { type: 'about:blank', title: titulo, status, code: 'erro' },
        { status, statusText: 'Erro', headers: { 'content-type': 'application/problem+json' } },
      );
  }

  function falharNaRede(url: string) {
    TestBed.inject(HttpTestingController)
      .expectOne((pedido) => pedido.url === url)
      .error(new ProgressEvent('error'));
  }

  function tentarNovamente(navegador: RouterTestingHarness, titulo: string) {
    const avisos = Array.from(
      navegador.routeNativeElement?.querySelectorAll('ui-falha-de-leitura') ?? [],
    );
    const aviso = avisos.find((elemento) => elemento.textContent?.includes(titulo));
    expect(aviso?.textContent).toContain('Tentar novamente');
    (aviso?.querySelector('button') as HTMLButtonElement).click();
    TestBed.tick();
    return aviso;
  }

  function tentarLeituraDaModalidade(navegador: RouterTestingHarness) {
    const botao = navegador.routeNativeElement?.querySelector(
      'ui-falha-de-leitura button',
    ) as HTMLButtonElement;
    expect(botao.textContent).toContain('Tentar novamente');
    botao.focus();
    botao.click();
    TestBed.tick();
  }

  it('avisa quando o catálogo falha na rede e permite tentar novamente', async () => {
    const navegador = await abrir();
    const servidor = TestBed.inject(HttpTestingController);
    servidor.expectOne(`${URL}/${AC.id}`).flush(AC);
    servidor.expectOne((pedido) => pedido.url === URL).flush([AC]);
    falharNaRede(URL_CATALOGO);
    await atualizar(navegador);
    const aviso = tentarNovamente(navegador, 'dados das regras');
    expect(aviso?.textContent).toContain('A descrição completa da regra não está disponível');
    servidor.expectOne(URL_CATALOGO).flush([]);
    await atualizar(navegador);
  });

  it('avisa quando a lista de nomes falha na rede e permite tentar novamente', async () => {
    const navegador = await abrir();
    const servidor = TestBed.inject(HttpTestingController);
    servidor.expectOne(`${URL}/${AC.id}`).flush(AC);
    servidor.expectOne(URL_CATALOGO).flush([]);
    falharNaRede(URL);
    await atualizar(navegador);
    const aviso = tentarNovamente(navegador, 'nomes das modalidades');
    expect(aviso?.textContent).toContain('aparecem os códigos');
    servidor.expectOne((pedido) => pedido.url === URL).flush([AC]);
    await atualizar(navegador);
  });

  it('não mostra avisos das leituras de apoio quando elas são bem-sucedidas', async () => {
    const navegador = await abrir();
    TestBed.inject(HttpTestingController).expectOne(`${URL}/${AC.id}`).flush(AC);
    responderApoios();
    await atualizar(navegador);
    expect(navegador.routeNativeElement?.textContent).not.toContain('Tentar novamente');
  });

  it('indica que a leitura está em curso', async () => {
    const navegador = await abrir();
    expect(navegador.routeNativeElement?.textContent).toContain('Carregando modalidade');
    TestBed.inject(HttpTestingController).expectOne(`${URL}/${AC.id}`).flush(AC);
    responderApoios();
  });

  it('repete a leitura após falha e devolve o foco ao título', async () => {
    const navegador = await abrir();
    responderApoios();
    recusar(`${URL}/${AC.id}`, 500, 'Falha na leitura');
    await atualizar(navegador);
    tentarLeituraDaModalidade(navegador);
    TestBed.inject(HttpTestingController).expectOne(`${URL}/${AC.id}`).flush(AC);
    await atualizar(navegador);
    await atualizar(navegador);
    expect(document.activeElement).toBe(
      navegador.routeNativeElement?.querySelector('#cfg-modalidade-titulo'),
    );
  });

  it('informa modalidade não encontrada e oferece volta à lista', async () => {
    const navegador = await abrir();
    responderApoios();
    recusar(`${URL}/${AC.id}`, 404, 'Modalidade não encontrada');
    await atualizar(navegador);
    expect(navegador.routeNativeElement?.textContent?.toLowerCase()).toContain('não encontrada');
    expect(navegador.routeNativeElement?.querySelector('a')?.getAttribute('href')).toBe(
      '/modalidades',
    );
  });

  it('mostra a recusa do catálogo em Quem concorre', async () => {
    const navegador = await abrir();
    const servidor = TestBed.inject(HttpTestingController);
    servidor.expectOne(`${URL}/${AC.id}`).flush(AC);
    servidor.expectOne((pedido) => pedido.url === URL).flush([AC]);
    recusar(URL_CATALOGO, 404, 'Catálogo não encontrado');
    await atualizar(navegador);
    const secao = navegador.routeNativeElement?.querySelector(
      'section[aria-labelledby="cfg-modalidade-quem-concorre"]',
    );
    expect(secao?.textContent).toContain('Dados das regras não encontrados');
    expect(navegador.routeNativeElement?.textContent).not.toContain('Tentar novamente');
  });

  it('a rota novo abre a consulta e informa que a modalidade não foi encontrada', async () => {
    const navegador = await abrir('novo');
    responderApoios();
    recusar(`${URL}/novo`, 404, 'Modalidade não encontrada');
    await atualizar(navegador);
    expect(navegador.routeNativeElement?.textContent?.toLowerCase()).toContain('não encontrada');
    expect(navegador.routeNativeElement?.querySelector('form')).toBeNull();
  });
});
