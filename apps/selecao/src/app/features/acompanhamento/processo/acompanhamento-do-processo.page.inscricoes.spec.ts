import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { snapshotVigente } from '../../processo-seletivo/notas-do-enem/notas-do-enem.testing';

import { CAPACIDADES_DO_TESTE } from '../../../acesso/capacidades-na-banca.testing';
import { PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SituacaoDoProcessoSeletivoCodigo,
  type InscricaoDoProcessoDto,
} from '@uniplus/shared-data/selecao';

import { criarUsuarioStub, FERNANDA } from '../../inscricoes/inscricoes-do-processo.testing';
import { AcompanhamentoDoProcessoPage } from './acompanhamento-do-processo.page';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const PROVISORIA = 'Não há informações de Inscrições disponíveis no momento';
const processoUrl = (id: string) => `/api/selecao/processos-seletivos/${id}`;
const listaUrl = (id: string) => `${processoUrl(id)}/inscricoes`;
const ehLista = (r: { url: string }) => r.url.endsWith('/inscricoes');

describe('AcompanhamentoDoProcessoPage — aba Inscrições', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let concedidas: ReturnType<typeof signal<readonly string[]>>;

  beforeEach(() => {
    concedidas = signal(['selecao:inscricoes:consultar']);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'acompanhamento/processos/:id', component: AcompanhamentoDoProcessoPage },
        ]),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        {
          provide: UserContextService,
          useValue: criarUsuarioStub(),
        },
        CAPACIDADES_DO_TESTE,
        {
          provide: PermissoesService,
          useValue: {
            estado: () => 'carregada',
            temAlguma: (...codigos: string[]) => codigos.some((c) => concedidas().includes(c)),
            tem: () => false,
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    try {
      http.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  const propagar = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
    harness.detectChanges();
  };
  const abrir = async (url: string) => {
    harness = await RouterTestingHarness.create(url);
    await propagar();
  };
  const responderProcesso = async (id: string, status = 200) => {
    http.expectOne(processoUrl(id)).flush(
      status === 200
        ? {
            id,
            nome: `Processo ${id.slice(0, 2)}`,
            situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
          }
        : {},
      { status, statusText: status === 200 ? 'OK' : 'Erro' },
    );
    await propagar();
    if (status === 200) {
      http.expectOne(`${processoUrl(id)}/snapshot-vigente`).flush(snapshotVigente());
      await propagar();
    } else {
      http.expectNone(`${processoUrl(id)}/snapshot-vigente`);
    }
  };
  const responderLista = async (id: string, itens: readonly InscricaoDoProcessoDto[]) => {
    http.expectOne((r) => r.url === listaUrl(id)).flush(itens);
    await propagar();
  };
  const tela = () => harness.routeNativeElement as HTMLElement;
  const clicarNaAba = async (codigo: string) => {
    tela().querySelector<HTMLButtonElement>(`#processo-aba-${codigo}`)?.click();
    await propagar();
  };
  const painel = () => tela().querySelector('#processo-painel-inscricoes');
  const url = () => TestBed.inject(Router).url;

  it('não consulta a lista em Acompanhamento; ao abrir Inscrições, consulta e endereça a aba', async () => {
    await abrir(`/acompanhamento/processos/${ID_A}`);
    await responderProcesso(ID_A);
    http.expectNone(ehLista);

    await clicarNaAba('inscricoes');
    await responderLista(ID_A, [FERNANDA]);

    expect(url()).toBe(`/acompanhamento/processos/${ID_A}?aba=inscricoes`);
    expect(painel()?.hasAttribute('hidden')).toBe(false);
    expect(painel()?.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(painel()?.textContent).not.toContain(PROVISORIA);
    expect(tela().querySelectorAll('h1')).toHaveLength(1);
    expect(tela().textContent).not.toContain('Voltar aos processos');
  });

  it('pelo endereço da aba, abre Inscrições e consulta só depois do processo lido', async () => {
    await abrir(`/acompanhamento/processos/${ID_A}?aba=inscricoes`);
    http.expectNone(ehLista);

    await responderProcesso(ID_A);
    await responderLista(ID_A, []);

    const selecionada = tela().querySelector('[role="tab"][aria-selected="true"]');
    expect(selecionada?.id).toBe('processo-aba-inscricoes');
    expect(painel()?.textContent).toContain('Nenhuma inscrição enviada');
  });

  it('ir a outra aba e voltar mantém a lista, sem consultar de novo', async () => {
    await abrir(`/acompanhamento/processos/${ID_A}?aba=inscricoes`);
    await responderProcesso(ID_A);
    await responderLista(ID_A, [FERNANDA]);

    await clicarNaAba('notas');
    http.expectOne(`${processoUrl(ID_A)}/snapshot-vigente`).flush(snapshotVigente());
    expect(url()).toBe(`/acompanhamento/processos/${ID_A}?aba=notas`);
    await clicarNaAba('inscricoes');

    http.expectNone(ehLista);
    expect(painel()?.querySelectorAll('tbody tr')).toHaveLength(1);
  });

  it('o processo recusado (403) não consulta a lista, mesmo pelo endereço da aba', async () => {
    await abrir(`/acompanhamento/processos/${ID_A}?aba=inscricoes`);
    await responderProcesso(ID_A, 403);

    http.expectNone(ehLista);
    expect(tela().textContent).toContain('Acesso negado');
  });

  it('sem a permissão de consultar inscrições, a aba diz acesso negado e não consulta', async () => {
    concedidas.set(['selecao:processos:acompanhar']);
    await abrir(`/acompanhamento/processos/${ID_A}?aba=inscricoes`);
    await responderProcesso(ID_A);

    http.expectNone(ehLista);
    expect(painel()?.textContent).toContain('Acesso negado');
    expect(painel()?.textContent).not.toContain(PROVISORIA);
  });

  it('outro processo não mostra as inscrições do anterior', async () => {
    await abrir(`/acompanhamento/processos/${ID_A}?aba=inscricoes`);
    await responderProcesso(ID_A);
    await responderLista(ID_A, [FERNANDA]);

    await harness.navigateByUrl(`/acompanhamento/processos/${ID_B}?aba=inscricoes`);
    await propagar();
    expect(tela().querySelector('tbody tr')).toBeNull();

    await responderProcesso(ID_B);
    await responderLista(ID_B, []);
    expect(tela().textContent).not.toContain(FERNANDA.numeroInscricao ?? '');
    expect(painel()?.textContent).toContain('Nenhuma inscrição enviada');
  });
});
