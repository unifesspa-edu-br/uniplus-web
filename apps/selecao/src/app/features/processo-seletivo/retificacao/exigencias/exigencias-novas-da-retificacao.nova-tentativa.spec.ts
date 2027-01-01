import { signal } from '@angular/core';
import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { TIPOS_DOCUMENTO } from '../../wizard/passos/fase/fase.testing';
import { provideApiDosTiposDeDecisao } from '../../wizard/shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { dtoComCronograma } from '../../wizard/shared/hidratacao.testing';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import {
  BASE,
  andamentoFicticio,
  baseDaRetificacao,
  provedoresDeLeitura,
} from '../retificacao.testing';
import { ConversaoDasExigenciasNovas } from './conversao-das-exigencias-novas.service';
import { ExigenciasDaRetificacaoComponent } from './exigencias-da-retificacao.component';
import { VersoesAnteriores } from './versoes-anteriores.service';

const ITEM = { codigo: 'X', rotulo: 'X', nome: 'X' };
const FALHA = { status: 500, statusText: 'Erro' };

let tela: ComponentFixture<ExigenciasDaRetificacaoComponent>;
let http: HttpTestingController;

const raiz = (): HTMLElement => tela.nativeElement as HTMLElement;
const botaoDeTentar = (): HTMLButtonElement | undefined =>
  Array.from(raiz().querySelectorAll('button')).find((botao) =>
    botao.textContent?.trim().startsWith('Tentar'),
  );
const enderecos = (pedidos: readonly TestRequest[]): string[] =>
  pedidos.map((pedido) => pedido.request.url);

const provedoresDaParte = () => [
  { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
  { provide: ORGANIZACAO_BASE_PATH, useValue: BASE },
  { provide: PUBLICACOES_BASE_PATH, useValue: BASE },
  {
    provide: LeituraDaVersaoVigente,
    useValue: {
      estado: signal({
        estado: 'aberta',
        processo: dtoComCronograma({ cronogramaFases: [], etapas: [], formularios: [] }),
      }),
      ...andamentoFicticio(new Map()),
    },
  },
  {
    provide: VersoesAnteriores,
    useValue: {
      estado: signal({ estado: 'lido', documentos: [] }),
      ler: vi.fn(),
      retiradasAntes: signal({ restauraveis: [], chavesDeVersoesAnteriores: [] }),
    },
  },
  { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: signal(true) } },
];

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
      ...provedoresDeLeitura,
      RetificacaoEmEdicao,
      ConversaoDasExigenciasNovas,
      CatalogoDeDocumentos,
      provideApiDosTiposDeDecisao(),
      ...provedoresDaParte(),
    ],
  });
  http = TestBed.inject(HttpTestingController);
  TestBed.inject(RetificacaoEmEdicao).abrir(baseDaRetificacao());
  tela = TestBed.createComponent(ExigenciasDaRetificacaoComponent);
  document.body.append(raiz());
  tela.detectChanges();
  raiz().querySelector<HTMLButtonElement>('#alterar-documentos-exigidos')?.click();
  tela.detectChanges();
  return http.match(() => true);
}

/** As listas de subclassificações vêm com um item: vazias, contam como falha. */
function corpoDe(url: string): unknown[] {
  if (url.includes('tipos-documento')) return TIPOS_DOCUMENTO;
  return /subclassificacoes|fundamentos-isencao/.test(url) ? [ITEM] : [];
}

function responder(pedidos: readonly TestRequest[]): void {
  pedidos.forEach((pedido) => pedido.flush(corpoDe(pedido.request.url)));
}

async function abrirComFalha(trecho: string): Promise<string> {
  const pedidos = abrir();
  const falho = pedidos.find((pedido) => pedido.request.url.includes(trecho));
  if (!falho) throw new Error(`Nenhum pedido a ${trecho}: ${enderecos(pedidos).join(', ')}`);
  falho.flush(null, FALHA);
  responder(pedidos.filter((pedido) => pedido !== falho));
  await atualizar();
  return falho.request.url;
}

async function tentarDeNovo(): Promise<TestRequest[]> {
  botaoDeTentar()?.click();
  await atualizar();
  return http.match(() => true);
}

describe('Documentos incluídos na retificação: nova tentativa', () => {
  afterEach(() => {
    http.verify();
    document.body.replaceChildren();
  });

  it('com a falha de um cadastro, pede só ele e mantém o botão sem repetir o pedido', async () => {
    const falho = await abrirComFalha('tipos-banca');
    const botao = botaoDeTentar();

    const repetidos = await tentarDeNovo();

    expect(enderecos(repetidos)).toEqual([falho]);
    expect(botaoDeTentar()).toBe(botao);
    expect(botao?.textContent?.trim()).toBe('Tentar novamente');
    expect(await tentarDeNovo()).toEqual([]);
    responder(repetidos);
  });

  it('o foco fica no botão durante a leitura e vai ao título da parte quando o aviso sai', async () => {
    await abrirComFalha('tipos-banca');
    const botao = botaoDeTentar();
    botao?.focus();

    const repetidos = await tentarDeNovo();
    expect(document.activeElement).toBe(botao);
    responder(repetidos);
    await atualizar();

    expect(botaoDeTentar()).toBeUndefined();
    expect(document.activeElement?.id).toBe('exigencias-da-retificacao-titulo');
  });
});
