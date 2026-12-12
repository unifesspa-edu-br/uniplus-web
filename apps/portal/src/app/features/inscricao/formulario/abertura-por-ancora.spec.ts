import { ElementRef, type Signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import type { FormularioDoCandidatoComponent } from '@uniplus/shared-inscricao/formulario';
import { AberturaPorAncora } from './abertura-por-ancora';
import { PreenchimentoDosFormularios } from './preenchimento-dos-formularios';
import { CenarioDaInscricao, botao } from './inscricao-do-candidato.page.testing';

describe('abertura por âncora', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { fragment: 'enviar-inscricao' } },
    });
  });
  afterEach(() => cenario.encerrar());

  it('abre o último passo e leva o foco ao botão de envio', async () => {
    const focar = vi.spyOn(HTMLElement.prototype, 'focus');
    const tela = await cenario.abrir();
    await cenario.atenderOFormulario();
    const enviar = botao(tela, 'Enviar inscrição');
    expect(enviar).toBeDefined();
    expect(focar.mock.contexts).toContain(enviar);
  });
});

describe('resolução da abertura por âncora', () => {
  const irAoPasso = vi.fn();
  const irAoFormulario = vi.fn(
    (_codigo: string, abrir: (formulario: FormularioDoCandidatoComponent) => void) => {
      abrir(instancia);
    },
  );
  const pronto = vi.fn(() => true);
  const chaves = vi.fn(() => ['curso', 'secao-DADOS_PESSOAIS']);
  const instancia = {
    noProcesso: () => ({ codigo: 'A' }),
    navegacao: { chaves, irAoPasso },
  } as unknown as FormularioDoCandidatoComponent;
  const instancias = vi.fn(() => [instancia]) as unknown as Signal<
    readonly FormularioDoCandidatoComponent[]
  >;

  function acompanhar(fragment: string | null): void {
    TestBed.configureTestingModule({
      providers: [
        AberturaPorAncora,
        { provide: ActivatedRoute, useValue: { snapshot: { fragment } } },
        { provide: ElementRef, useValue: { nativeElement: document.createElement('div') } },
        { provide: PreenchimentoDosFormularios, useValue: { pronto, irAoFormulario } },
      ],
    });
    TestBed.runInInjectionContext(() => TestBed.inject(AberturaPorAncora).acompanhar(instancias));
    TestBed.tick();
  }

  beforeEach(() => vi.clearAllMocks());

  it('abre o passo da seção válida', () => {
    acompanhar('ancora-secao-dados-pessoais');
    expect(irAoFormulario).toHaveBeenCalledOnce();
    expect(irAoPasso).toHaveBeenCalledWith('secao-DADOS_PESSOAIS', undefined, false);
  });

  it.each([
    'ancora-secao-endereco',
    'ancora-secao-inexistente',
    'secao-dados-pessoais',
    'DADOS_PESSOAIS',
  ])('não abre seção escondida ou âncora desconhecida: %s', (fragmento) => {
    acompanhar(fragmento);
    expect(chaves).toHaveBeenCalled();
    expect(irAoFormulario).not.toHaveBeenCalled();
    expect(irAoPasso).not.toHaveBeenCalled();
  });

  it('sem fragmento não lê sinais nem abre formulário', () => {
    acompanhar(null);
    expect(pronto).not.toHaveBeenCalled();
    expect(instancias).not.toHaveBeenCalled();
    expect(chaves).not.toHaveBeenCalled();
    expect(irAoFormulario).not.toHaveBeenCalled();
  });
});
