import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  UserContextService,
  PermissoesService,
  type EstadoDasPermissoes,
} from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { criarUsuarioStub, FERNANDA, PROCESSO_ID } from './inscricoes-do-processo.testing';
import { InscricoesDoProcessoComponent } from './inscricoes-do-processo.component';

const BASE = 'http://localhost:5000';
const OUTRO_PROCESSO = '01960000-0000-7000-0000-0000000005bb';
const listaDe = (processoId: string) =>
  `${BASE}/api/selecao/processos-seletivos/${processoId}/inscricoes`;

const estado = signal<EstadoDasPermissoes>('carregada');
const concedidas = signal<readonly string[]>([]);
const permissoesStub = {
  estado,
  temAlguma: (...codigos: string[]) => codigos.some((codigo) => concedidas().includes(codigo)),
};

describe('InscricoesDoProcessoComponent — acesso e troca de processo', () => {
  let fixture: ComponentFixture<InscricoesDoProcessoComponent>;
  let controller: HttpTestingController;

  beforeEach(() => {
    estado.set('carregada');
    concedidas.set(['selecao:inscricoes:consultar']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: PermissoesService, useValue: permissoesStub },
        { provide: UserContextService, useValue: criarUsuarioStub() },
      ],
    });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const texto = (): string => host().textContent ?? '';

  async function propagar(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  }

  async function criar(processoId = PROCESSO_ID): Promise<void> {
    fixture = TestBed.createComponent(InscricoesDoProcessoComponent);
    fixture.componentRef.setInput('processoId', processoId);
    fixture.detectChanges();
    await propagar();
  }

  it('sem a permissão de consultar, diz acesso negado e não consulta', async () => {
    concedidas.set(['selecao:processos:acompanhar']);
    await criar();

    controller.expectNone(() => true);
    expect(texto()).toContain('Acesso negado');
    expect(texto()).not.toContain('Nenhuma inscrição enviada');
    expect(host().querySelector('table, ui-list-footer')).toBeNull();
  });

  it('com a lista de permissões indisponível, não consulta', async () => {
    estado.set('indisponivel');
    await criar();

    controller.expectNone(() => true);
    expect(texto()).toContain('Acesso negado');
  });

  it('espera as permissões carregarem para consultar, sem dizer acesso negado antes', async () => {
    estado.set('carregando');
    await criar();

    controller.expectNone(() => true);
    expect(texto()).toContain('Verificando o acesso às inscrições');
    expect(texto()).not.toContain('Acesso negado');

    estado.set('carregada');
    await propagar();
    controller.expectOne((r) => r.url === listaDe(PROCESSO_ID)).flush([]);
    await propagar();

    expect(texto()).toContain('Nenhuma inscrição enviada');
  });

  it('a recusa da API (403) é acesso negado, sem nova tentativa nem lista vazia', async () => {
    await criar();
    controller
      .expectOne((r) => r.url === listaDe(PROCESSO_ID))
      .flush({ title: 'Proibido', status: 403 }, { status: 403, statusText: 'Forbidden' });
    await propagar();

    expect(texto()).toContain('Acesso negado');
    expect(texto()).not.toContain('Tentar novamente');
    expect(texto()).not.toContain('Nenhuma inscrição enviada');
    expect(host().querySelector('table')).toBeNull();
  });

  it('ao trocar de processo, não mostra linhas nem cursores do anterior', async () => {
    await criar();
    controller
      .expectOne((r) => r.url === listaDe(PROCESSO_ID))
      .flush([FERNANDA], {
        headers: { Link: `<${listaDe(PROCESSO_ID)}?cursor=A&direction=next>; rel="next"` },
      });
    await propagar();
    expect(host().querySelectorAll('tbody tr')).toHaveLength(1);

    fixture.componentRef.setInput('processoId', OUTRO_PROCESSO);
    await propagar();

    const doOutro = controller.expectOne((r) => r.url === listaDe(OUTRO_PROCESSO));
    expect(doOutro.request.params.has('cursor')).toBe(false);
    expect(host().querySelector('table')).toBeNull();
    expect(texto()).not.toContain(FERNANDA.numeroInscricao ?? '');
    doOutro.flush([]);
    await propagar();
  });
});
