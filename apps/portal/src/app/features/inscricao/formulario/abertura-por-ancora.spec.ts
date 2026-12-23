import { ElementRef, type Signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import type { FormularioDoCandidatoComponent } from '@uniplus/shared-inscricao/formulario';
import { AberturaPorAncora } from './abertura-por-ancora';
import { PreenchimentoDosFormularios } from './preenchimento-dos-formularios';
import { SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import {
  CenarioDaInscricao,
  RESPONDIDA,
  botao,
  botaoDeEnvio,
  inscricao,
} from './inscricao-do-candidato.page.testing';
import { LeituraDaInscricao } from './leitura-da-inscricao';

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

describe('onde o foco termina na inscrição já enviada', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      numeroInscricao: '2027-000001',
    });
  });
  afterEach(() => cenario.encerrar());

  async function abrirPelo(fragment: string | null): Promise<HTMLElement> {
    TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { fragment } } });
    const tela = await cenario.abrir();
    await cenario.atenderOFormulario();
    return tela;
  }

  const aviso = (tela: HTMLElement): HTMLElement =>
    tela.querySelector('[role="group"][aria-label="Situação da inscrição"]') as HTMLElement;

  it('com o link do envio, no botão de envio, com o aviso ainda na tela', async () => {
    const tela = await abrirPelo('enviar-inscricao');

    expect(document.activeElement).toBe(botaoDeEnvio(tela));
    expect(aviso(tela).textContent).toContain('Inscrição enviada');
  });

  it.each([
    ['ancora-secao-dados-pessoais', 'Dados pessoais'],
    ['ancora-secao-endereco', 'Endereço'],
  ])('com o link %s, no título da seção', async (fragment, titulo) => {
    const tela = await abrirPelo(fragment);

    expect(document.activeElement).not.toBe(aviso(tela));
    expect(document.activeElement?.tagName).toMatch(/^H[1-6]$/);
    expect(document.activeElement?.textContent).toContain(titulo);
  });

  it('com o link do envio e o prazo de correção encerrado, no aviso', async () => {
    cenario.servico.inscricao = {
      ...cenario.servico.inscricao,
      prazoDaCorrecao: {
        fim: '2026-12-10T12:00:00Z',
        fusoHorario: { id: 'America/Belem', nome: 'Belém' },
        aberto: false,
      },
    };

    const tela = await abrirPelo('enviar-inscricao');

    expect(document.activeElement).toBe(aviso(tela));
  });

  it('com o link já atendido, a inscrição lida de novo leva o foco ao aviso', async () => {
    const tela = await abrirPelo('enviar-inscricao');
    cenario.fixture.debugElement.injector.get(LeituraDaInscricao).recarregar();

    await cenario.atenderOFormulario();
    await cenario.atenderOFormulario();

    expect(document.activeElement).toBe(aviso(tela));
  });

  it.each([
    ['sem link', null],
    ['com link desconhecido', 'ancora-secao-inexistente'],
  ])('%s, no aviso da situação', async (_caso, fragment) => {
    const tela = await abrirPelo(fragment);

    expect(document.activeElement).toBe(aviso(tela));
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
