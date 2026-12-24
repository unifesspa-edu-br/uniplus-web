import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import {
  AceitesPendentes,
  AuthService,
  MotivoDoAcessoNegadoService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { criarUsuarioStub } from '../../inscricoes/inscricoes-do-processo.testing';
import { CAUSAS_DO_VOCABULARIO } from '../causas-do-vocabulario.testing';
import { responderNomeDoProcesso } from '../classificacao.testing';
import { PendenciasDoCalculoPage } from './pendencias-do-calculo.page';

const BASE = 'http://localhost:5000';
const ROTA = `${BASE}/api/selecao/processos-seletivos/processo/produtos-previstos/produto/calculos-da-classificacao/pendencias`;

const CONFLITO = {
  inscricaoId: 'inscricao-1',
  numeroInscricao: '2027-000101',
  cursos: [
    { ofertaCursoOrigemId: 'curso-1', nome: 'Medicina' },
    { ofertaCursoOrigemId: 'curso-2', nome: 'Direito' },
  ],
  edicoes: ['2025', '2026'],
};

describe('PendenciasDoCalculoPage', () => {
  let fixture: ComponentFixture<PendenciasDoCalculoPage>;
  let controller: HttpTestingController;
  let pedirAceite: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    pedirAceite = vi.fn();
    TestBed.configureTestingModule({
      imports: [PendenciasDoCalculoPage],
      providers: [
        provideHttpClient(withInterceptors([authErrorInterceptor, apiResultInterceptor])),
        { provide: AuthService, useValue: {} },
        { provide: AceitesPendentes, useValue: { solicitar: pedirAceite } },
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: UserContextService, useValue: criarUsuarioStub() },
      ],
    });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const texto = (): string => host().textContent?.replace(/\s+/g, ' ') ?? '';
  const situacao = (): string =>
    host().querySelector('p[role="status"]')?.textContent?.trim() ?? '';
  const colunas = (): string[] =>
    Array.from(host().querySelectorAll('th'), (th) => th.textContent?.trim() ?? '');

  async function propagar(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  }

  async function abrir(causa?: string): Promise<void> {
    await abrirSemOVocabulario(causa);
    vocabulario().flush(CAUSAS_DO_VOCABULARIO);
    await propagar();
  }

  const vocabulario = () =>
    controller.expectOne((r) => r.url.endsWith('/vocabularios/causas-pendencia-calculo'));

  async function abrirSemOVocabulario(causa?: string): Promise<void> {
    fixture = TestBed.createComponent(PendenciasDoCalculoPage);
    fixture.componentRef.setInput('id', 'processo');
    fixture.componentRef.setInput('produtoId', 'produto');
    fixture.componentRef.setInput('causa', causa);
    await propagar();
    responderNomeDoProcesso(controller);
    await propagar();
  }

  const pedido = () => controller.expectOne((r) => r.url === ROTA);

  async function responder(
    linhas: readonly object[],
    headers: Record<string, string> = {},
  ): Promise<void> {
    pedido().flush(linhas, { headers: { 'X-Total-Count': `${linhas.length}`, ...headers } });
    await propagar();
  }

  async function recusar(status: number, corpo: object): Promise<void> {
    pedido().flush(
      { type: 'about:blank', title: 'Recusa', status, traceId: 't', ...corpo },
      { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await propagar();
  }

  it.each([undefined, 'CAUSA_QUE_NAO_EXISTE'])(
    'com a causa %s pede uma escolha, sem consultar nada',
    async (causa) => {
      await abrir(causa);

      controller.expectNone((r) => r.url === ROTA);
      expect(texto()).toContain('Escolha uma causa para ver as inscrições');
      expect(host().querySelector('select')?.value).toBe('');
    },
  );

  it('mostra no campo a descrição que o vocabulário dá à causa escolhida', async () => {
    await abrir('SEM_MODALIDADE');
    await responder([]);

    expect(host().querySelector('select')?.value).toBe('SEM_MODALIDADE');
    expect(texto()).toContain('Explicação de «Sem modalidade de concorrência».');
  });

  it('sem o vocabulário, não mostra a lista e oferece tentar de novo', async () => {
    await abrirSemOVocabulario('SEM_MODALIDADE');
    pedido().flush([CONFLITO]);
    vocabulario().flush(
      { type: 'about:blank', title: 'Falhou', status: 500, code: 'x', traceId: 't' },
      { status: 500, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await propagar();

    expect(host().querySelector('table')).toBeNull();
    expect(texto()).toContain('Não foi possível carregar');
  });

  it('lista as inscrições da causa, com os cursos na ordem recebida e as edições', async () => {
    await abrir('CONFLITO_DO_INEP');
    const primeira = pedido();
    expect(primeira.request.params.get('causa')).toBe('CONFLITO_DO_INEP');
    expect(primeira.request.params.get('include_total')).toBe('true');
    primeira.flush([CONFLITO], { headers: { 'X-Total-Count': '12' } });
    await propagar();

    expect(Array.from(host().querySelectorAll('li'), (li) => li.textContent?.trim())).toEqual([
      'Medicina',
      'Direito',
    ]);
    expect(colunas()).toEqual(['Inscrição', 'Cursos', 'Edições do ENEM']);
    expect(texto()).toContain('2025, 2026');
    expect(situacao()).toBe(
      'Conflito do INEP sem decisão: 12 inscrições no total, 1 nesta página.',
    );
    expect(host().querySelector('select')?.value).toBe('CONFLITO_DO_INEP');
  });

  it('não mostra a coluna de edições na causa que nunca as traz', async () => {
    await abrir('SEM_MODALIDADE');
    await responder([{ ...CONFLITO, edicoes: [] }]);

    expect(colunas()).toEqual(['Inscrição', 'Cursos']);
  });

  it('diz que não há nota em nenhuma edição quando a linha de nota ausente vem sem ela', async () => {
    await abrir('NOTA_AUSENTE');
    await responder([{ ...CONFLITO, edicoes: [] }]);

    expect(texto()).toContain('Sem nota em nenhuma edição do ENEM');
  });

  it('cita a causa quando não há pendência dela, e não diz que já dá para calcular', async () => {
    await abrir('DADO_DE_DESEMPATE_AUSENTE');
    await responder([]);

    expect(texto()).toContain('Nenhuma inscrição sem dado de desempate.');
    expect(texto()).toContain('só aparece nos cursos em que ninguém tem outra pendência');
    expect(host().querySelector('table')).toBeNull();
    expect(situacao()).toBe('');
  });

  it('mostra a explicação da API na recusa de uma só causa, sem lista nem paginação', async () => {
    await abrir('SEM_MODALIDADE');
    await recusar(422, {
      code: 'uniplus.selecao.notas_do_enem.inscricoes_em_andamento',
      title: 'Inscrições ainda abertas',
      detail: 'O período de inscrição ainda não terminou.',
    });

    expect(texto()).toContain('Não é possível consultar as pendências');
    expect(texto()).toContain('O período de inscrição ainda não terminou.');
    expect(host().querySelector('ui-list-footer')).toBeNull();
    expect(host().querySelector('ui-falha-de-leitura [role="alert"]')).toBeNull();
  });

  it('mostra todos os motivos da recusa, na ordem da API', async () => {
    await abrir('SEM_MODALIDADE');
    await recusar(422, {
      code: 'uniplus.validation.failed',
      errors: [
        { code: 'uniplus.selecao.a', message: 'As inscrições ainda estão abertas.' },
        { code: 'uniplus.selecao.b', message: 'O sistema não calcula este edital.' },
      ],
    });

    const motivos = Array.from(
      host().querySelectorAll('ui-recusa-do-campo p > span:first-child'),
      (span) => span.textContent,
    );
    expect(motivos).toEqual([
      'As inscrições ainda estão abertas.',
      'O sistema não calcula este edital.',
    ]);
  });

  it('leva ao acesso negado, com o motivo da API, quem não pode atuar no processo', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const motivo = 'Quem está inscrito neste processo não pode atuar nele.';

    await abrir('SEM_MODALIDADE');
    await recusar(403, { code: 'uniplus.auth.impedido_por_inscricao_no_processo', detail: motivo });

    expect(navegar).toHaveBeenCalledWith(['/acesso-negado']);
    expect(TestBed.inject(MotivoDoAcessoNegadoService).motivo()).toBe(motivo);
  });

  it('com o aceite do termo pendente, pede o aceite e diz a recusa na tela', async () => {
    const code = 'uniplus.auth.aceite_do_termo_de_confidencialidade_pendente';

    await abrir('SEM_MODALIDADE');
    await recusar(403, { code, title: 'Aceite pendente' });

    expect(pedirAceite).toHaveBeenCalledOnce();
    expect(texto()).toContain('Sem permissão para esta consulta');
    expect(texto()).toContain('Aceite pendente');
    expect(host().querySelector('table')).toBeNull();
  });

  it('diz que não encontrou o item, sem dizer se falta permissão', async () => {
    await abrir('SEM_MODALIDADE');
    await recusar(404, { code: 'uniplus.selecao.processo_seletivo.nao_encontrado' });

    expect(texto()).toContain('O item não existe ou não está disponível para você.');
    expect(host().querySelector('table')).toBeNull();
  });

  it('oferece tentar de novo na falha do servidor, e repete a consulta', async () => {
    await abrir('SEM_MODALIDADE');
    await recusar(500, { code: 'uniplus.internal', title: 'Erro interno', detail: 'pilha' });

    expect(texto()).toContain('Erro interno');
    expect(texto()).not.toContain('pilha');
    const repetir = Array.from(host().querySelectorAll('button')).find((botao) =>
      botao.textContent?.includes('Tentar novamente'),
    );
    repetir?.click();
    await propagar();
    await responder([CONFLITO]);
  });

  it('pede a página seguinte pelo cursor, e recomeça da primeira ao trocar a causa', async () => {
    await abrir('CONFLITO_DO_INEP');
    await responder([CONFLITO], { Link: `<${ROTA}?cursor=SEGUINTE&direction=next>; rel="next"` });
    const proximo = Array.from(host().querySelectorAll('button')).find(
      (botao) => botao.textContent?.trim() === 'Próximo',
    );
    proximo?.click();
    await propagar();
    const segunda = pedido();
    expect(segunda.request.params.get('cursor')).toBe('SEGUINTE');
    expect(segunda.request.params.has('include_total')).toBe(false);
    segunda.flush([CONFLITO]);
    await propagar();

    fixture.componentRef.setInput('causa', 'SEM_MODALIDADE');
    await propagar();
    const outra = pedido();
    expect(outra.request.params.has('cursor')).toBe(false);
    expect(outra.request.params.get('causa')).toBe('SEM_MODALIDADE');
    outra.flush([]);
    await propagar();
  });

  const botao = (nome: string): HTMLButtonElement | undefined =>
    Array.from(host().querySelectorAll('button')).find((b) => b.textContent?.trim() === nome);

  async function abrirComPaginaSeguinte(): Promise<void> {
    await abrir('CONFLITO_DO_INEP');
    pedido().flush([CONFLITO], {
      headers: { Link: `<${ROTA}?cursor=SEGUINTE&direction=next>; rel="next"` },
    });
    await propagar();
  }

  it('não repete o pedido da página seguinte enquanto ela não chega', async () => {
    await abrirComPaginaSeguinte();

    botao('Próximo')?.click();
    await propagar();
    botao('Próximo')?.click();
    await propagar();

    const seguinte = pedido();
    expect(seguinte.cancelled).toBe(false);
    seguinte.flush([CONFLITO]);
    await propagar();
  });

  it('não diz que não há pendência quando a página seguinte volta vazia', async () => {
    await abrirComPaginaSeguinte();
    botao('Próximo')?.click();
    await propagar();
    pedido().flush([]);
    await propagar();

    expect(texto()).toContain('Esta página ficou sem inscrições');
    expect(texto()).not.toContain('Nenhuma inscrição com conflito');

    botao('Voltar à primeira página')?.click();
    await propagar();
    const primeira = pedido();
    expect(primeira.request.params.has('cursor')).toBe(false);
    primeira.flush([CONFLITO], { headers: { 'X-Total-Count': '1' } });
    await propagar();
  });

  it('leva a causa escolhida no campo para o endereço', async () => {
    await abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const campo = host().querySelector('select') as HTMLSelectElement;
    campo.value = 'NOTA_DIVERGENTE';
    campo.dispatchEvent(new Event('change'));

    expect(navegar).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { causa: 'NOTA_DIVERGENTE' } }),
    );
  });
});
