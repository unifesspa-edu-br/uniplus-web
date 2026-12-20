import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { IndicadoresDoProcessoComponent } from './indicadores-do-processo.component';
import { IndicadoresDoProcessoConsulta } from './indicadores-do-processo.consulta';

const ID_A = '11111111-1111-4111-8111-111111111111';
const rota = (id: string) => `/api/selecao/processos-seletivos/${id}/indicadores`;
const FRASE = 'Carregando indicadores…';

class Cenario {
  readonly estadoDasPermissoes = signal('carregada');
  readonly codigosPermitidos = signal<readonly string[]>([]);
  readonly http: HttpTestingController;
  readonly fixture;
  readonly consulta: IndicadoresDoProcessoConsulta;
  constructor() {
    this.configurar();
    this.http = TestBed.inject(HttpTestingController);
    this.fixture = TestBed.createComponent(IndicadoresDoProcessoComponent);
    this.consulta = this.fixture.debugElement.injector.get(IndicadoresDoProcessoConsulta);
  }
  private permissoes() {
    return {
      estado: () => this.estadoDasPermissoes(),
      tem: (codigo: string) => this.codigosPermitidos().includes(codigo),
    };
  }
  private configurar(): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: UserContextService, useValue: { user: () => ({ id: 'usuario-a' }) } },
        { provide: PermissoesService, useValue: this.permissoes() },
      ],
    });
  }
  get tela(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }
  async atualizarTela(): Promise<void> {
    await Promise.resolve();
    this.fixture.detectChanges();
    TestBed.tick();
  }
  async mostrar(id: string): Promise<void> {
    this.fixture.componentRef.setInput('processo', { id, situacao: { codigo: 'PUBLICADO' } });
    await this.atualizarTela();
  }
  async responder(id: string): Promise<void> {
    this.http.expectOne(rota(id)).flush({
      processoSeletivoId: id,
      consultadoEm: '2026-01-15T12:00:00Z',
      indicadores: [],
      _links: { self: rota(id), processo: `/api/selecao/processos-seletivos/${id}` },
    });
    await this.atualizarTela();
  }
  botao(rotulo: string): HTMLButtonElement | undefined {
    return Array.from(this.tela.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(rotulo),
    );
  }
}

function verificarMotivoEFoco(c: Cenario): void {
  const botao = c.botao('Atualizar')!;
  const id = botao.getAttribute('aria-describedby')!;
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  expect(botao.hasAttribute('disabled')).toBe(false);
  expect(id).toBeTruthy();
  document.body.appendChild(c.tela);
  expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
  expect(c.tela.querySelector(`[id="${id}"]`)?.textContent).toContain(FRASE);
  expect(botao.tabIndex).not.toBe(-1);
  botao.focus();
  expect(document.activeElement).toBe(botao);
}

function verificarFoco(c: Cenario, botao: HTMLButtonElement): void {
  expect(c.botao('Atualizar')).toBe(botao);
  expect(document.activeElement).toBe(botao);
}

function verificarDisponivel(c: Cenario, botao: HTMLButtonElement): void {
  expect(c.consulta.situacao().estado).toBe('lido');
  verificarFoco(c, botao);
  expect(botao.hasAttribute('aria-disabled')).toBe(false);
  expect(botao.hasAttribute('aria-describedby')).toBe(false);
  expect(botao.hasAttribute('disabled')).toBe(false);
}

async function verificarDuranteLeitura(c: Cenario, botao: HTMLButtonElement): Promise<void> {
  botao.click();
  await c.atualizarTela();
  expect(c.consulta.situacao().estado).toBe('lendo');
  verificarFoco(c, botao);
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  expect(botao.getAttribute('aria-describedby')).toBeTruthy();
}

describe('Motivo da atualização dos indicadores', () => {
  let c: Cenario;
  beforeEach(() => {
    c = new Cenario();
  });
  afterEach(() => {
    c.tela.remove();
    c.http.verify({ ignoreCancelled: true });
  });

  it.each(['aguardando', 'lendo'])('explica e bloqueia a atualização em %s', async (estado) => {
    if (estado === 'aguardando') c.estadoDasPermissoes.set('carregando');
    else c.codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await c.mostrar(ID_A);
    expect(c.consulta.situacao().estado).toBe(estado);
    const pedido = estado === 'lendo' ? c.http.expectOne(rota(ID_A)) : null;
    verificarMotivoEFoco(c);
    const botao = c.botao('Atualizar')!;
    botao.click();
    await c.atualizarTela();
    c.http.expectNone(rota(ID_A));
    expect(pedido?.cancelled).not.toBe(true);
    c.tela.remove();
  });

  it('mantém o foco no mesmo botão durante a atualização', async () => {
    c.codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
    await c.mostrar(ID_A);
    await c.responder(ID_A);
    document.body.appendChild(c.tela);
    const botao = c.botao('Atualizar')!;
    botao.focus();
    verificarDisponivel(c, botao);
    await verificarDuranteLeitura(c, botao);
    await c.responder(ID_A);
    verificarDisponivel(c, botao);
  });
});
