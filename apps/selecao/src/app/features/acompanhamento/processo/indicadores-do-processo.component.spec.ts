import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSAO, PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { IndicadoresDoProcessoComponent } from './indicadores-do-processo.component';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const rota = (id: string) => `/api/selecao/processos-seletivos/${id}/indicadores`;
const processo = (id: string, codigo = 'PUBLICADO') => ({
  id,
  situacao: { codigo },
  unidadeAdministradora: { origemId: 'unidade-ficticia' },
});
const indicadores = (id: string, rotulo: string, valor: number) => ({
  processoSeletivoId: id,
  consultadoEm: '2026-01-15T12:00:00Z',
  indicadores: [{ codigo: 'INSCRICOES', rotulo, valor, descricao: 'Total fictício' }],
  _links: { self: rota(id), processo: `/api/selecao/processos-seletivos/${id}` },
});

describe('IndicadoresDoProcessoComponent', () => {
  let fixture: ComponentFixture<IndicadoresDoProcessoComponent>;
  let http: HttpTestingController;
  let estadoDasPermissoes: ReturnType<typeof signal<string>>;
  let codigosPermitidos: ReturnType<typeof signal<readonly string[]>>;
  let usuario: ReturnType<typeof signal<string>>;

  beforeEach(() => {
    estadoDasPermissoes = signal('carregada');
    codigosPermitidos = signal<readonly string[]>([]);
    usuario = signal('usuario-a');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: UserContextService, useValue: { user: () => ({ id: usuario() }) } },
        {
          provide: PermissoesService,
          useValue: {
            estado: () => estadoDasPermissoes(),
            tem: (codigo: string) => codigosPermitidos().includes(codigo),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(IndicadoresDoProcessoComponent);
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));
  const mostrar = (id: string, situacao = 'PUBLICADO') => {
    fixture.componentRef.setInput('processo', processo(id, situacao));
    fixture.detectChanges();
  };
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const responder = (id: string, rotulo: string, valor: number) => {
    http.expectOne(rota(id)).flush(indicadores(id, rotulo, valor));
    fixture.detectChanges();
  };

  it('aguarda as permissões serem carregadas sem consultar os indicadores', () => {
    estadoDasPermissoes.set('carregando');
    mostrar(ID_A);
    expect(fixture.componentInstance.estado()).toBe('aguardando');
    expect(texto()).toContain('Carregando indicadores');
    http.expectNone(() => true);
  });

  it.each([
    ['RASCUNHO', PERMISSAO.selecao.processosAcompanhar],
    ['PUBLICADO', PERMISSAO.selecao.processosConfigurar],
  ])('sem a permissão exigida para %s, nega acesso e não consulta', (situacao, outraPermissao) => {
    codigosPermitidos.set([outraPermissao]);
    mostrar(ID_A, situacao);
    expect(fixture.componentInstance.estado()).toBe('sem-acesso');
    expect(texto()).toContain('Acesso negado');
    http.expectNone(() => true);
  });

  it.each([
    ['RASCUNHO', PERMISSAO.selecao.processosConfigurar],
    ['PUBLICADO', PERMISSAO.selecao.processosAcompanhar],
  ])('com a permissão exigida para %s, consulta e mostra os indicadores', (situacao, permissao) => {
    codigosPermitidos.set([permissao]);
    mostrar(ID_A, situacao);
    responder(ID_A, 'Inscrições recebidas', 42);
    expect(fixture.componentInstance.estado()).toBe('sucesso');
    expect(texto()).toContain('Inscrições recebidas');
    expect(texto()).toContain('42');
    expect(texto()).toContain('Total fictício');
    expect(texto()).toContain('Consultado em');
  });

  it('em falha mostra o erro e atualizar consulta novamente', () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    mostrar(ID_A);
    http.expectOne(rota(ID_A)).flush({}, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(fixture.componentInstance.estado()).toBe('falha');
    expect(texto()).toContain('Não foi possível carregar os indicadores.');
    const botao = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button');
    expect(botao?.textContent).toContain('Atualizar');
    botao?.click();
    responder(ID_A, 'Inscrições atualizadas', 12);
    expect(texto()).toContain('Inscrições atualizadas');
  });

  it('ao trocar o processo descarta os dados e cancela a resposta anterior', () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    mostrar(ID_A);
    responder(ID_A, 'Indicador anterior', 10);
    fixture.componentInstance.atualizar();
    const anterior = http.expectOne(rota(ID_A));
    mostrar(ID_B);
    expect(fixture.componentInstance.dados()).toBeNull();
    expect(texto()).not.toContain('Indicador anterior');
    expect(anterior.cancelled).toBe(true);
    expect(() => anterior.flush(indicadores(ID_A, 'Resposta tardia', 99))).toThrow();
    responder(ID_B, 'Indicador atual', 20);
    expect(texto()).toContain('Indicador atual');
    expect(texto()).not.toContain('Resposta tardia');
  });

  it('ao trocar o usuário descarta os dados e cancela a resposta anterior', () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    mostrar(ID_A);
    responder(ID_A, 'Indicador anterior', 10);
    fixture.componentInstance.atualizar();
    const anterior = http.expectOne(rota(ID_A));
    usuario.set('usuario-b');
    fixture.detectChanges();
    expect(fixture.componentInstance.dados()).toBeNull();
    expect(texto()).not.toContain('Indicador anterior');
    expect(anterior.cancelled).toBe(true);
    expect(() => anterior.flush(indicadores(ID_A, 'Resposta tardia', 99))).toThrow();
    responder(ID_A, 'Indicador atual', 20);
    expect(texto()).toContain('Indicador atual');
    expect(texto()).not.toContain('Resposta tardia');
  });

  it.each([
    [401, 'Você não tem acesso aos indicadores deste processo seletivo.'],
    [403, 'Você não tem acesso aos indicadores deste processo seletivo.'],
    [404, 'Este processo não foi encontrado.'],
  ])(
    'após sucesso, a resposta %s remove os dados e mostra a mensagem adequada',
    (status, mensagem) => {
      codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
      mostrar(ID_A);
      responder(ID_A, 'Indicador anterior', 42);
      fixture.componentInstance.atualizar();
      http.expectOne(rota(ID_A)).flush({}, { status, statusText: 'Erro' });
      fixture.detectChanges();
      expect(texto()).toContain(mensagem);
      expect(texto()).not.toContain('Indicador anterior');
      expect(texto()).not.toContain('Consultado em');
      expect(texto()).not.toContain('API');
      expect(fixture.componentInstance.dados()).toBeNull();
    },
  );

  it('mantém os dados e a data da consulta após falha na atualização', () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    mostrar(ID_A);
    responder(ID_A, 'Indicador anterior', 42);
    const data = fixture.componentInstance.consultadoEm();
    fixture.componentInstance.atualizar();
    http.expectOne(rota(ID_A)).flush({}, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(texto()).toContain('Não foi possível carregar os indicadores.');
    expect(texto()).toContain('Indicador anterior');
    expect(texto()).toContain(`Consultado em ${data}`);
  });

  it('descarta os dados e cancela a consulta quando a permissão é revogada', () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    mostrar(ID_A);
    responder(ID_A, 'Indicador anterior', 10);
    fixture.componentInstance.atualizar();
    const anterior = http.expectOne(rota(ID_A));
    codigosPermitidos.set([]);
    fixture.detectChanges();
    expect(fixture.componentInstance.dados()).toBeNull();
    expect(texto()).not.toContain('Indicador anterior');
    expect(texto()).not.toContain('Consultado em');
    expect(texto()).toContain('Acesso negado');
    expect(anterior.cancelled).toBe(true);
    expect(() => anterior.flush(indicadores(ID_A, 'Resposta tardia', 99))).toThrow();
    expect(texto()).not.toContain('Resposta tardia');
  });

  it('informa a falha das permissões e permite tentar novamente sem consultar indicadores', () => {
    estadoDasPermissoes.set('indisponivel');
    let tentativas = 0;
    TestBed.inject(PermissoesService).recarregar = () => {
      tentativas++;
      return Promise.resolve();
    };
    mostrar(ID_A);
    expect(texto()).toContain('Não foi possível conferir suas permissões. Tente novamente.');
    expect(texto()).not.toContain('Carregando indicadores');
    http.expectNone(() => true);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')?.click();
    expect(tentativas).toBe(1);
    http.expectNone(() => true);
  });

  it('usa o rótulo como título do cartão e o valor como texto', () => {
    codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    mostrar(ID_A);
    responder(ID_A, 'Inscrições recebidas', 42);
    const cartao = (fixture.nativeElement as HTMLElement).querySelector('article');
    expect(cartao?.querySelector('h2')?.textContent).toContain('Inscrições recebidas');
    expect(cartao?.querySelector('p.indicador__valor')?.textContent).toContain('42');
    expect(cartao?.querySelectorAll('h2')).toHaveLength(1);
  });
});
