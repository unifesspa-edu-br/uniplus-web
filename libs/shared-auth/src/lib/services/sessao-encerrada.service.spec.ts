import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RELOGIO } from '@uniplus/shared-core/relogio';
import { AtividadeDaPessoa } from './atividade-da-pessoa.service';
import { AuthService } from './auth.service';
import { IR_A_PAGINA_INICIAL_PUBLICA } from '../tokens/auth.tokens';
import { SessaoEncerrada } from './sessao-encerrada.service';

function preparar(agora = { valor: 1_000 }) {
  const ultimaAtividade = { valor: 0 };
  const encerrada = signal(false);
  const login = vi.fn(async () => undefined);
  const ir = vi.fn();
  const ultimaNavegacao = signal<unknown>(null);
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { sessaoEncerrada: encerrada, login } },
      {
        provide: Router,
        useValue: {
          url: '/processo-seletivo/abc?passo=4',
          currentNavigation: () => null,
          lastSuccessfulNavigation: ultimaNavegacao,
        },
      },
      { provide: IR_A_PAGINA_INICIAL_PUBLICA, useValue: ir },
      { provide: RELOGIO, useValue: () => new Date(agora.valor) },
      {
        provide: AtividadeDaPessoa,
        useValue: { houveDesde: (i: number) => ultimaAtividade.valor >= i },
      },
    ],
  });
  const sessao = TestBed.inject(SessaoEncerrada);
  return { sessao, login, encerrada, agora, ultimaAtividade, ir, ultimaNavegacao };
}

describe('SessaoEncerrada', () => {
  it('não abre o aviso enquanto a sessão está ativa', () => {
    const { sessao } = preparar();
    TestBed.tick();
    expect(sessao.aberto()).toBe(false);
  });

  it('abre o aviso quando a sessão termina', () => {
    const { sessao, encerrada } = preparar();

    encerrada.set(true);
    TestBed.tick();

    expect(sessao.aberto()).toBe(true);
  });

  it('abre o login voltando à mesma rota ao entrar novamente', () => {
    const { sessao, login, encerrada } = preparar();
    encerrada.set(true);
    TestBed.tick();

    sessao.entrarNovamente();

    expect(login).toHaveBeenCalledWith('/processo-seletivo/abc?passo=4');
  });

  it('usa o destino pendente e depois a navegação que o substituiu', async () => {
    const login = vi.fn();
    let iniciou!: () => void;
    const iniciouGuarda = new Promise<void>((resolve) => {
      iniciou = resolve;
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'pedida',
            canActivate: [
              () => {
                iniciou();
                return new Promise<boolean>(() => undefined);
              },
            ],
            children: [],
          },
          { path: 'outra', children: [] },
        ]),
        { provide: AuthService, useValue: { sessaoEncerrada: signal(true), login } },
        { provide: AtividadeDaPessoa, useValue: { houveDesde: () => false } },
        { provide: RELOGIO, useValue: () => new Date(0) },
        { provide: IR_A_PAGINA_INICIAL_PUBLICA, useValue: vi.fn() },
      ],
    });
    const router = TestBed.inject(Router);
    const sessao = TestBed.inject(SessaoEncerrada);
    void router.navigateByUrl('/pedida?passo=4');
    await iniciouGuarda;
    sessao.entrarNovamente();
    expect(login).toHaveBeenLastCalledWith('/pedida?passo=4');
    await router.navigateByUrl('/outra');
    sessao.entrarNovamente();
    expect(login).toHaveBeenLastCalledWith('/outra');
  });

  it('fecha o aviso ao dispensar, sem abrir o login', () => {
    const { sessao, login, encerrada, ir } = preparar();
    encerrada.set(true);
    TestBed.tick();

    sessao.dispensar();
    expect(ir).toHaveBeenCalledOnce();

    expect(sessao.aberto()).toBe(false);
    expect(login).not.toHaveBeenCalled();
  });

  it('com página aberta, mesmo com outra pendente, apenas fecha o aviso', () => {
    const { sessao, encerrada, ir, ultimaNavegacao } = preparar();
    ultimaNavegacao.set({});
    encerrada.set(true);
    TestBed.tick();
    sessao.dispensar();
    expect(sessao.aberto()).toBe(false);
    expect(ir).not.toHaveBeenCalled();
  });

  it('com Router real, conserva a página aberta enquanto outra está pendente', async () => {
    let iniciou!: () => void;
    const inicio = new Promise<void>((resolve) => {
      iniciou = resolve;
    });
    const ir = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'aberta', children: [] },
          {
            path: 'pendente',
            canActivate: [
              () => {
                iniciou();
                return new Promise<boolean>(() => undefined);
              },
            ],
            children: [],
          },
        ]),
        { provide: AuthService, useValue: { sessaoEncerrada: signal(true) } },
        { provide: AtividadeDaPessoa, useValue: { houveDesde: () => false } },
        { provide: RELOGIO, useValue: () => new Date(0) },
        { provide: IR_A_PAGINA_INICIAL_PUBLICA, useValue: ir },
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/aberta');
    const sessao = TestBed.inject(SessaoEncerrada);
    void router.navigateByUrl('/pendente');
    await inicio;
    TestBed.tick();
    sessao.dispensar();
    expect(sessao.aberto()).toBe(false);
    expect(ir).not.toHaveBeenCalled();
  });

  it.each(['parada', 'recusada'])(
    'primeira navegação %s leva à página pública',
    async (situacao) => {
      let iniciou!: () => void;
      const inicio = new Promise<void>((resolve) => {
        iniciou = resolve;
      });
      const ir = vi.fn();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([
            {
              path: 'pedida',
              canActivate: [
                () => {
                  iniciou();
                  return situacao === 'parada' ? new Promise<boolean>(() => undefined) : false;
                },
              ],
              children: [],
            },
          ]),
          { provide: AuthService, useValue: { sessaoEncerrada: signal(true) } },
          { provide: AtividadeDaPessoa, useValue: { houveDesde: () => false } },
          { provide: RELOGIO, useValue: () => new Date(0) },
          { provide: IR_A_PAGINA_INICIAL_PUBLICA, useValue: ir },
        ],
      });
      const router = TestBed.inject(Router);
      const sessao = TestBed.inject(SessaoEncerrada);
      const navegacao = router.navigateByUrl('/pedida');
      await inicio;
      if (situacao === 'recusada') await navegacao;
      sessao.dispensar();
      expect(ir).toHaveBeenCalledOnce();
    },
  );

  describe('reabrir', () => {
    function dispensada() {
      const contexto = preparar();
      contexto.encerrada.set(true);
      TestBed.tick();
      contexto.ultimaAtividade.valor = 1_000;
      contexto.sessao.dispensar();
      return contexto;
    }

    it('não reabre o aviso dispensado sem ação da pessoa, como no pedido automático', () => {
      const { sessao } = dispensada();

      sessao.reabrir();

      expect(sessao.aberto()).toBe(false);
    });

    it('reabre o aviso dispensado quando a pessoa age de novo', () => {
      const { sessao, ultimaAtividade } = dispensada();
      ultimaAtividade.valor = 5_000;

      sessao.reabrir();

      expect(sessao.aberto()).toBe(true);
    });
  });
});
