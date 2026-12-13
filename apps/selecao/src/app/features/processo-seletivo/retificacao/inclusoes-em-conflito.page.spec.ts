import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { alterarBanca } from '../wizard/documento/edicoes/bancas.edicao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import {
  responderAnalise,
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  iniciarPagina,
  montarPagina,
  processoNaSituacao,
  responderAndamento,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

let http: HttpTestingController;
let fixture: ComponentFixture<RetificacaoDoProcessoPage>;
const tela = () => fixture.nativeElement as HTMLElement;
const botao = (texto: string) =>
  [...tela().querySelectorAll('button')].find((item) => item.textContent?.includes(texto));
const publicacao = () => fixture.debugElement.injector.get(PublicacaoDaRetificacao);

async function atualizar(): Promise<void> {
  await tick();
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
}

function responderVersao(nova: boolean, comBanca = false): void {
  const documento = documentoDaVersao('Processo', nova ? 4 : 3);
  const etapas = comBanca
    ? [
        {
          chave: 'existente',
          nome: 'Etapa',
          bancas: [{ chave: 'banca', tipoBancaCodigo: nova ? 'ATUAL' : 'ANTERIOR' }],
        },
      ]
    : nova
      ? [{ chave: 'nova', nome: 'Publicada' }]
      : [];
  http
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(http, PROCESSO_ID, nova ? 4 : 3);
  http
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush({ ...documento, etapas }, comEtag(nova ? '"v4"' : '"v3"'));
}

const atoPreenchido = {
  motivo: 'Correção',
  ato: {
    tipoAtoCodigo: 'PORTARIA',
    orgao: 'Reitoria',
    serie: '1',
    ano: '2027',
    dataDoAto: { texto: '2027-01-15', incompleta: false },
    assinante: 'Reitoria',
  },
};
const edital = {
  id: 'edital',
  nome: 'Edital',
  nomeArquivo: 'edital.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'documento',
};

function prepararEdicao(): void {
  const { edicao, ato, arquivos } = publicacao();
  edicao.aplicar((documento) => ({
    ...documento,
    etapas: [{ chave: 'nova', nome: 'Minha etapa' }],
  }));
  ato.formulario.patchValue(atoPreenchido);
  arquivos.edital.arquivos.set([edital]);
  fixture.detectChanges();
}

function responder412(): void {
  http
    .expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`)
    .flush(
      { type: 'about:blank', title: 'Versão alterada', status: 412 },
      { status: 412, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
}

async function relerComConflito(): Promise<void> {
  prepararEdicao();
  botao('Enviar retificação')?.click();
  fixture.detectChanges();
  await responderAnalise(http);
  fixture.detectChanges();
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  fixture.detectChanges();
  responder412();
  await atualizar();
  botao('Carregar a versão atual')?.click();
  responderVersao(true);
  await atualizar();
}

async function conferirAviso(): Promise<void> {
  const aviso = tela().querySelector<HTMLElement>('#inclusoes-descartadas');
  expect(aviso?.textContent).toContain('Etapa: Minha etapa');
  expect(aviso?.getAttribute('role')).toBe('alert');
  expect(document.activeElement).toBe(aviso);
  expect(botao('Enviar retificação')?.disabled).toBe(true);
  expect(publicacao().edicao.documento()?.etapas).toEqual([{ chave: 'nova', nome: 'Publicada' }]);
  expect(
    (
      await axe.run(tela(), {
        rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
      })
    ).violations,
  ).toEqual([]);
}

function prepararBancaEditada(): void {
  const { edicao, ato, arquivos } = publicacao();
  edicao.aplicar((documento) =>
    alterarBanca(documento, { tipo: 'etapa', chave: 'existente' }, 'banca', (item) => ({
      ...item,
      tipoBancaCodigo: 'EDITADA',
    })),
  );
  ato.formulario.patchValue(atoPreenchido);
  arquivos.edital.arquivos.set([edital]);
  fixture.detectChanges();
}

async function publicarERelerBanca(): Promise<void> {
  botao('Enviar retificação')?.click();
  fixture.detectChanges();
  await responderAnalise(http);
  fixture.detectChanges();
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  fixture.detectChanges();
  responder412();
  await atualizar();
  botao('Carregar a versão atual')?.click();
  responderVersao(true, true);
  await atualizar();
}

describe('Inclusões em conflito na página', () => {
  beforeEach(async () => {
    montarPagina([
      { provide: PermissoesService, useValue: { estado: signal('carregada'), tem: () => true } },
    ]);
    http = TestBed.inject(HttpTestingController);
    fixture = iniciarPagina();
    responderVersao(false);
    await atualizar();
  });
  afterEach(() => http.verify());

  it('avisa, recebe foco, bloqueia a publicação e permite dar ciência', async () => {
    await relerComConflito();
    await conferirAviso();
    botao('Entendi, manter a versão atual')?.click();
    await atualizar();
    expect(tela().querySelector('#inclusoes-descartadas')).toBeNull();
    expect(botao('Enviar retificação')?.disabled).toBe(false);
  });

  it('descarta a edição sobre a versão atual', async () => {
    await relerComConflito();
    botao('Descartar minha edição')?.click();
    await atualizar();
    expect(tela().querySelector('#inclusoes-descartadas')).toBeNull();
    expect(publicacao().edicao.documento()?.etapas).toEqual([{ chave: 'nova', nome: 'Publicada' }]);
    expect(publicacao().ato.formulario.controls.motivo.value).toBe('');
  });
  it('bloqueia e avisa quando uma banca editada mudou na versão atual', async () => {
    const edicao = publicacao().edicao;
    const atual = edicao.base();
    if (!atual) throw new Error('Base ausente');
    edicao.abrir({
      ...atual,
      documento: {
        ...atual.documento,
        etapas: [
          {
            chave: 'existente',
            nome: 'Etapa',
            bancas: [{ chave: 'banca', tipoBancaCodigo: 'ANTERIOR' }],
          },
        ],
      },
    });
    prepararBancaEditada();
    await publicarERelerBanca();
    const aviso = tela().querySelector<HTMLElement>('#inclusoes-descartadas');
    expect(aviso?.textContent).toContain('Banca: EDITADA');
    expect(document.activeElement).toBe(aviso);
    expect(botao('Enviar retificação')?.disabled).toBe(true);
    botao('Entendi, manter a versão atual')?.click();
    await atualizar();
    expect(botao('Enviar retificação')?.disabled).toBe(false);
  });
});
