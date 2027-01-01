import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { GEO_BASE_PATH } from '@uniplus/shared-data/geo';
import { EstrategiaDeTituloDaPagina } from '@uniplus/shared-ui/titulo-da-pagina';

import { appRoutes } from '../../app.routes';
import { ComprovanteDaConvocacaoPage } from './convocacao/comprovante-da-convocacao.page';
import { CenarioDaConvocacao, PEDIDO } from './convocacao/convocacao.testing';
import { FormularioDaConvocacaoPage } from './convocacao/formulario-da-convocacao.page';
import {
  URL_DOS_PEDIDOS,
  umaConferencia,
} from './convocacao/pedidos-de-reenvio/pedidos-de-reenvio.testing';
import { PedidosDeReenvioPage } from './convocacao/pedidos-de-reenvio/pedidos-de-reenvio.page';
import { INSCRICAO_ROUTES } from './inscricao.routes';

const ENDERECO = `/inscricao/${PEDIDO.processoSeletivoId}/convocacoes/${PEDIDO.convocacaoId}/formularios/${PEDIDO.formularioCodigo}`;

describe('rota do formulário da convocação', () => {
  it('abre o formulário do endereço, com o que ele precisa para o campo de endereço', async () => {
    const cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({
      providers: [
        ...cenario.provedores(),
        { provide: TitleStrategy, useExisting: EstrategiaDeTituloDaPagina },
        { provide: GEO_BASE_PATH, useValue: 'http://api.teste' },
        provideRouter(
          [{ path: 'inscricao', children: INSCRICAO_ROUTES }],
          withComponentInputBinding(),
        ),
      ],
    });

    const navegador = await RouterTestingHarness.create();
    await navegador.navigateByUrl(ENDERECO, FormularioDaConvocacaoPage);
    cenario.responder();
    navegador.detectChanges();

    expect(
      navegador.routeNativeElement?.querySelector('insc-formulario-do-candidato'),
    ).not.toBeNull();
    expect(document.title).toBe('Formulário da convocação — Uni+');
    cenario.conferirPedidos();
  });

  it('com alteração não salva, fica no formulário até a pessoa confirmar a saída', async () => {
    const cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({
      providers: [
        ...cenario.provedores(),
        { provide: GEO_BASE_PATH, useValue: 'http://api.teste' },
        provideRouter(
          [
            { path: 'inscricao', children: INSCRICAO_ROUTES },
            { path: 'outra', children: [] },
          ],
          withComponentInputBinding(),
        ),
      ],
    });
    const navegador = await RouterTestingHarness.create();
    const pagina = await navegador.navigateByUrl(ENDERECO, FormularioDaConvocacaoPage);
    const confirmarSaida = vi.spyOn(pagina, 'confirmarSaida').mockResolvedValueOnce(false);
    const router = TestBed.inject(Router);

    expect(await router.navigateByUrl('/outra')).toBe(false);
    expect(router.url).toBe(ENDERECO);

    confirmarSaida.mockResolvedValueOnce(true);
    expect(await router.navigateByUrl('/outra')).toBe(true);
  });

  it('abre o comprovante de um envio sem pedir confirmação para sair dele', async () => {
    const cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({
      providers: [
        ...cenario.provedores(),
        { provide: TitleStrategy, useExisting: EstrategiaDeTituloDaPagina },
        provideRouter(
          [{ path: 'inscricao', children: INSCRICAO_ROUTES }],
          withComponentInputBinding(),
        ),
      ],
    });
    const navegador = await RouterTestingHarness.create();
    const pagina = await navegador.navigateByUrl(
      `${ENDERECO}/comprovantes/2`,
      ComprovanteDaConvocacaoPage,
    );

    expect([pagina.convocacaoId(), pagina.codigo(), pagina.numero()]).toEqual([
      PEDIDO.convocacaoId,
      PEDIDO.formularioCodigo,
      '2',
    ]);
    expect(document.title).toBe('Comprovante do formulário da convocação — Uni+');
  });

  it('sem sessão, não abre: pede o login', async () => {
    const login = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        {
          provide: AuthService,
          useValue: { login, authenticated: () => false, sessaoEncerrada: () => false },
        },
      ],
    });

    const navegador = await RouterTestingHarness.create();
    await navegador.navigateByUrl(ENDERECO);

    expect(login).toHaveBeenCalledOnce();
    expect(navegador.routeNativeElement).toBeNull();
  });
});

describe('rota dos pedidos de reenvio', () => {
  it('abre os pedidos da convocação do endereço, sem confirmação para sair', async () => {
    const cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({
      providers: [
        ...cenario.provedores(),
        { provide: TitleStrategy, useExisting: EstrategiaDeTituloDaPagina },
        provideRouter(
          [
            { path: 'inscricao', children: INSCRICAO_ROUTES },
            { path: 'outra', children: [] },
          ],
          withComponentInputBinding(),
        ),
      ],
    });
    const navegador = await RouterTestingHarness.create();

    const pagina = await navegador.navigateByUrl(
      `/inscricao/${PEDIDO.processoSeletivoId}/convocacoes/${PEDIDO.convocacaoId}/pedidos-de-reenvio`,
      PedidosDeReenvioPage,
    );
    TestBed.inject(HttpTestingController).expectOne(URL_DOS_PEDIDOS).flush(umaConferencia());
    cenario.pedidoDaLista().flush([]);

    expect([pagina.processoId(), pagina.convocacaoId()]).toEqual([
      PEDIDO.processoSeletivoId,
      PEDIDO.convocacaoId,
    ]);
    expect(document.title).toBe('Conferência do que você enviou — Uni+');
    expect(await TestBed.inject(Router).navigateByUrl('/outra')).toBe(true);
    cenario.conferirPedidos();
  });
});
