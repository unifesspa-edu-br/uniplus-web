import type { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { SituacaoDoCadastroCodigo, type CadastroDaBancaDto } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  URL_DA_BANCA,
  abrirCom,
  assentar,
  botoes,
  cadastro,
  clicar,
  montar,
  pedidoDaLista,
  pedidoDeAssuncao,
  recusar,
  responder,
  resumo,
  texto,
  type Fixture,
  type Montagem,
} from './analise-documental.testing';
import { recusaDoTermo } from './busca-nos-cadastros';

const URL_DA_BUSCA = `${URL_DA_BANCA}/avaliacoes/busca`;
const EM_ANALISE_COMIGO = {
  situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
  atribuidaAMim: true,
} as const;

describe('termo da busca nos cadastros', () => {
  it.each([
    ['', 'Digite ao menos 3 caracteres.'],
    ['ab', 'Digite ao menos 3 caracteres.'],
    ['  ab   ', 'Digite ao menos 3 caracteres.'],
    ['abc', ''],
    ['a'.repeat(100), ''],
    ['a'.repeat(101), 'Digite no máximo 100 caracteres.'],
  ])('«%s» tem a explicação própria', (termo, esperado) => {
    expect(recusaDoTermo(termo)).toBe(esperado);
  });
});

describe('AnaliseDocumentalPage — busca', () => {
  let montagem: Montagem;
  let http: HttpTestingController;
  let fixture: Fixture;

  beforeEach(async () => {
    montagem = montar();
    http = montagem.http;
    fixture = await abrirCom(http, [cadastro(), cadastro({ avaliacaoId: 'a2' })]);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  const elemento = () => fixture.nativeElement as HTMLElement;
  const campo = () => elemento().querySelector('input[type="search"]') as HTMLInputElement;
  const celulas = () =>
    Array.from(elemento().querySelectorAll('td[data-label="Cadastro"]'), (celula) =>
      celula.textContent?.trim(),
    );
  const situacao = () =>
    elemento().querySelector('sel-busca-nos-cadastros [role="status"]')?.textContent?.trim();
  const pedidoDaBusca = (): TestRequest => http.expectOne(URL_DA_BUSCA);

  function digitar(termo: string): void {
    campo().value = termo;
    campo().dispatchEvent(new Event('input'));
  }

  async function enviar(termo: string): Promise<void> {
    digitar(termo);
    await clicar(fixture, 'Buscar');
  }

  async function achar(itens: readonly CadastroDaBancaDto[], haMais = false): Promise<void> {
    pedidoDaBusca().flush({ itens, haMais });
    await assentar(fixture);
  }

  it('só busca ao enviar, com o termo no corpo e fora do endereço e do navegador', async () => {
    digitar('ibiapina');
    await assentar(fixture);
    http.expectNone(URL_DA_BUSCA);

    await clicar(fixture, 'Buscar');

    const pedido = pedidoDaBusca();
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.urlWithParams).toBe(URL_DA_BUSCA);
    expect(pedido.request.body).toEqual({
      termo: 'ibiapina',
      situacao: null,
      modalidade: null,
      chamadaId: null,
      atribuidaAMim: false,
    });
    expect(window.location.href).not.toContain('ibiapina');
    expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }])).not.toContain('ibiapina');
    expect(campo().closest('form')?.getAttribute('autocomplete')).toBe('off');
    pedido.flush({ itens: [], haMais: false });
  });

  it('o envio do formulário, que a tecla Enter faz, busca sem os espaços das pontas', async () => {
    digitar('  2027  ');

    campo().closest('form')?.requestSubmit();
    await assentar(fixture);

    const pedido = pedidoDaBusca();
    expect(pedido.request.body).toMatchObject({ termo: '2027' });
    pedido.flush({ itens: [], haMais: false });
  });

  it('termo fora do tamanho é explicado no campo, sem pedido, até ser corrigido', async () => {
    await enviar('ab');

    expect(campo().getAttribute('aria-invalid')).toBe('true');
    const ids = campo().getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids.map((id) => document.getElementById(id)?.textContent?.trim())).toContain(
      'Digite ao menos 3 caracteres.',
    );
    http.expectNone(URL_DA_BUSCA);

    digitar('abc');
    await assentar(fixture);

    expect(campo().getAttribute('aria-invalid')).toBeNull();
    expect(texto(fixture)).not.toContain('Digite ao menos');
  });

  it.each([
    [1, '1 cadastro encontrado.'],
    [2, '2 cadastros encontrados.'],
  ])('escreve que achou %s, sem tirar o foco do campo', async (quantos, esperado) => {
    campo().focus();
    digitar('pessoa');
    campo().closest('form')?.requestSubmit();
    await assentar(fixture);
    expect(situacao()).toBe('Buscando cadastros');

    await achar([cadastro(), cadastro({ avaliacaoId: 'a2' })].slice(0, quantos));

    expect(situacao()).toBe(esperado);
    expect(celulas()).toHaveLength(quantos);
    expect(document.activeElement).toBe(campo());
    expect(texto(fixture)).not.toContain('na página');
    expect(elemento().querySelector('ui-list-footer')).toBeNull();
  });

  it('quando há mais do que veio, pede um termo mais específico', async () => {
    await enviar('pessoa');

    await achar([cadastro(), cadastro({ avaliacaoId: 'a2' })], true);

    expect(situacao()).toBe('Mostrando 2 cadastros. Há mais: digite um termo mais específico.');
  });

  it('sem resultado, anuncia que ninguém foi encontrado e limpa a busca', async () => {
    await enviar('zanetti');
    await achar([]);
    await new Promise((resolve) => setTimeout(resolve, 150));
    fixture.detectChanges();

    const aviso = elemento().querySelector('ui-empty-state');
    expect(aviso?.querySelector('[role="status"]')?.textContent).toContain(
      'Ninguém foi encontrado',
    );
    expect(botoes(fixture, 'Limpar busca')).toHaveLength(1);

    await clicar(fixture, 'Limpar busca');

    expect(celulas()).toHaveLength(2);
    expect(campo().value).toBe('');
    expect(document.activeElement).toBe(campo());
    expect(botoes(fixture, 'Limpar busca')).toHaveLength(0);
  });

  it('mudar o filtro busca de novo o mesmo termo com o filtro', async () => {
    await enviar('pessoa');
    await achar([cadastro()]);
    const atribuicao = elemento().querySelectorAll('select')[3];

    atribuicao.value = 'meus';
    atribuicao.dispatchEvent(new Event('change'));
    await assentar(fixture);

    const pedido = pedidoDaBusca();
    expect(pedido.request.body).toMatchObject({ termo: 'pessoa', atribuidaAMim: true });
    pedido.flush({ itens: [], haMais: false });
    pedidoDaLista(http).flush([]);
  });

  it('a falha da lista lida por trás não aparece enquanto a busca está em tela', async () => {
    await enviar('pessoa');
    await achar([cadastro()]);
    const atribuicao = elemento().querySelectorAll('select')[3];

    atribuicao.value = 'meus';
    atribuicao.dispatchEvent(new Event('change'));
    await assentar(fixture);
    recusar(pedidoDaLista(http), 500, {});
    await achar([cadastro()]);

    expect(elemento().textContent).not.toContain('Não foi possível carregar os cadastros');
    expect(celulas()).toHaveLength(1);
  });

  it('assumir no resultado relê a busca, a lista e as regras', async () => {
    await enviar('pessoa');
    await achar([cadastro()]);

    await clicar(fixture, 'Assumir');
    pedidoDeAssuncao(http).flush({}, { status: 201, statusText: 'Created' });
    await assentar(fixture);
    await achar([cadastro(EM_ANALISE_COMIGO)]);
    await responder(fixture, http, [cadastro(EM_ANALISE_COMIGO)]);

    expect(elemento().querySelector('td[data-label="Situação"]')?.textContent?.trim()).toBe(
      'Em análise, com você',
    );
    expect(elemento().querySelector('a[aria-label^="Abrir o cadastro"]')).not.toBeNull();
    expect(texto(fixture)).toContain('Cadastro assumido');
  });

  it('atualizar com a busca em curso abandona o pedido anterior e busca de novo', async () => {
    await enviar('pessoa');
    const anterior = pedidoDaBusca();

    await clicar(fixture, 'Atualizar lista');

    expect(anterior.cancelled).toBe(true);
    await achar([cadastro()]);
    await responder(fixture, http, [cadastro()]);
    expect(situacao()).toBe('1 cadastro encontrado.');
  });

  it('a recusa do termo pela API aparece como falha de leitura', async () => {
    await enviar('pessoa');

    recusar(pedidoDaBusca(), 422, {
      code: 'uniplus.selecao.avaliacao.termo_da_busca_invalido',
      title: 'Texto da busca inválido',
    });
    await assentar(fixture);

    const falha = elemento().querySelector('ui-alert')?.textContent;
    expect(falha).toContain('Não foi possível buscar os cadastros');
    expect(falha).toContain('Texto da busca inválido');
    expect(falha).not.toContain('pessoa');
    expect(elemento().querySelector('ui-empty-state')).toBeNull();
  });

  it('sem acesso na busca, a tela deixa de mostrar a banca', async () => {
    await enviar('pessoa');

    recusar(pedidoDaBusca(), 404, {});
    await assentar(fixture);

    expect(texto(fixture)).toContain('Não foi possível abrir esta banca');
    expect(campo()).toBeNull();
  });

  it('trocar de banca abandona a busca', async () => {
    await enviar('pessoa');
    await achar([]);

    montagem.trocarDeBanca('outra');
    await assentar(fixture);
    montagem.trocarDeBanca('b');
    await assentar(fixture);
    await responder(fixture, http, [cadastro()]);

    http.expectNone(URL_DA_BUSCA);
    expect(campo().value).toBe('');
    expect(celulas()).toHaveLength(1);
  });
});

describe('AnaliseDocumentalPage — busca de quem conduz a banca', () => {
  let http: HttpTestingController;

  beforeEach(() => (http = montar().http));

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('marca para atribuir os cadastros do resultado', async () => {
    const fixture = await abrirCom(http, [cadastro()], { ...resumo(), podeConduzir: true });
    const elemento = fixture.nativeElement as HTMLElement;
    const campo = elemento.querySelector('input[type="search"]') as HTMLInputElement;
    campo.value = 'pessoa';
    campo.dispatchEvent(new Event('input'));
    await clicar(fixture, 'Buscar');
    http.expectOne(URL_DA_BUSCA).flush({ itens: [cadastro({ avaliacaoId: 'a7' })] });
    await assentar(fixture);

    elemento.querySelector<HTMLInputElement>('td input[type="checkbox"]')?.click();
    await assentar(fixture);

    expect(texto(fixture)).toContain('1 cadastro marcado.');
  });
});
