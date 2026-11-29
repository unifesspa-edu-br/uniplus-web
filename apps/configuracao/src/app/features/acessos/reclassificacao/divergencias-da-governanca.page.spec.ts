import { HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { map, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  AUTORIZACAO_BASE_PATH,
  type DivergenciaDaGovernancaDto,
} from '@uniplus/shared-data/autorizacao';
import { CLASSIFICACAO_DE_PROTECAO, ok, recusa, recusaPeloInterceptor } from '../testes';
import { DivergenciasDaGovernancaPage } from './divergencias-da-governanca.page';
import { TIPO_DE_DIVERGENCIA } from './reclassificacao.testing';

const FALTANTE: DivergenciaDaGovernancaDto = {
  id: 'd1',
  perfilId: 'p1',
  perfilNome: 'Gestão de acessos',
  codigo: 'autorizacao:perfis:manter',
  tipo: TIPO_DE_DIVERGENCIA.COMPOSICAO_FALTANTE,
  classificacaoAnterior: null,
  classificacaoNova: null,
  deUnidadeAnterior: null,
  deUnidadeNovo: null,
  instante: '2026-11-09T15:00:00Z',
};
const CLASSE: DivergenciaDaGovernancaDto = {
  ...FALTANTE,
  id: 'd2',
  perfilId: 'p2',
  perfilNome: 'Proteção de dados',
  tipo: TIPO_DE_DIVERGENCIA.CLASSIFICACAO,
  classificacaoAnterior: CLASSIFICACAO_DE_PROTECAO.INTERNO,
  classificacaoNova: CLASSIFICACAO_DE_PROTECAO.PESSOAL,
};
const ESCOPO: DivergenciaDaGovernancaDto = {
  ...FALTANTE,
  id: 'd3',
  tipo: TIPO_DE_DIVERGENCIA.ESCOPO,
  deUnidadeAnterior: false,
  deUnidadeNovo: true,
};

describe('DivergenciasDaGovernancaPage', () => {
  const leitura = vi.fn();
  const concedidasAgora = signal<readonly string[]>([]);
  const assentar = async (fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) => {
    await new Promise((resolver) => setTimeout(resolver));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  function provedores() {
    const temAlguma = (...c: string[]) => c.some((x) => concedidasAgora().includes(x));
    return [
      { provide: AUTORIZACAO_BASE_PATH, useValue: 'http://api.test' },
      provideHttpClient(
        withInterceptors([
          (req) => leitura(req.url).pipe(map((body: unknown) => new HttpResponse({ body }))),
        ]),
      ),
      { provide: NotificationService, useValue: { success: vi.fn(), errorFromProblem: vi.fn() } },
      { provide: PermissoesService, useValue: { temAlguma } },
    ];
  }

  async function abrir(
    corpo: unknown,
    concedidas: readonly string[] = [PERMISSAO.autorizacao.perfisManter],
  ) {
    leitura.mockReturnValue(of(corpo));
    concedidasAgora.set(concedidas);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), ...provedores()],
    });
    const fixture = TestBed.createComponent(DivergenciasDaGovernancaPage);
    await assentar(fixture);
    return { fixture, host: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
  });

  it('lê as divergências da rota da governança', async () => {
    await abrir(ok([FALTANTE]));

    expect(leitura).toHaveBeenCalledWith('http://api.test/api/autorizacao/governanca/divergencias');
  });

  it('mostra cada divergência com o perfil, a permissão, o tipo e os valores na linguagem do tipo', async () => {
    const { host } = await abrir(ok([FALTANTE, CLASSE, ESCOPO]));

    const linhas = [...host.querySelectorAll('tbody tr')].map((l) => l.textContent ?? '');
    expect(linhas).toHaveLength(3);
    expect(linhas[0]).toContain('Composição faltante');
    expect(linhas[0]).toContain('—');
    expect(linhas[1]).toContain('Classificação');
    expect(linhas[1]).toContain('Interno');
    expect(linhas[1]).toContain('Pessoal');
    expect(linhas[1]).not.toMatch(/INTERNO|PESSOAL|null|undefined/);
    expect(linhas[2]).toContain('Instituição');
    expect(linhas[2]).toContain('Unidade');
    expect(linhas[2]).not.toMatch(/true|false|null|undefined/i);
    expect(linhas[0]).toContain('09/11/2026, 12:00');
  });

  it('mostra o traço no lado sem valor, sem escrever "null"', async () => {
    const semLadoNovo: DivergenciaDaGovernancaDto = { ...ESCOPO, id: 'd4', deUnidadeNovo: null };
    const { host } = await abrir(ok([semLadoNovo]));

    const celulas = [...host.querySelectorAll('tbody td')].map((celula) =>
      celula.textContent?.trim(),
    );
    expect(celulas).toContain('Instituição');
    expect(celulas).toContain('—');
    expect(host.textContent).not.toMatch(/null|undefined/);
  });

  it('linka o perfil para quem mantém ou aprova perfis, e só para essas pessoas', async () => {
    const mantem = await abrir(ok([FALTANTE]));
    expect(mantem.host.querySelector('tbody a')?.getAttribute('href')).toBe('/acessos/perfis/p1');
    TestBed.resetTestingModule();

    const aprova = await abrir(ok([FALTANTE]), [
      PERMISSAO.autorizacao.perfisAprovarProtecaoDeDados,
    ]);
    expect(aprova.host.querySelector('tbody a')?.getAttribute('href')).toBe('/acessos/perfis/p1');
    TestBed.resetTestingModule();

    const semPermissao = await abrir(ok([FALTANTE]), []);
    expect(semPermissao.host.querySelector('tbody a')).toBeNull();
    expect(semPermissao.host.textContent).toContain('Gestão de acessos');
  });

  it('mostra e esconde o link do perfil quando a permissão muda com a página aberta', async () => {
    const { fixture, host } = await abrir(ok([FALTANTE]), []);
    expect(host.querySelector('tbody a')).toBeNull();

    concedidasAgora.set([PERMISSAO.autorizacao.perfisManter]);
    await assentar(fixture);
    expect(host.querySelector('tbody a')?.getAttribute('href')).toBe('/acessos/perfis/p1');

    concedidasAgora.set([]);
    await assentar(fixture);
    expect(host.querySelector('tbody a')).toBeNull();
  });

  it('diz que não há divergência', async () => {
    const { host } = await abrir(ok([]));

    expect(host.textContent).toContain('Nenhuma divergência da governança foi encontrada.');
    expect(host.querySelector('table')).toBeNull();
  });

  it('com a leitura falha, oferece tentar novamente e não diz que não há divergência', async () => {
    const { host } = await abrir(recusa('uniplus.internal.unexpected', 500, 'Erro interno'));

    expect(host.textContent).not.toContain('Nenhuma divergência');
    expect(
      [...host.querySelectorAll('button')].some(
        (b) => b.textContent?.trim() === 'Tentar novamente',
      ),
    ).toBe(true);
  });

  it('mantém a mensagem de catálogo desatualizado na falha 5xx da leitura', async () => {
    const { host } = await abrir(
      recusaPeloInterceptor(
        'uniplus.autorizacao.catalogo.desatualizado',
        503,
        'Sistema em atualização',
      ),
    );

    expect(host.textContent).toContain('Sistema em atualização');
  });

  it('sem permissão, mostra a recusa sem nova tentativa', async () => {
    const { host } = await abrir(recusa('uniplus.forbidden', 403));

    expect(
      [...host.querySelectorAll('button')].some(
        (b) => b.textContent?.trim() === 'Tentar novamente',
      ),
    ).toBe(false);
  });
});
