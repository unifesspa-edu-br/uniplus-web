import {
  type ConsultaDasConvocacoes,
  type ResumoDasConvocacoesDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import { botaoComTexto, recusar, textoDe } from '../dialogos.testing';
import {
  PESSOAS,
  RESUMO_DA_ANALISE,
  abrirComPessoas,
  abrirPagina,
  analiseParaIndicar,
  assentarComPedidoAberto,
  clicarComPedidoAberto,
  conta,
  daLista,
  doResumo,
  responderLista,
  responderRelacao,
  responderResumo,
  type PaginaMontada,
} from './indicacao.testing';

const PREFIXO = 'uniplus.selecao.indicacao_de_banca.';
const PAUSA_DA_BUSCA = 350;

describe('IndicacaoDaBancaPage: a relação das pessoas', () => {
  let pagina: PaginaMontada;

  afterEach(() => pagina.http.verify());

  const raiz = (): HTMLElement => pagina.fixture.nativeElement as HTMLElement;
  const tela = (): string => textoDe(pagina.fixture);
  const clicarEm = (texto: string) => clicarComPedidoAberto(pagina.fixture, texto);
  const consulta = () => pagina.http.expectOne(daLista);
  const corpo = (pedido: ReturnType<typeof consulta>) =>
    pedido.request.body as ConsultaDasConvocacoes;

  const rotulosDosCampos = (): string[] =>
    Array.from(raiz().querySelectorAll('sel-filtros-das-pessoas label'), (rotulo) =>
      (rotulo.textContent ?? '').trim(),
    );

  async function escolher(campo: string, valor: string): Promise<void> {
    const rotulo = Array.from(raiz().querySelectorAll('label')).find(
      (item) => item.textContent?.trim() === campo,
    ) as HTMLLabelElement;
    const lista = rotulo.control as HTMLSelectElement;
    lista.value = valor;
    lista.dispatchEvent(new Event('change'));
    await assentarComPedidoAberto(pagina.fixture);
  }

  const situacoes = (): HTMLButtonElement[] =>
    Array.from(
      raiz().querySelectorAll<HTMLButtonElement>('[aria-label="Quantidade por situação"] button'),
    );

  async function digitar(termo: string): Promise<void> {
    const campo = raiz().querySelector<HTMLInputElement>('input[type="search"]');
    if (campo) {
      campo.value = termo;
      campo.dispatchEvent(new Event('input'));
    }
    await assentarComPedidoAberto(pagina.fixture);
  }

  async function buscar(termo: string): Promise<void> {
    await digitar(termo);
    await new Promise((resolver) => setTimeout(resolver, PAUSA_DA_BUSCA));
    await assentarComPedidoAberto(pagina.fixture);
  }

  it('mostra as cinco situações com a quantidade, inclusive as sem ninguém', async () => {
    pagina = await abrirComPessoas();

    const textos = situacoes().map((botao) => botao.textContent?.replace(/\s/g, ''));
    expect(textos).toHaveLength(5);
    expect(textos).toContain('Combanca0');
    expect(textos).toContain('Esperaaindicaçãodaunidade2');
  });

  it('a situação vai no corpo da consulta, sem reler as quantidades, e avisa', async () => {
    pagina = await abrirComPessoas();

    situacoes()[4].click();
    await assentarComPedidoAberto(pagina.fixture);

    const pedido = consulta();
    expect(corpo(pedido).situacao).toBe('COM_BANCA');
    pagina.http.expectNone(doResumo);
    responderLista(pedido, []);
    await assentarComPedidoAberto(pagina.fixture);
    expect(tela()).toContain(
      'As quantidades não consideram a situação, a busca nem a deficiência.',
    );
    expect(tela()).toContain('Nenhuma pessoa atende aos filtros.');
  });

  it('o curso vai no corpo e nas quantidades', async () => {
    pagina = await abrirComPessoas();

    await escolher('Curso', 'Física');

    const resumo = pagina.http.expectOne(doResumo);
    expect(resumo.request.params.get('curso')).toBe('Física');
    resumo.flush(RESUMO_DA_ANALISE);
    const pedido = consulta();
    expect(corpo(pedido).curso).toBe('Física');
    responderLista(pedido);
    await assentarComPedidoAberto(pagina.fixture);
    expect(tela()).toContain('2 pessoas encontradas.');
  });

  it('a busca só parte com três caracteres, no corpo e nunca no endereço', async () => {
    pagina = await abrirComPessoas();

    await buscar('ma');
    pagina.http.expectNone(daLista);
    expect(tela()).toContain('Digite ao menos 3 caracteres para buscar.');

    await buscar('maria');
    const pedido = consulta();
    expect(corpo(pedido).busca).toBe('maria');
    expect(pedido.request.urlWithParams).not.toContain('maria');
    responderLista(pedido);
  });

  it('quem apaga a busca e digita outra não reenvia a anterior', async () => {
    pagina = await abrirComPessoas();
    await buscar('maria');
    responderLista(consulta());
    await digitar('');
    responderLista(consulta());

    await digitar('bru');
    pagina.http.expectNone(daLista);

    await buscar('bruno');
    const pedido = consulta();
    expect(corpo(pedido).busca).toBe('bruno');
    responderLista(pedido);
  });

  it('retirar o filtro e limpar tudo voltam a consultar sem ele', async () => {
    pagina = await abrirComPessoas();
    await escolher('Modalidade', 'LB_PCD');
    responderRelacao(pagina.http);
    await assentarComPedidoAberto(pagina.fixture);

    await clicarEm('Limpar filtros');

    responderResumo(pagina.http);
    const pedido = consulta();
    expect(corpo(pedido).modalidade).toBeNull();
    responderLista(pedido);
    await assentarComPedidoAberto(pagina.fixture);
    expect(document.activeElement?.textContent?.trim()).toBe('Banca de avaliação biopsicossocial');
  });

  it('o filtro sem opção não aparece, e a deficiência só onde a API a traz', async () => {
    pagina = await abrirComPessoas();

    expect(rotulosDosCampos()).toContain('Curso');
    expect(rotulosDosCampos()).not.toContain('Deficiência');
    expect(tela()).not.toContain('Deficiências');
  });

  it('na biopsicossocial mostra as deficiências e filtra por elas', async () => {
    const resumo: ResumoDasConvocacoesDto = {
      ...RESUMO_DA_ANALISE,
      tiposDeDeficiencia: [{ codigo: 'AUDITIVA', nome: 'Auditiva' }],
    };
    const comDeficiencia = { ...PESSOAS[0], deficiencias: [{ codigo: 'FISICA', nome: 'Física' }] };
    pagina = await abrirPagina(analiseParaIndicar());
    responderLista(consulta(), [comDeficiencia, { ...PESSOAS[1], deficiencias: [] }]);
    await assentarComPedidoAberto(pagina.fixture);
    await escolher('Chamada', 'chamada');
    responderResumo(pagina.http, resumo);
    responderLista(consulta(), [comDeficiencia]);
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Deficiências');
    await escolher('Deficiência', 'AUDITIVA');
    const pedido = consulta();
    expect(corpo(pedido).tipoDeDeficiencia).toBe('AUDITIVA');
    pagina.http.expectNone(doResumo);
    responderLista(pedido, []);
  });

  it('sem as quantidades, a relação continua e se pede de novo', async () => {
    pagina = await abrirComPessoas();
    await escolher('Curso', 'Direito');
    pagina.http.expectOne(doResumo).error(new ProgressEvent('error'));
    responderLista(consulta());
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Não foi possível carregar as quantidades por situação.');
    expect(situacoes().map((botao) => botao.textContent?.trim())).toContain('Com banca');
    expect(raiz().querySelectorAll('.filter-chip__count')).toHaveLength(0);
    expect(rotulosDosCampos()).toContain('Curso');
    botaoComTexto(pagina.fixture, 'Carregar as quantidades').click();
    await assentarComPedidoAberto(pagina.fixture);
    responderResumo(pagina.http);
    await assentarComPedidoAberto(pagina.fixture);
    expect(situacoes()).toHaveLength(5);
  });

  it('a análise que a API diz não existir é dita na tela', async () => {
    pagina = await abrirPagina();

    recusar(consulta(), 422, [`${PREFIXO}analise_inexistente`], { campo: 'analiseId' });
    await assentarComPedidoAberto(pagina.fixture);

    expect(tela()).toContain('Esta análise não está disponível para a sua conta nesta fase.');
  });

  it('outra conta lê as quantidades de novo, mesmo sem filtro em uso', async () => {
    pagina = await abrirComPessoas();

    conta.set('conta-2');
    await assentarComPedidoAberto(pagina.fixture);

    pagina.http.expectOne(doResumo).flush(RESUMO_DA_ANALISE);
    responderLista(consulta());
  });

  it('outra conta começa sem filtro', async () => {
    pagina = await abrirComPessoas();
    await escolher('Curso', 'Física');
    responderRelacao(pagina.http);
    await assentarComPedidoAberto(pagina.fixture);

    conta.set('conta-2');
    await assentarComPedidoAberto(pagina.fixture);

    responderResumo(pagina.http);
    const pedido = consulta();
    expect(corpo(pedido).curso).toBeNull();
    responderLista(pedido);
  });
});
