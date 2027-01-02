import {
  ModoDeDeliberacao,
  PapelDaBancaCodigo,
  type BancaDeAvaliacaoDto,
} from '@uniplus/shared-data/selecao';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter, type Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import {
  CAPACIDADES_DO_TESTE,
  capacidadesDoTeste,
} from '../../acesso/capacidades-na-banca.testing';
import { appRoutes } from '../../app.routes';

const saidaPermitida = vi.fn(() => true);

/** Ocupa o lugar de todas as telas; a guarda de saída chama `confirmarSaida` na que está aberta. */
@Component({ template: '<router-outlet />', imports: [RouterOutlet] })
class TelaVazia {
  readonly confirmarSaida = saidaPermitida;
}

/**
 * As rotas reais sem as telas: o teste é das guardas. Trocar os componentes aqui, e não com
 * `vi.mock`, vale também quando outro arquivo de teste já carregou as telas no mesmo processo.
 */
function semTelas(rotas: Routes): Routes {
  return rotas.map(({ component, loadComponent, children, ...rota }) => ({
    ...rota,
    ...((component ?? loadComponent) ? { component: TelaVazia } : {}),
    ...(children ? { children: semTelas(children) } : {}),
  }));
}

const URL = '/processo-seletivo/abc/fases/f/etapas/e/bancas/b/analise-documental';
const BANCA: BancaDeAvaliacaoDto = {
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  nome: 'Banca',
  podeConduzir: false,
  papel: PapelDaBancaCodigo.AVALIA_O_MERITO,
  modoDeDeliberacao: ModoDeDeliberacao.ATO_INDIVIDUAL,
};

const URL_DA_PRE_ANALISE = URL.replace('analise-documental', 'pre-analise');
const PRE_ANALISE: BancaDeAvaliacaoDto = {
  ...BANCA,
  papel: PapelDaBancaCodigo.CONFERE_E_PEDE_REENVIO,
};

const URL_DA_VOTACAO = URL.replace('analise-documental', 'votacao');
const QUE_VOTA = { ...BANCA, modoDeDeliberacao: ModoDeDeliberacao.COLEGIADA_COM_VOTACAO as const };

describe('rotas da banca de avaliação', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(semTelas(appRoutes)),
        CAPACIDADES_DO_TESTE,
        { provide: AuthService, useValue: { authenticated: () => true, sessao: () => 'pessoa:1' } },
        { provide: PermissoesService, useValue: { tem: () => false, temAlguma: () => false } },
      ],
    });
  });

  it.each([
    ['abre para quem avalia em banca do processo, sem permissão de configurar', [BANCA], URL],
    ['nega a quem não avalia em banca do processo', [], '/acesso-negado'],
  ])('%s', async (_regra, bancasDeAvaliacao, destino) => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao });
    const router = TestBed.inject(Router);

    await router.navigateByUrl(URL);

    expect(router.url).toBe(destino);
  });

  it.each([
    ['o cadastro aberto exige a mesma capacidade da lista', [], '/acesso-negado'],
    ['o cadastro aberto abre para quem avalia em banca do processo', [BANCA], `${URL}/a1`],
  ])('%s', async (_regra, bancasDeAvaliacao, destino) => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao });
    const router = TestBed.inject(Router);

    await router.navigateByUrl(`${URL}/a1`);

    expect(router.url).toBe(destino);
  });

  it.each([
    ['a lista da pré-análise abre para essa banca', PRE_ANALISE, URL_DA_PRE_ANALISE, true],
    ['o cadastro em pré-análise também', PRE_ANALISE, `${URL_DA_PRE_ANALISE}/a1`, true],
    ['a banca de análise não entra na pré-análise', BANCA, URL_DA_PRE_ANALISE, false],
    ['a banca de pré-análise não entra na análise documental', PRE_ANALISE, URL, false],
    ['a lista da votação abre para a banca que vota', QUE_VOTA, URL_DA_VOTACAO, true],
    ['o cadastro em votação também', QUE_VOTA, `${URL_DA_VOTACAO}/a1`, true],
    ['a banca de análise não entra na votação', BANCA, URL_DA_VOTACAO, false],
    ['nem no cadastro em votação', BANCA, `${URL_DA_VOTACAO}/a1`, false],
    ['a banca que vota não entra na análise documental', QUE_VOTA, URL, false],
    ['as pré-análises abrem para a banca de análise', BANCA, `${URL}/a1/pre-analises`, true],
    ['e para a banca que vota', QUE_VOTA, `${URL_DA_VOTACAO}/a1/pre-analises`, true],
    ['a banca que vota não as abre pela análise', QUE_VOTA, `${URL}/a1/pre-analises`, false],
    ['a de análise não as abre pela votação', BANCA, `${URL_DA_VOTACAO}/a1/pre-analises`, false],
    ['a de pré-análise não as abre', PRE_ANALISE, `${URL}/a1/pre-analises`, false],
  ])('%s', async (_regra, banca, endereco, permitido) => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao: [banca] });
    const router = TestBed.inject(Router);

    await router.navigateByUrl(endereco);

    expect(router.url).toBe(permitido ? endereco : '/acesso-negado');
  });

  it.each([
    ['do cadastro aberto', BANCA, `${URL}/a1`],
    ['das pré-análises', BANCA, `${URL}/a1/pre-analises`],
    ['das pré-análises pela votação', QUE_VOTA, `${URL_DA_VOTACAO}/a1/pre-analises`],
  ])('sair %s passa pela guarda do texto não enviado', async (_caso, banca, endereco) => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao: [banca] });
    const router = TestBed.inject(Router);
    const tela = await RouterTestingHarness.create();
    await tela.navigateByUrl(endereco);
    saidaPermitida.mockClear().mockReturnValueOnce(false);

    await router.navigateByUrl('/acesso-negado');

    expect(saidaPermitida).toHaveBeenCalled();
    expect(router.url).toBe(endereco);
  });
});
