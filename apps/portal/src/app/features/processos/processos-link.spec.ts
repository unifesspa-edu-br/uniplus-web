import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { RELOGIO } from '@uniplus/shared-core/relogio';
import { PORTAL_BASE_PATH } from '@uniplus/shared-data/portal';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { BehaviorSubject, of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PublicacoesRepository } from '../publicacoes/publicacoes.repository';
import { ProcessosComponent } from './processos';
import { sisu } from './processos.testing';

const matchMediaOriginal = window.matchMedia;
const scrollOriginal = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');

describe('parâmetro de publicações na página de processos', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true });
    window.matchMedia = matchMediaOriginal;
    if (scrollOriginal) Object.defineProperty(Element.prototype, 'scrollIntoView', scrollOriginal);
    else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });

  it('remove o parâmetro ao mudar página, situação ou busca, preservando fragmento e foco', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const params = convertToParamMap({ publicacoes: 'primeiro' });
    const rota = {
      queryParamMap: new BehaviorSubject(params),
      snapshot: { queryParamMap: params, fragment: 'certames-lista' },
    };
    window.matchMedia = vi
      .fn()
      .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    TestBed.configureTestingModule({
      imports: [ProcessosComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: rota },
        { provide: PORTAL_BASE_PATH, useValue: '' },
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: RELOGIO, useValue: () => new Date() },
        { provide: PublicacoesRepository, useValue: { buscarPorCertames: () => of(new Map()) } },
      ],
    });
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProcessosComponent);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne((req) => req.url === '/api/selecao/certames')
      .flush([sisu], {
        headers: { Link: '</api/selecao/certames?cursor=p2&direction=next>; rel="next"' },
      });
    http
      .expectOne('/api/portal/certames/primeiro')
      .flush({ status: 404, title: 'Indisponível' }, { status: 404, statusText: 'Not Found' });
    await Promise.resolve();
    TestBed.tick();
    const botoes = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
    const proxima = botoes.find((botao) =>
      botao.textContent?.includes('Próximo'),
    ) as HTMLButtonElement;
    proxima.focus();
    proxima.click();
    expect(navegar).toHaveBeenCalledWith([], {
      relativeTo: rota,
      queryParams: { publicacoes: null },
      queryParamsHandling: 'merge',
      preserveFragment: true,
      replaceUrl: true,
    });
    await Promise.resolve();
    TestBed.tick();
    http.expectOne((req) => req.url === '/api/selecao/certames').flush([sisu]);
    await Promise.resolve();
    TestBed.tick();
    navegar.mockClear();
    const situacao = botoes.find((botao) =>
      botao.textContent?.includes('Inscrições abertas'),
    ) as HTMLButtonElement;
    situacao.focus();
    situacao.click();
    expect(navegar).toHaveBeenCalledWith([], {
      relativeTo: rota,
      queryParams: { publicacoes: null },
      queryParamsHandling: 'merge',
      preserveFragment: true,
      replaceUrl: true,
    });
    expect(document.activeElement).toBe(situacao);
    navegar.mockClear();
    const busca = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input[type="search"]',
    ) as HTMLInputElement;
    busca.focus();
    busca.value = 'teste';
    busca.dispatchEvent(new Event('input'));
    expect(navegar).toHaveBeenCalledWith([], {
      relativeTo: rota,
      queryParams: { publicacoes: null },
      queryParamsHandling: 'merge',
      preserveFragment: true,
      replaceUrl: true,
    });
    expect(document.activeElement).toBe(busca);
    rota.queryParamMap.next(convertToParamMap({ publicacoes: 'segundo' }));
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    http
      .expectOne('/api/portal/certames/segundo')
      .flush({ status: 404, title: 'Indisponível' }, { status: 404, statusText: 'Not Found' });
    rota.queryParamMap.next(convertToParamMap({}));
    fixture.detectChanges();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('ptl-processo-compartilhado'),
    ).toBeNull();
    fixture.destroy();
    (fixture.nativeElement as HTMLElement).remove();
  });
});
