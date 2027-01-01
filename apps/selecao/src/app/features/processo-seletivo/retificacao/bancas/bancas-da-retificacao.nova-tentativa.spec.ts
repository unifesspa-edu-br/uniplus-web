import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { SELECAO_BASE_PATH, type DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { BancasDaRetificacaoComponent } from './bancas-da-retificacao.component';

const DOCUMENTO = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
} as unknown as DocumentoDaConfiguracao;
const ITEM = { codigo: 'X', rotulo: 'X', nome: 'X' };
const FALHA = { status: 500, statusText: 'Erro' };
const BANCAS = 'tipos-banca';
const TIPOS_DE_DECISAO = 'tipos-de-decisao';
const SUBCLASSIFICACOES = 'subclassificacoes';
const MOTIVOS = 'api/selecao/motivos-de-decisao';

let tela: ComponentFixture<BancasDaRetificacaoComponent>;
let http: HttpTestingController;

const raiz = (): HTMLElement => tela.nativeElement as HTMLElement;
const botaoDeTentar = (): HTMLButtonElement | undefined =>
  Array.from(raiz().querySelectorAll('button')).find((botao) =>
    botao.textContent?.trim().startsWith('Tentar'),
  );
const enderecos = (pedidos: readonly TestRequest[]): string[] =>
  pedidos.map((pedido) => pedido.request.url);

async function atualizar(): Promise<void> {
  tela.detectChanges();
  TestBed.tick();
  await new Promise((resolver) => setTimeout(resolver));
  TestBed.tick();
  tela.detectChanges();
}

function abrir(): TestRequest[] {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      CatalogoDeBancas,
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: '' },
      { provide: CONFIGURACAO_BASE_PATH, useValue: '' },
    ],
  });
  http = TestBed.inject(HttpTestingController);
  TestBed.inject(RetificacaoEmEdicao).abrir({
    id: 'processo',
    versao: 1,
    etag: 'um',
    documento: DOCUMENTO,
  });
  tela = TestBed.createComponent(BancasDaRetificacaoComponent);
  document.body.append(raiz());
  tela.detectChanges();
  raiz().querySelector<HTMLButtonElement>('button')?.click();
  return http.match(() => true);
}

function responder(pedidos: readonly TestRequest[]): void {
  pedidos.forEach((pedido) => pedido.flush([ITEM]));
}

function separar(pedidos: readonly TestRequest[], trecho: string) {
  const escolhido = pedidos.find((pedido) => pedido.request.url.includes(trecho));
  if (!escolhido) throw new Error(`Nenhum pedido a ${trecho}: ${enderecos(pedidos).join(', ')}`);
  return { escolhido, demais: pedidos.filter((pedido) => pedido !== escolhido) };
}

async function abrirComFalha(trecho: string): Promise<string> {
  const { escolhido, demais } = separar(abrir(), trecho);
  escolhido.flush(null, FALHA);
  responder(demais);
  await atualizar();
  return escolhido.request.url;
}

async function tentarDeNovo(): Promise<TestRequest[]> {
  botaoDeTentar()?.click();
  await atualizar();
  return http.match(() => true);
}

describe('Bancas e recurso da retificação: nova tentativa', () => {
  afterEach(() => {
    http.verify();
    document.body.replaceChildren();
  });

  it('com a falha de um catálogo, pede só ele', async () => {
    const falho = await abrirComFalha(BANCAS);

    const repetidos = await tentarDeNovo();

    expect(enderecos(repetidos)).toEqual([falho]);
    responder(repetidos);
  });

  it('pede de novo a lista de tipos de decisão que chegou vazia', async () => {
    const { escolhido, demais } = separar(abrir(), TIPOS_DE_DECISAO);
    escolhido.flush([]);
    responder(demais);
    await atualizar();

    const repetidos = await tentarDeNovo();

    expect(enderecos(repetidos)).toEqual([escolhido.request.url]);
    responder(repetidos);
  });

  it('com a falha de uma subclassificação, pede só ela', async () => {
    const falho = await abrirComFalha(SUBCLASSIFICACOES);

    const repetidos = await tentarDeNovo();

    expect(enderecos(repetidos)).toEqual([falho]);
    responder(repetidos);
  });

  it('com uma das listas do recurso em falha, pede só ela', async () => {
    const falho = await abrirComFalha('efeitos-suspensivos');

    const repetidos = await tentarDeNovo();

    expect(enderecos(repetidos)).toEqual([falho]);
    responder(repetidos);
  });

  it('não pede nada enquanto uma leitura está em andamento, e depois pede só a que falhou', async () => {
    const bancas = separar(abrir(), BANCAS);
    const decisoes = separar(bancas.demais, TIPOS_DE_DECISAO);
    bancas.escolhido.flush(null, FALHA);
    responder(decisoes.demais);
    await atualizar();

    expect(await tentarDeNovo()).toEqual([]);
    expect(decisoes.escolhido.cancelled).toBe(false);

    responder([decisoes.escolhido]);
    await atualizar();
    const repetidos = await tentarDeNovo();
    expect(enderecos(repetidos)).toEqual([bancas.escolhido.request.url]);
    responder(repetidos);
  });

  it('com a falha dos motivos, pede só eles, e um pedido de cada vez', async () => {
    const falho = await abrirComFalha(MOTIVOS);
    const botao = botaoDeTentar();

    botao?.click();
    botao?.click();
    await atualizar();
    botao?.click();
    const repetidos = http.match(() => true);

    expect(enderecos(repetidos)).toEqual([falho]);
    expect(botao?.textContent?.trim()).toBe('Tentar novamente');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    responder(repetidos);
  });

  it.each([
    ['de um catálogo', BANCAS],
    ['dos motivos', MOTIVOS],
  ])(
    'na falha %s, o foco fica no botão durante a leitura e vai ao título quando o aviso sai',
    async (_, trecho) => {
      await abrirComFalha(trecho);
      const botao = botaoDeTentar();
      botao?.focus();

      const repetidos = await tentarDeNovo();
      expect(document.activeElement).toBe(botao);
      responder(repetidos);
      await atualizar();

      expect(botaoDeTentar()).toBeUndefined();
      expect(document.activeElement?.id).toBe('retificacao-bancas-titulo');
    },
  );
});
