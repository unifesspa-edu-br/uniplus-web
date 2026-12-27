import { ChangeDetectionStrategy, Component, ErrorHandler, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type ConvocacaoDaInscricaoDto,
  type FormularioDaConvocacaoResumoDto,
  type SituacaoDoPrazoDeEnvioCodigo,
  SituacaoDoPreenchimentoCodigo,
} from '@uniplus/shared-data/selecao';

import { aparelhoNoFuso } from '@uniplus/shared-testing';
import {
  ABERTO,
  CONVOCACAO,
  CenarioDaConvocacao,
  ENCERRADO,
  NAO_ABERTO,
  OUTRA_CONVOCACAO,
  PEDIDO,
  comEnvio,
  recusaDaApi,
} from './convocacao.testing';
import { ConvitesDaInscricaoComponent } from './convites-da-inscricao.component';

const SEM_RESPOSTA = 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.';
const PERIODO = 'De 03/02/2027, 09:00 até 04/02/2027, 18:00, horário de Belém';
const FISICA = 'Física, licenciatura, Marabá, noturno';

const COM_RASCUNHO: FormularioDaConvocacaoResumoDto = {
  ...ABERTO,
  situacao: { codigo: SituacaoDoPreenchimentoCodigo.RASCUNHO, rotulo: 'Rascunho' },
};

const convocacaoCom = (
  ...formularios: FormularioDaConvocacaoResumoDto[]
): ConvocacaoDaInscricaoDto => ({ ...CONVOCACAO, formularios });

@Component({
  standalone: true,
  imports: [ConvitesDaInscricaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Minhas inscrições</h1>
      <h2 #titulo tabindex="-1">PSR 2027</h2>
      <ptl-convites-da-inscricao [processoId]="processoId()" [destinoDoFoco]="titulo" />
    </main>
  `,
})
class InscricaoDeTesteComponent {
  readonly processoId = signal(PEDIDO.processoSeletivoId);
}

describe('ConvitesDaInscricaoComponent', () => {
  let cenario: CenarioDaConvocacao;
  let fixture: ComponentFixture<InscricaoDeTesteComponent>;
  let tela: HTMLElement;
  const erros = { handleError: vi.fn() };

  beforeEach(() => {
    erros.handleError.mockClear();
    cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({
      providers: [
        ...cenario.provedores(),
        provideRouter([]),
        { provide: ErrorHandler, useValue: erros },
      ],
    });
    fixture = TestBed.createComponent(InscricaoDeTesteComponent);
    tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
    fixture.detectChanges();
  });

  afterEach(() => {
    cenario.conferirPedidos();
    tela.remove();
    vi.restoreAllMocks();
  });

  const texto = (elemento: Element | null | undefined): string =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const componente = (): HTMLElement =>
    tela.querySelector('ptl-convites-da-inscricao') as HTMLElement;
  const itens = (): Element[] => [...componente().querySelectorAll('li.convite')];
  const links = (): HTMLAnchorElement[] => [...componente().querySelectorAll('a')];
  const tentar = (): HTMLButtonElement =>
    componente().querySelector('.list-state__retry button') as HTMLButtonElement;
  const dadosDe = (item: Element): Record<string, string> =>
    Object.fromEntries(
      [...item.querySelectorAll('.dado')].map((dado) => [
        texto(dado.querySelector('dt')),
        texto(dado.querySelector('dd')),
      ]),
    );
  const assentar = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const receber = async (...convocacoes: ConvocacaoDaInscricaoDto[]): Promise<void> => {
    cenario.pedidoDaLista().flush(convocacoes);
    await assentar();
  };
  const cairARede = async (): Promise<void> => {
    cenario.pedidoDaLista().error(new ProgressEvent('error'));
    await assentar();
  };

  it('enquanto lê e quando a pessoa não foi convocada, nada aparece nem ocupa espaço', async () => {
    expect(texto(componente())).toBe('');
    expect(componente().hidden).toBe(true);

    await receber();

    expect(texto(componente())).toBe('');
    expect(componente().hidden).toBe(true);
    expect(cenario.pedidos.map((p) => p.method)).toEqual(['GET']);
  });

  it('mostra a chamada, o curso, a modalidade, o período e a situação, e diz que a vaga não está garantida', async () => {
    await receber(CONVOCACAO);

    expect(componente().hidden).toBe(false);
    expect(texto(componente())).toContain(
      'Você foi convocado para a habilitação. A convocação não garante a vaga.',
    );
    expect(itens().map(dadosDe)).toEqual([
      {
        Chamada: '1ª chamada',
        Curso: FISICA,
        Modalidade: 'LB_EP — Escola pública com baixa renda',
        Formulário: 'Habilitação',
        'Período de envio': PERIODO,
        'Situação do envio': 'O prazo de envio está aberto',
      },
    ]);
  });

  it('não oferece ação de recurso na convocação', async () => {
    await receber(CONVOCACAO);
    expect(links().some((link) => /recorrer|recurso/i.test(texto(link)))).toBe(false);
  });

  it.each([
    ['sem rascunho', ABERTO, 'Preencher'],
    ['com rascunho', COM_RASCUNHO, 'Continuar'],
    ['já enviado', comEnvio(ABERTO), 'Ver'],
  ])('com o prazo aberto e %s, o link leva ao formulário', async (_, resumo, verbo) => {
    await receber(convocacaoCom(resumo));

    expect(texto(links()[0])).toBe(`${verbo} formulário da 1ª chamada, ${FISICA}`);
    expect(links()[0].getAttribute('href')).toBe(
      `/inscricao/${PEDIDO.processoSeletivoId}/convocacoes/${PEDIDO.convocacaoId}/formularios/HABILITACAO`,
    );
  });

  it.each([
    ['aberto', ABERTO],
    ['encerrado', ENCERRADO],
  ])('com o prazo %s, leva ao comprovante do último envio', async (_, resumo) => {
    await receber(convocacaoCom({ ...comEnvio(resumo), numeroDoUltimoComprovante: 2 }));

    const comprovante = links().at(-1);
    expect(texto(comprovante)).toBe(`Ver comprovante da 1ª chamada, ${FISICA}`);
    expect(comprovante?.getAttribute('href')).toMatch(
      /\/formularios\/HABILITACAO\/comprovantes\/2$/,
    );
  });

  it.each([
    ['não aberto', NAO_ABERTO, 'O prazo de envio ainda não começou'],
    ['encerrado e enviado', comEnvio(ENCERRADO), 'Formulário enviado'],
    ['encerrado sem envio', ENCERRADO, 'O prazo terminou e o formulário não foi enviado'],
  ])('com o prazo %s, explica e não oferece o formulário', async (_, resumo, situacao) => {
    await receber(convocacaoCom(resumo));

    expect(dadosDe(itens()[0])).toMatchObject({
      'Período de envio': PERIODO,
      'Situação do envio': situacao,
    });
    expect(links().filter((link) => texto(link).includes('formulário da'))).toEqual([]);
  });

  it('com o prazo ainda não definido, não promete data', async () => {
    await receber(convocacaoCom({ ...NAO_ABERTO, inicioDoEnvio: null, fimDoEnvio: null }));

    expect(dadosDe(itens()[0])).toMatchObject({
      'Período de envio': 'Ainda não definido',
      'Situação do envio': 'O prazo de envio ainda não foi definido',
    });
  });

  it('com o fim adiado, mostra só o fim atual', async () => {
    await receber(convocacaoCom({ ...ABERTO, fimDoEnvio: '2027-02-06T02:59:00Z' }));

    expect(dadosDe(itens()[0])['Período de envio']).toBe(
      'De 03/02/2027, 09:00 até 05/02/2027, 23:59, horário de Belém',
    );
  });

  it('duas convocações na mesma chamada e no mesmo curso têm a modalidade no nome do link', async () => {
    const naOutraModalidade = { ...OUTRA_CONVOCACAO, numeroDaChamada: 1 };
    await receber(CONVOCACAO, naOutraModalidade);

    expect(itens().map((item) => dadosDe(item)['Modalidade'])).toEqual([
      'LB_EP — Escola pública com baixa renda',
      'LI_EP — Escola pública',
    ]);
    expect(links().map((link) => texto(link))).toEqual([
      `Preencher formulário da 1ª chamada, ${FISICA}, LB_EP — Escola pública com baixa renda`,
      `Preencher formulário da 1ª chamada, ${FISICA}, LI_EP — Escola pública`,
    ]);
    expect(links()[1].getAttribute('href')).toContain(`/convocacoes/${OUTRA_CONVOCACAO.id}/`);
  });

  it.each([
    ['chamadas', OUTRA_CONVOCACAO, `2ª chamada, ${FISICA}`],
    [
      'cursos',
      { ...OUTRA_CONVOCACAO, numeroDaChamada: 1, nomeDoCurso: 'Letras' },
      '1ª chamada, Letras',
    ],
  ])(
    'convocações em %s diferentes dispensam a modalidade no nome do link',
    async (_, outra, nome) => {
      await receber(CONVOCACAO, outra);

      expect(links().map((link) => texto(link))).toEqual([
        `Preencher formulário da 1ª chamada, ${FISICA}`,
        `Preencher formulário da ${nome}`,
      ]);
    },
  );

  it('dois formulários abertos da mesma convocação têm o título no nome do link', async () => {
    await receber(convocacaoCom(ABERTO, { ...ABERTO, codigo: 'OUTRO', titulo: 'Documentos' }));

    expect(links().map((link) => texto(link))).toEqual([
      `Preencher formulário da 1ª chamada, ${FISICA}, Habilitação`,
      `Preencher formulário da 1ª chamada, ${FISICA}, Documentos`,
    ]);
    expect(links()[1].getAttribute('href')).toMatch(/\/formularios\/OUTRO$/);
  });

  it('dois formulários sem título na mesma convocação são numerados', async () => {
    const semTitulo = { ...ABERTO, titulo: null };
    await receber(convocacaoCom(semTitulo, { ...semTitulo, codigo: 'OUTRO' }));

    expect(links().map((link) => texto(link))).toEqual([
      `Preencher formulário da 1ª chamada, ${FISICA}, Formulário da convocação 1`,
      `Preencher formulário da 1ª chamada, ${FISICA}, Formulário da convocação 2`,
    ]);
  });

  it('cada formulário da mesma convocação tem o seu prazo e o seu link', async () => {
    const outro = { ...NAO_ABERTO, codigo: 'OUTRO', titulo: null };
    await receber(convocacaoCom(ABERTO, outro));

    expect(texto(itens()[0])).toContain('Formulário da convocação');
    expect(texto(itens()[0])).toContain('O prazo de envio ainda não começou');
    expect(links()).toHaveLength(1);
  });

  it.each(['Asia/Tokyo', 'America/Los_Angeles'])(
    'com o aparelho em %s, o período sai no horário de Belém',
    async (fuso) => {
      aparelhoNoFuso(fuso);
      await receber(CONVOCACAO);

      expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(fuso);
      expect(dadosDe(itens()[0])['Período de envio']).toBe(PERIODO);
    },
  );

  it.each([
    ['adiantado', '2030-01-01T00:00:00Z'],
    ['atrasado', '2020-01-01T00:00:00Z'],
  ])('com o relógio do aparelho %s, vale o prazo que a API informa', async (_, agora) => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse(agora));
    await receber(CONVOCACAO);

    expect(links()).toHaveLength(1);
  });

  it('a falha sem resposta avisa o leitor de tela com a mensagem padrão', async () => {
    await cairARede();

    expect(componente().hidden).toBe(false);
    const frases = [...componente().querySelectorAll('[role="alert"] p')].map((p) => texto(p));
    expect(frases).toEqual(['Convocações desta inscrição', SEM_RESPOSTA]);
  });

  it('a falha com erro da API mostra o título dela', async () => {
    cenario.pedidoDaLista().flush(...recusaDaApi(422, 'A inscrição foi cancelada.'));
    await assentar();

    expect(texto(componente().querySelector('[role="alert"]'))).toContain(
      'A inscrição foi cancelada.',
    );
  });

  it('a nova tentativa que dá certo mostra o convite e leva o foco ao título da inscrição', async () => {
    await cairARede();
    tentar().focus();
    tentar().click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(tentar());
    expect(tentar().getAttribute('aria-disabled')).toBe('true');

    await receber(CONVOCACAO);

    expect(componente().querySelector('[role="alert"]')).toBeNull();
    expect(itens()).toHaveLength(1);
    expect(document.activeElement).toBe(tela.querySelector('h2'));
  });

  it('a nova tentativa de quem não foi convocado tira o aviso e também devolve o foco ao título', async () => {
    await cairARede();
    tentar().focus();
    tentar().click();
    fixture.detectChanges();

    await receber();

    expect(componente().hidden).toBe(true);
    expect(document.activeElement).toBe(tela.querySelector('h2'));
  });

  it('a nova tentativa que falha mantém o aviso, diz que falhou e não tira o foco do botão', async () => {
    await cairARede();
    tentar().focus();
    tentar().click();
    fixture.detectChanges();

    await cairARede();

    expect(texto(componente().querySelector('[role="status"]'))).toBe(
      'A nova tentativa também falhou.',
    );
    expect(document.activeElement).toBe(tentar());
  });

  it('a resposta que a tela não entende vira aviso e é registrada sem o conteúdo', async () => {
    const codigo = 'SITUACAO_NOVA' as SituacaoDoPrazoDeEnvioCodigo;
    await receber(convocacaoCom({ ...ABERTO, situacaoDoPrazo: { codigo, rotulo: 'Nova' } }));

    expect(texto(componente().querySelector('[role="alert"]'))).toContain(SEM_RESPOSTA);
    expect(erros.handleError.mock.calls).toEqual([
      [new Error('Não foi possível montar as convocações da inscrição.')],
    ]);
  });

  it('não apresenta violação de acessibilidade com convites nem com falha', async () => {
    await cairARede();
    expect((await axe.run(tela)).violations).toEqual([]);

    tentar().click();
    fixture.detectChanges();
    await receber(CONVOCACAO, OUTRA_CONVOCACAO);
    expect((await axe.run(tela)).violations).toEqual([]);
  });
});
