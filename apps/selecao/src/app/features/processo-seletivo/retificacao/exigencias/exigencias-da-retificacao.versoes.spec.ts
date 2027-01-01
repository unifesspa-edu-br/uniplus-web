import { signal } from '@angular/core';
import { HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import {
  BASE,
  andamentoFicticio,
  baseDaRetificacao,
  provedoresDeLeitura,
} from '../retificacao.testing';
import { ExigenciasDaRetificacaoComponent } from './exigencias-da-retificacao.component';
import { VersoesAnteriores } from './versoes-anteriores.service';

let tela: ComponentFixture<ExigenciasDaRetificacaoComponent>;
let http: HttpTestingController;

const raiz = (): HTMLElement => tela.nativeElement as HTMLElement;
const botaoDeTentar = (): HTMLButtonElement | undefined =>
  Array.from(raiz().querySelectorAll('button')).find(
    (botao) => botao.textContent?.trim() === 'Tentar de novo',
  );
const versoes = (): TestRequest[] => http.match((pedido) => pedido.url.endsWith('/configuracao'));

async function atualizar(): Promise<void> {
  tela.detectChanges();
  TestBed.tick();
  await new Promise((resolver) => setTimeout(resolver));
  TestBed.tick();
  tela.detectChanges();
}

async function falhar(pedidos: readonly TestRequest[]): Promise<void> {
  pedidos.forEach((pedido) => pedido.flush(null, { status: 500, statusText: 'Erro' }));
  await atualizar();
}

describe('Versões anteriores dos documentos exigidos: nova tentativa', () => {
  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        ...provedoresDeLeitura,
        RetificacaoEmEdicao,
        CatalogoDeDocumentos,
        VersoesAnteriores,
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        {
          provide: LeituraDaVersaoVigente,
          useValue: { estado: signal({ estado: 'lendo' }), ...andamentoFicticio(new Map()) },
        },
        { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: signal(false) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(RetificacaoEmEdicao).abrir(baseDaRetificacao());
    tela = TestBed.createComponent(ExigenciasDaRetificacaoComponent);
    document.body.append(raiz());
    tela.detectChanges();
    raiz().querySelector<HTMLButtonElement>('#alterar-documentos-exigidos')?.click();
    await atualizar();
    await falhar(versoes());
    botaoDeTentar()?.focus();
  });

  afterEach(() => document.body.replaceChildren());

  it('mantém o foco no botão durante a leitura, sem repetir o pedido', async () => {
    const botao = botaoDeTentar();

    botao?.click();
    await atualizar();
    const repetidos = versoes();
    botao?.click();
    await atualizar();

    expect(repetidos).toHaveLength(2);
    expect(versoes()).toEqual([]);
    expect(botaoDeTentar()).toBe(botao);
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(botao);
  });

  it('com a nova falha, mantém o botão e o foco', async () => {
    const botao = botaoDeTentar();

    botao?.click();
    await atualizar();
    await falhar(versoes());

    expect(botaoDeTentar()).toBe(botao);
    expect(botao?.getAttribute('aria-disabled')).toBeNull();
    expect(document.activeElement).toBe(botao);
  });

  it('com «Tentar de novo», pede só a versão que falhou', async () => {
    botaoDeTentar()?.click();
    await atualizar();
    const [primeira, segunda] = versoes();
    primeira.flush({});
    await falhar([segunda]);

    botaoDeTentar()?.click();
    await atualizar();
    const repetidos = versoes();

    expect(repetidos.map((pedido) => pedido.request.params.get('versao'))).toEqual(['2']);
    repetidos[0].flush({});
    await atualizar();
    expect(botaoDeTentar()).toBeUndefined();
  });

  it('com o sucesso, leva o foco ao título da parte', async () => {
    botaoDeTentar()?.click();
    await atualizar();

    versoes().forEach((pedido) => pedido.flush({}));
    await atualizar();

    expect(botaoDeTentar()).toBeUndefined();
    expect(document.activeElement?.id).toBe('exigencias-da-retificacao-titulo');
  });
});
