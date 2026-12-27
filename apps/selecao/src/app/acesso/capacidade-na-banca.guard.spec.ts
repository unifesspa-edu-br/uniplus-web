import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  UrlTree,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { AuthService, MotivoDoAcessoNegadoService } from '@uniplus/shared-auth/bootstrap';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SEM_CAPACIDADES, podeEntrarNasNotasDoEnem } from './capacidades-na-banca';
import {
  capacidadeNaBancaDeRecursoGuard,
  capacidadeNaBancaGuard,
} from './capacidade-na-banca.guard';
import {
  CapacidadesNaBancaDoProcesso,
  type LeituraDeCapacidades,
} from './capacidades-na-banca.service';

const PROCESSO = '01960000-0000-7000-0000-000000000001';

describe('capacidadeNaBancaGuard', () => {
  const ler = vi.fn<(id: string) => Promise<LeituraDeCapacidades>>();
  let autenticado = true;
  let motivo: MotivoDoAcessoNegadoService;

  beforeEach(() => {
    autenticado = true;
    ler.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { authenticated: () => autenticado } },
        { provide: CapacidadesNaBancaDoProcesso, useValue: { ler } },
      ],
    });
    motivo = TestBed.inject(MotivoDoAcessoNegadoService);
  });

  function executar(id: string | null) {
    const rota = { paramMap: convertToParamMap(id === null ? {} : { id }) };
    return TestBed.runInInjectionContext(() =>
      capacidadeNaBancaGuard(podeEntrarNasNotasDoEnem)(rota as ActivatedRouteSnapshot),
    ) as Promise<boolean | UrlTree>;
  }
  const destino = (resultado: boolean | UrlTree) =>
    TestBed.inject(Router).serializeUrl(resultado as UrlTree);

  it('espera a leitura terminar antes de decidir, sem liberar nem negar antes', async () => {
    let terminar!: (leitura: LeituraDeCapacidades) => void;
    ler.mockReturnValue(new Promise((resolve) => (terminar = resolve)));
    let decidido = false;

    const decisao = executar(PROCESSO).then((resultado) => {
      decidido = true;
      return resultado;
    });
    await Promise.resolve();
    expect(decidido).toBe(false);

    terminar({
      estado: 'lida',
      capacidades: { ...SEM_CAPACIDADES, gerarEnvioAoInep: true },
    });
    expect(await decisao).toBe(true);
    expect(ler).toHaveBeenCalledWith(PROCESSO);
  });

  it('com a consulta indisponível, nega com a mensagem de nova tentativa', async () => {
    ler.mockResolvedValue({ estado: 'indisponivel', mensagem: 'x' });

    expect(destino(await executar(PROCESSO))).toBe('/acesso-negado');
    expect(motivo.motivo()).toBe(
      'Não foi possível confirmar o seu acesso agora. Tente de novo em instantes.',
    );
  });

  it('sem nenhuma capacidade, nega com o motivo de não ter acesso neste processo', async () => {
    ler.mockResolvedValue({ estado: 'lida', capacidades: SEM_CAPACIDADES });

    expect(destino(await executar(PROCESSO))).toBe('/acesso-negado');
    expect(motivo.motivo()).toBe('Você não tem acesso a esta tela neste processo seletivo.');
  });

  it('com a sessão recusada pela API, só impede a entrada: o redirecionamento é do interceptor', async () => {
    ler.mockResolvedValue({ estado: 'recusada' });

    expect(await executar(PROCESSO)).toBe(false);
    expect(motivo.motivo()).toBeNull();
  });

  it('sem sessão ou sem o identificador do processo, impede a entrada sem consultar', async () => {
    autenticado = false;
    expect(await executar(PROCESSO)).toBe(false);

    autenticado = true;
    expect(await executar(null)).toBe(false);
    expect(ler).not.toHaveBeenCalled();
  });
});

describe('capacidadeNaBancaDeRecursoGuard', () => {
  const ler = vi.fn<(id: string) => Promise<LeituraDeCapacidades>>();
  beforeEach(() => {
    ler.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { authenticated: () => true } },
        { provide: CapacidadesNaBancaDoProcesso, useValue: { ler } },
      ],
    });
  });
  it.each([
    ['fase', 'banca', false, true],
    ['outra', 'banca', false, false],
    ['fase', 'outra', false, false],
    ['fase', 'banca', true, true],
  ])(
    'confere fase e banca para cada forma de decisão',
    async (faseId, bancaId, individual, permitido) => {
      const banca = {
        faseId: 'fase',
        bancaId: 'banca',
        nome: 'Banca',
        podePresidir: false,
        decididoPorUmaPessoa: individual,
      };
      ler.mockResolvedValue({
        estado: 'lida',
        capacidades: { ...SEM_CAPACIDADES, bancasDeRecurso: [banca] },
      });
      const rota = { paramMap: convertToParamMap({ id: PROCESSO, faseId, bancaId }) };
      const resultado = await TestBed.runInInjectionContext(() =>
        capacidadeNaBancaDeRecursoGuard(rota as ActivatedRouteSnapshot),
      );
      expect(resultado === true).toBe(permitido);
    },
  );
});
