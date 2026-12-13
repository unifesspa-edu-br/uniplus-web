import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiOk } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import {
  responderAnalise,
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  processoNaSituacao,
  montarPagina,
  iniciarPagina,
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
const problema = (status: number) => ({
  type: 'about:blank',
  title: 'Falha completa',
  detail: 'Detalhe da falha',
  code: 'falha',
  traceId: '',
  status,
});
async function atualizar(): Promise<void> {
  await tick();
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
}
async function abrir(): Promise<void> {
  fixture = iniciarPagina();
  http
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(http, PROCESSO_ID, 3);
  http
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush(documentoDaVersao('Processo'), comEtag('"v3"'));
  await atualizar();
}
function preencher(): void {
  const { ato, arquivos } = fixture.debugElement.injector.get(PublicacaoDaRetificacao);
  ato.formulario.patchValue({
    motivo: 'Correção das datas',
    periodoInscricaoInicio: { texto: '2027-01-15T10:00', incompleta: false },
    periodoInscricaoFim: { texto: '2027-01-20T10:00', incompleta: false },
    ato: {
      tipoAtoCodigo: 'PORTARIA',
      orgao: 'Reitoria',
      serie: '1',
      ano: '2027',
      dataDoAto: { texto: '2027-01-15', incompleta: false },
      assinante: 'Reitoria',
    },
  });
  arquivos.edital.arquivos.set([
    {
      id: 'edital',
      nome: 'Edital',
      nomeArquivo: 'edital.pdf',
      progress: 100,
      fase: 'confirmado',
      documentoAPublicarId: 'documento',
    },
  ]);
  fixture.detectChanges();
}
async function enviar(): Promise<void> {
  botao('Enviar retificação')?.click();
  fixture.detectChanges();
  await responderAnalise(http);
  fixture.detectChanges();
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  fixture.detectChanges();
}
const etapa = { chave: 'etapa', nome: 'Etapa fictícia' };
const recusasDosCampos = [
  {
    field: '/etapas/0/inicio',
    id: 'retificacao-etapa-0-inicio',
    erro: 'retificacao-etapa-0-inicio-recusas',
    message: 'Data da etapa recusada',
  },
  {
    field: 'motivo',
    id: 'retificacao-motivo',
    erro: 'retificacao-motivo-recusas',
    message: 'Motivo recusado',
  },
  {
    field: 'ato.dataDoAto',
    id: 'retificacao-dataDoAto',
    erro: 'retificacao-dataDoAto-recusas',
    message: 'Data do ato recusada',
  },
  {
    field: 'documentoEditalId',
    id: 'retificacao-edital',
    erro: 'retificacao-edital-recusas',
    message: 'Edital recusado',
  },
  {
    field: 'anexos[0].nome',
    id: 'retificacao-herdado-0',
    erro: 'retificacao-herdado-erros-0',
    message: 'Nome do anexo recusado',
  },
];
const edicao = () => fixture.debugElement.injector.get(PublicacaoDaRetificacao).edicao;

function responderConflito(comRecusa: boolean, todos = false): void {
  const errors = comRecusa
    ? (todos ? recusasDosCampos : recusasDosCampos.slice(1, 2)).map(({ field, message }) => ({
        field,
        code: 'invalido',
        message,
      }))
    : [];
  http
    .expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`)
    .flush(
      { ...problema(409), code: 'uniplus.concorrencia.conflito', errors },
      { status: 409, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
}

function responderReleitura(comData: boolean): void {
  const documento = documentoDaVersao('Processo', 4);
  const configuracao = comData
    ? { ...documento, etapas: [{ ...etapa, inicio: '2027-01-02T12:00:00Z' }] }
    : documento;
  http
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(http, PROCESSO_ID, 4);
  http.expectOne(rotaDaConfiguracao(PROCESSO_ID)).flush(configuracao, comEtag('"v4"'));
}

function abrirEtapaSemData(): void {
  const base = edicao().base();
  if (!base) throw new Error('Base ausente');
  edicao().abrir({ ...base, documento: { ...base.documento, etapas: [etapa] } });
}

function digitarDataParcial(): HTMLInputElement {
  const campo = tela().querySelector('#retificacao-etapa-0-inicio') as HTMLInputElement;
  campo.focus();
  expect(campo.value).toBe('');
  Object.defineProperty(campo, 'validity', { value: { badInput: true }, configurable: true });
  campo.dispatchEvent(new Event('keyup'));
  return campo;
}

function conferirRecusaNoCampo(): void {
  const campo = tela().querySelector('#retificacao-motivo');
  expect(campo?.getAttribute('aria-invalid')).toBe('true');
  expect(campo?.getAttribute('aria-describedby')).toContain('retificacao-motivo-recusas');
  expect(tela().querySelector('#retificacao-motivo-recusas')?.textContent).toContain(
    'Motivo recusado',
  );
  expect(tela().querySelector('#resumo-da-falha')?.textContent).toContain('Motivo recusado');
}

async function enviarComConflito(comRecusa: boolean, todos = false): Promise<void> {
  preencher();
  await enviar();
  responderConflito(comRecusa, todos);
  await atualizar();
}

function conferirPublicacaoImpedida(): void {
  botao('Enviar retificação')?.click();
  fixture.detectChanges();
  expect(tela().querySelector('#resumo-das-faltas')?.textContent).toContain(
    'Complete a data e a hora.',
  );
  http.expectNone(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
}

async function confirmarDescarte(): Promise<void> {
  botao('Descartar alterações')?.click();
  fixture.detectChanges();
  const botoes = tela().querySelectorAll<HTMLButtonElement>(
    '[data-testid="confirm-dialog-confirm"]',
  );
  botoes[botoes.length - 1]?.click();
  await atualizar();
}

function conferirRecusas(ativas: boolean): void {
  for (const recusa of recusasDosCampos) conferirRecusa(recusa, ativas);
}

function conferirRecusa(recusa: (typeof recusasDosCampos)[number], ativa: boolean): void {
  const campo = tela().querySelector(`#${recusa.id}`);
  const mensagem = tela().querySelector(`#${recusa.erro}`)?.textContent ?? '';
  const descricao = campo?.getAttribute('aria-describedby') ?? '';
  expect.soft(campo, recusa.message).not.toBeNull();
  expect.soft(campo?.getAttribute('aria-invalid') === 'true', recusa.message).toBe(ativa);
  expect.soft(descricao.includes(recusa.erro), recusa.message).toBe(ativa);
  expect.soft(mensagem.includes(recusa.message), recusa.message).toBe(ativa);
}

function conferirConflitoAposDescarte(): void {
  const resumo = tela().querySelector('#resumo-da-falha');
  for (const texto of [
    'Falha completa',
    'Detalhe da falha',
    'uniplus.concorrencia.conflito',
    ...recusasDosCampos.map((item) => item.message),
  ])
    expect(resumo?.textContent).toContain(texto);
  expect(botao('Carregar a versão atual')).toBeDefined();
  expect(botao('Enviar retificação')?.disabled).toBe(true);
  http.expectNone(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
}

const anexoHerdado = {
  documentoAPublicarId: 'anexo',
  nomeArquivo: 'regulamento.pdf',
  nomeDeExibicao: 'Regulamento',
  tipoDeMidia: 'application/pdf',
  hashSha256: null,
};

async function conferirDescarteComAnexo(): Promise<void> {
  await confirmarDescarte();
  conferirConflitoAposDescarte();
  fixture.debugElement.injector
    .get(PublicacaoDaRetificacao)
    .arquivos.formulario.controls.escolha.setValue('alterar');
  await atualizar();
  conferirRecusas(false);
}

async function conferirNovoEnvio(): Promise<void> {
  botao('Carregar a versão atual')?.click();
  responderReleitura(false);
  await atualizar();
  await enviarComConflito(true);
  conferirRecusaNoCampo();
}

beforeEach(() => {
  const headers = new HttpHeaders();
  montarPagina([
    { provide: PermissoesService, useValue: { estado: signal('carregada'), tem: () => true } },
    {
      provide: DocumentosEAtosDoProcessoApi,
      useValue: {
        listarDocumentosAPublicar: () => of(apiOk([], 200, headers)),
        listarAtosDoProcesso: () =>
          of(apiOk([{ id: 'ato', anexos: [anexoHerdado] }], 200, headers)),
      },
    },
  ]);
  http = TestBed.inject(HttpTestingController);
});
afterEach(() => http.verify());
describe('Concorrência na retificação', () => {
  it.each([
    ['uniplus.selecao.versao_configuracao.numero_duplicado', true],
    ['uniplus.selecao.processo_seletivo.conflito_de_concorrencia', true],
    ['uniplus.concorrencia.conflito', true],
    ['uniplus.publicacoes.ato_vivo', false],
  ])('apresenta a recusa 409 %s e oferece releitura quando necessário', async (codigo, mudou) => {
    await abrir();
    preencher();
    await enviar();
    const falha = { ...problema(409), code: codigo, type: `https://exemplo.org/${codigo}` };
    http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`).flush(falha, {
      status: 409,
      statusText: 'Erro',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await atualizar();
    const envio = fixture.debugElement.injector.get(PublicacaoDaRetificacao).envio;
    expect(envio.estado().estado).toBe(mudou ? 'versaoMudou' : 'recusado');
    expect(Boolean(botao('Carregar a versão atual'))).toBe(mudou);
    expect(tela().textContent).toContain('Falha completa');
    expect(tela().textContent).toContain('Detalhe da falha');
    expect(tela().textContent).toContain(codigo);
    expect(tela().querySelector(`a[href="https://exemplo.org/${codigo}"]`)).not.toBeNull();
  });
  it('mostra a recusa de campo no conflito e a remove após carregar a versão atual', async () => {
    await abrir();
    await enviarComConflito(true);
    conferirRecusaNoCampo();
    botao('Carregar a versão atual')?.click();
    responderReleitura(false);
    await atualizar();
    expect(tela().querySelector('#retificacao-motivo-recusas')?.textContent).not.toContain(
      'Motivo recusado',
    );
    expect(tela().querySelector('#resumo-da-falha')).toBeNull();
  });

  it('esquece a recusa do campo ao descartar e mostra outra no próximo envio', async () => {
    await abrir();
    abrirEtapaSemData();
    fixture.debugElement.injector
      .get(PublicacaoDaRetificacao)
      .arquivos.formulario.controls.escolha.setValue('alterar');
    await enviarComConflito(true, true);
    conferirRecusas(true);
    await conferirDescarteComAnexo();
    await conferirNovoEnvio();
  });

  it('preserva data vazia parcialmente digitada durante a releitura', async () => {
    await abrir();
    abrirEtapaSemData();
    await enviarComConflito(false);
    botao('Carregar a versão atual')?.click();
    const escrita = vi.spyOn(digitarDataParcial(), 'value', 'set');
    responderReleitura(true);
    await atualizar();
    expect(escrita).not.toHaveBeenCalled();
    expect(
      edicao()
        .faltasDasDatas()
        .map((falta) => falta.mensagem),
    ).toContain('Complete a data e a hora.');
    expect(tela().textContent).toContain('A data que você está preenchendo está incompleta.');
    expect(tela().textContent).toContain('agora é 02/01/2027');
    conferirPublicacaoImpedida();
  });
});
