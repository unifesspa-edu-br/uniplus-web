import { type TestRequest, HttpTestingController } from '@angular/common/http/testing';
import { ErrorHandler } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type PedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

import { CenarioDaConvocacao, PEDIDO, formularioAberto, recusaDaApi } from '../convocacao.testing';
import {
  CONVOCACAO_DOS_PEDIDOS,
  EXPLICACAO,
  FIM_POR_EXTENSO,
  URL_DOS_PEDIDOS,
  itemEm,
  umItem,
  umPedido,
} from './pedidos-de-reenvio.testing';
import { PedidosDeReenvioPage } from './pedidos-de-reenvio.page';

const PRORROGADO = '2027-02-06T02:59:00Z';
/** Um dado não se reenvia por aqui: a página leva ao formulário. */
const DADO = { documento: undefined, dado: { codigo: 'RENDA' } };
const PEDIDOS = [
  umPedido({ itens: [umItem(DADO)] }),
  umPedido({
    pedidoId: 'pedido-2',
    formularioCodigo: 'SOCIOECONOMICO',
    formularioTitulo: 'Dados socioeconômicos',
    itens: [itemEm(Codigo.REENVIADO, { numeroDoComprovante: 2, nome: 'Renda da família' })],
  }),
];

describe('PedidosDeReenvioPage', () => {
  let cenario: CenarioDaConvocacao;
  let http: HttpTestingController;
  let fixture: ComponentFixture<PedidosDeReenvioPage>;
  let tela: HTMLElement;

  beforeEach(() => {
    cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({
      providers: [
        ...cenario.provedores(),
        provideRouter([]),
        { provide: ErrorHandler, useValue: { handleError: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(PedidosDeReenvioPage);
    fixture.componentRef.setInput('processoId', CONVOCACAO_DOS_PEDIDOS.processoSeletivoId);
    fixture.componentRef.setInput('convocacaoId', CONVOCACAO_DOS_PEDIDOS.convocacaoId);
    http = TestBed.inject(HttpTestingController);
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
  const textos = (seletor: string): string[] => [...tela.querySelectorAll(seletor)].map(texto);
  const link = (nome: string): HTMLAnchorElement | undefined =>
    [...tela.querySelectorAll('a')].find((a) => texto(a) === nome);
  const atualizar = (): HTMLButtonElement =>
    [...tela.querySelectorAll('button')].find(
      (b) => texto(b) === 'Atualizar os prazos',
    ) as HTMLButtonElement;
  const tentar = (): HTMLButtonElement =>
    tela.querySelector('.list-state__retry button') as HTMLButtonElement;
  const anuncio = (): string => texto(tela.querySelector('ui-regiao-de-aviso'));
  const assentar = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const pedidoDaLeitura = (): TestRequest => http.expectOne(URL_DOS_PEDIDOS);
  /** O que a página lê para o reenvio dos documentos, quando há algum a reenviar. */
  const responderFormularios = (): void => {
    http
      .match((r) => r.url.endsWith('/formularios/HABILITACAO'))
      .forEach((r) => r.flush(formularioAberto()));
    http
      .match((r) => r.url.endsWith('/inscricao/convocacoes'))
      .forEach((r) => r.flush([...cenario.convocacoes]));
  };
  const receber = async (...pedidos: PedidoDeReenvioDto[]): Promise<void> => {
    pedidoDaLeitura().flush(pedidos);
    fixture.detectChanges();
    responderFormularios();
    await assentar();
  };
  const cairARede = async (): Promise<void> => {
    pedidoDaLeitura().error(new ProgressEvent('error'));
    await assentar();
  };

  it('enquanto lê, mostra que está carregando, com o foco no título', async () => {
    await assentar();

    expect(texto(tela.querySelector('[role="status"]'))).toBe('Carregando os pedidos...');
    expect(document.activeElement).toBe(tela.querySelector('h1'));
    await receber();
  });

  it('organiza os títulos por formulário, pedido e item', async () => {
    await receber(...PEDIDOS);

    expect(textos('h1, ptl-reenvio-do-formulario :is(h2, h3, h4)')).toEqual([
      'Itens para reenviar',
      'Habilitação',
      'Pedido de 03/02/2027, 09:00, horário de Belém',
      'Comprovante de residência',
      'Dados socioeconômicos',
      'Pedido de 03/02/2027, 09:00, horário de Belém',
      'Renda da família',
    ]);
    expect(textos('.pedido__prazo')).toEqual([
      `Fim do prazo: ${FIM_POR_EXTENSO}.`,
      `Fim do prazo: ${FIM_POR_EXTENSO}.`,
    ]);
    expect(texto(tela.querySelector('.pedidos__abertura'))).toBe(
      'Quem confere os seus documentos pediu que você corrija os itens abaixo. Aqui você reenvia só esses itens. O restante do seu envio continua valendo como está.',
    );
  });

  it('mostra o item com a pessoa, o texto do pedido e a situação', async () => {
    const pessoa = { ocorrenciaId: 'membro-1', rotulo: 'Maria Marli' };

    await receber(umPedido({ itens: [umItem({ pessoa })] }));

    expect(texto(tela.querySelector('.item__pessoa'))).toBe('De: Maria Marli');
    expect(texto(tela.querySelector('.item__explicacao'))).toBe(EXPLICACAO);
    expect(texto(tela.querySelector('.item__situacao'))).toBe(`Reenvie até ${FIM_POR_EXTENSO}.`);
  });

  it('o texto do pedido com marcação aparece como texto, sem virar elemento', async () => {
    const explicacao = '<img src="x" alt="">Envie a página inteira.';

    await receber(umPedido({ itens: [umItem({ explicacao })] }));

    expect(texto(tela.querySelector('.item__explicacao'))).toBe(explicacao);
    expect(tela.querySelector('img')).toBeNull();
  });

  it('leva ao formulário que tem dado em aberto e ao comprovante do reenviado', async () => {
    await receber(...PEDIDOS);
    const formularios = `/inscricao/${PEDIDO.processoSeletivoId}/convocacoes/${PEDIDO.convocacaoId}/formularios`;

    expect(link('Abrir o formulário: Habilitação')?.getAttribute('href')).toBe(
      `${formularios}/HABILITACAO`,
    );
    expect(link('Abrir o formulário: Dados socioeconômicos')).toBeUndefined();
    expect(link('Ver comprovante 2: Renda da família')?.getAttribute('href')).toBe(
      `${formularios}/SOCIOECONOMICO/comprovantes/2`,
    );
  });

  it('sem pedido, diz que não há itens, sem texto de abertura nem prazo a atualizar', async () => {
    await receber();

    expect(texto(tela.querySelector('ui-empty-state h2'))).toBe('Nenhum pedido de reenvio');
    expect(tela.querySelector('.pedidos__abertura')).toBeNull();
    expect(atualizar()).toBeUndefined();
    expect(link('Ver minhas inscrições')?.getAttribute('href')).toBe('/inscricao');
  });

  it('o que não existe é dito, com o caminho de volta e sem nova tentativa', async () => {
    pedidoDaLeitura().flush(...recusaDaApi(404, 'Convocação não encontrada'));
    await assentar();

    expect(texto(tela.querySelector('ui-alert'))).toContain('Convocação não encontrada');
    expect(link('Ver minhas inscrições')).toBeDefined();
    expect(tentar()).toBeNull();
  });

  it('a nova tentativa depois da falha mostra os pedidos e leva o foco ao título', async () => {
    await cairARede();
    expect(texto(tela.querySelector('[role="alert"]'))).toContain('Pedidos de reenvio');
    tentar().focus();
    tentar().click();
    fixture.detectChanges();

    await receber(umPedido());

    expect(tela.querySelector('[role="alert"]')).toBeNull();
    expect(document.activeElement).toBe(tela.querySelector('h1'));
  });

  it('enquanto atualiza, o botão diz o motivo e o segundo clique não consulta de novo', async () => {
    await receber(umPedido());
    atualizar().click();
    fixture.detectChanges();
    const emCurso = pedidoDaLeitura();

    expect(atualizar().getAttribute('aria-busy')).toBe('true');
    expect(atualizar().getAttribute('aria-disabled')).toBe('true');
    expect(atualizar().disabled).toBe(false);
    const motivo = atualizar().getAttribute('aria-describedby') ?? '';
    expect(texto(tela.querySelector(`#${motivo}`))).toBe(
      'Atualizando os prazos. Aguarde para pedir de novo.',
    );
    atualizar().click();
    http.expectNone(URL_DOS_PEDIDOS);

    emCurso.flush([umPedido()]);
    await assentar();
    expect(atualizar().getAttribute('aria-describedby')).toBeNull();
    expect(atualizar().getAttribute('aria-disabled')).toBeNull();
  });

  it('atualizar os prazos conserva a tela e o foco, e anuncia o prazo que mudou', async () => {
    await receber(umPedido());
    atualizar().focus();
    atualizar().click();
    fixture.detectChanges();
    expect(textos('h4')).toEqual(['Comprovante de residência']);

    await receber(umPedido({ fimDoPrazo: PRORROGADO }));

    expect(atualizar().getAttribute('aria-busy')).toBeNull();
    expect(document.activeElement).toBe(atualizar());
    expect(anuncio()).toBe(
      'O prazo de Habilitação agora termina em 05/02/2027, 23:59, horário de Belém.',
    );
    expect(anuncio()).not.toContain(EXPLICACAO);
  });

  it('anuncia o item cuja situação mudou, com a pessoa e sem o texto do pedido', async () => {
    const pessoa = { ocorrenciaId: 'membro-1', rotulo: 'Maria Marli' };
    await receber(umPedido({ itens: [umItem({ pessoa })] }));
    atualizar().click();
    fixture.detectChanges();

    await receber(umPedido({ itens: [itemEm(Codigo.PRAZO_ENCERRADO, { pessoa })] }));

    expect(anuncio()).toBe(
      `Comprovante de residência, Maria Marli: O prazo terminou em ${FIM_POR_EXTENSO}. Vale o que você enviou antes.`,
    );
    expect(anuncio()).not.toContain(EXPLICACAO);
  });

  it('a atualização que falha mantém os itens e oferece tentar de novo', async () => {
    await receber(umPedido());
    atualizar().click();
    fixture.detectChanges();
    await cairARede();

    expect(textos('h4')).toEqual(['Comprovante de residência']);
    expect(texto(tela.querySelector('[role="alert"]'))).toContain('Atualização dos prazos');

    tentar().focus();
    tentar().click();
    fixture.detectChanges();
    await receber(umPedido());

    expect(tela.querySelector('[role="alert"]')).toBeNull();
    expect(document.activeElement).toBe(atualizar());
  });

  it('quando a releitura tira o link que tinha o foco, o foco vai ao título da página', async () => {
    await receber(umPedido({ itens: [umItem(DADO)] }));
    link('Abrir o formulário: Habilitação')?.focus();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    fixture.detectChanges();

    await receber(umPedido({ itens: [itemEm(Codigo.PRAZO_ENCERRADO, DADO)] }));

    expect(link('Abrir o formulário: Habilitação')).toBeUndefined();
    expect(document.activeElement).toBe(tela.querySelector('h1'));
  });

  it('não apresenta violação de acessibilidade com falha, com pedidos nem sem eles', async () => {
    await cairARede();
    expect((await axe.run(tela)).violations).toEqual([]);

    tentar().click();
    fixture.detectChanges();
    await receber(...PEDIDOS);
    expect((await axe.run(tela)).violations).toEqual([]);

    atualizar().click();
    fixture.detectChanges();
    await receber();
    expect((await axe.run(tela)).violations).toEqual([]);
  });
});
