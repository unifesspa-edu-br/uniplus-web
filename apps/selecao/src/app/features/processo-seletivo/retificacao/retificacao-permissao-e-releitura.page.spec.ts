import { grupoDoAnexo } from './formulario-dos-anexos';
import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  MENSAGEM_SEM_RESPOSTA,
  apiFailure,
  apiOk,
  type ApiResult,
} from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { editarData, listarDatas } from './datas-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { ReleituraDaRetificacao } from './releitura-da-retificacao.service';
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
  responderLeitura,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

const headers = new HttpHeaders();
const problema = (status: number) => ({
  type: 'about:blank',
  title: 'Falha completa',
  detail: 'Detalhe da falha',
  code: 'uniplus.selecao.falha',
  traceId: '',
  status,
});
let http: HttpTestingController;
let fixture: ComponentFixture<RetificacaoDoProcessoPage>;
let resposta: ApiResult<never[]>;
let possuiCodigo: boolean;
let falhaDosAtos = false;
const documentoComData = (inicio: string) => ({
  ...documentoDaVersao('Processo'),
  cronograma: {
    fases: [{ chave: 'inscricao', tipoFaseCodigo: 'INSCRICAO', tipoFaseNome: 'Inscrição', inicio }],
  },
});
let listar: ReturnType<typeof vi.fn>;
const tela = () => fixture.nativeElement as HTMLElement;
const botao = (texto: string) =>
  [...tela().querySelectorAll('button')].find((item) => item.textContent?.includes(texto));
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
    .flush(documentoComData('2027-01-01T12:00:00Z'), comEtag('"v3"'));
  await atualizar();
}
function preencher(): void {
  const { ato, arquivos } = fixture.debugElement.injector.get(PublicacaoDaRetificacao);
  ato.formulario.controls.motivo.setValue('Correção das datas');
  ato.formulario.controls.ato.controls.tipoAtoCodigo.setValue('PORTARIA');
  ato.formulario.controls.ato.controls.orgao.setValue('Reitoria');
  ato.formulario.controls.ato.controls.serie.setValue('1');
  ato.formulario.controls.ato.controls.ano.setValue('2027');
  ato.formulario.controls.ato.controls.dataDoAto.setValue({
    texto: '2027-01-15',
    incompleta: false,
  });
  ato.formulario.controls.ato.controls.assinante.setValue('Reitoria');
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
function recusar(): string | null {
  const pedido = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  const chave = pedido.request.headers.get('Idempotency-Key');
  pedido.flush(problema(412), {
    status: 412,
    statusText: 'Erro',
    headers: { 'Content-Type': 'application/problem+json' },
  });
  return chave;
}
function responderAtual(situacao = SituacaoDoProcessoSeletivoCodigo.PUBLICADO): void {
  http.expectOne(rotaDoProcesso(PROCESSO_ID)).flush(processoNaSituacao(PROCESSO_ID, situacao));
  responderAndamento(http, PROCESSO_ID, 3);
  http
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush(documentoComData('2027-01-02T12:00:00Z'), comEtag('"v4"'));
}
function exigir<T>(valor: T | null | undefined): T {
  if (valor == null) throw new Error('Dado de teste ausente');
  return valor;
}
beforeEach(() => {
  falhaDosAtos = false;
  possuiCodigo = true;
  resposta = apiOk([], 200, headers);
  listar = vi.fn(() => of(resposta));
  montarPagina([
    {
      provide: PermissoesService,
      useValue: { estado: signal('carregada'), tem: () => possuiCodigo, recarregar: vi.fn() },
    },
    {
      provide: DocumentosEAtosDoProcessoApi,
      useValue: {
        listarDocumentosAPublicar: listar,
        listarAtosDoProcesso: () =>
          of(
            falhaDosAtos
              ? apiFailure(problema(403), 403, headers)
              : apiOk([{ id: 'ato', anexos: [] }], 200, headers),
          ),
      },
    },
  ]);
  http = TestBed.inject(HttpTestingController);
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
});
afterEach(() => http.verify());
describe('Permissão para retificar na página', () => {
  it('oferece envio quando a permissão é confirmada', async () => {
    await abrir();
    expect(tela().querySelector('ui-file-upload')).not.toBeNull();
    expect(botao('Enviar retificação')?.getAttribute('aria-disabled')).toBeNull();
  });
  it.each([404, 403])('apresenta a resposta %i sem oferecer envio', async (status) => {
    resposta = apiFailure(problema(status), status, headers);
    await abrir();
    expect(tela().querySelector('ui-file-upload')).toBeNull();
    expect(botao('Enviar retificação')?.getAttribute('aria-disabled')).toBe('true');
    expect(botao('Enviar retificação')?.disabled).toBe(false);
    botao('Enviar retificação')?.click();
    fixture.detectChanges();
    expect(tela().querySelector('dialog[open]')).toBeNull();
    expect(tela().textContent).toContain(
      status === 403 ? 'Detalhe da falha' : 'Você pode preencher',
    );
  });
  it('anuncia a recusa 403 e mantém a explicação da publicação', async () => {
    resposta = apiFailure(problema(403), 403, headers);
    await abrir();
    const falha = tela().querySelector('sel-falha-da-api');
    expect(falha?.closest('ui-alert [role="alert"]')?.textContent).toContain('Detalhe da falha');
    expect(tela().querySelectorAll('p p')).toHaveLength(0);
    expect(tela().querySelectorAll('p ul')).toHaveLength(0);
    expect(botao('Enviar retificação')?.getAttribute('aria-disabled')).toBe('true');
    expect(tela().querySelector('#permissao-para-publicar')?.textContent).toContain(
      'Confira a falha acima.',
    );
  });
  it.each([
    ['uniplus.selecao.falha', 'Falha completa'],
    ['externo.erro', MENSAGEM_SEM_RESPOSTA],
  ])('mostra o texto da falha 500 ao conferir permissão: %s', async (code, esperado) => {
    resposta = apiFailure({ ...problema(500), code }, 500, headers);
    await abrir();
    const aviso = tela().querySelector('sel-falha-da-api');
    expect(aviso?.textContent).toContain(esperado);
    expect(aviso?.closest('[role="alert"]')).not.toBeNull();
    if (code === 'externo.erro') expect(aviso?.textContent).not.toContain('Falha completa');
  });
  it('permite tentar de novo após falha de rede', async () => {
    resposta = apiFailure({ ...problema(0), code: 'uniplus.client.network_error' }, 0, headers);
    await abrir();
    expect(tela().textContent).toContain('Não foi possível conferir se você pode publicar');
    resposta = apiOk([], 200, headers);
    botao('Tentar de novo')?.click();
    await atualizar();
    expect(listar).toHaveBeenCalledTimes(2);
    expect(tela().querySelector('ui-file-upload')).not.toBeNull();
  });
  it('não consulta documentos nem oferece envio sem o código', async () => {
    possuiCodigo = false;
    await abrir();
    expect(listar).not.toHaveBeenCalled();
    expect(tela().querySelector('ui-file-upload')).toBeNull();
    botao('Enviar retificação')?.click();
    expect(tela().querySelector('dialog[open]')).toBeNull();
  });
  it('mantém a versão alterada ao descartar e carrega a versão atual', async () => {
    await abrir();
    preencher();
    await enviar();
    recusar();
    await atualizar();
    const releitura = fixture.debugElement.injector.get(ReleituraDaRetificacao);
    releitura.anexosSubstituidos.set(true);
    botao('Descartar alterações')?.click();
    fixture.detectChanges();
    expect(
      fixture.debugElement.injector.get(PublicacaoDaRetificacao).ato.formulario.controls.motivo
        .value,
    ).toBe('Correção das datas');
    const botoes = tela().querySelectorAll<HTMLButtonElement>(
      '[data-testid="confirm-dialog-confirm"]',
    );
    botoes[botoes.length - 1]?.click();
    await atualizar();
    expect(
      fixture.debugElement.injector.get(PublicacaoDaRetificacao).ato.formulario.controls.motivo
        .value,
    ).toBe('');
    expect(releitura.anexosSubstituidos()).toBe(false);
    expect(botao('Carregar a versão atual')).toBeDefined();
    botao('Carregar a versão atual')?.click();
    responderAtual();
    await atualizar();
    expect(botao('Carregar a versão atual')).toBeUndefined();
  });
  it('carrega a versão atual e usa ETag e chave novos no envio seguinte', async () => {
    await abrir();
    preencher();
    const edicao = fixture.debugElement.injector.get(RetificacaoEmEdicao);
    const parte = listarDatas(exigir(edicao.documento()))[0];
    edicao.aplicar(editarData(parte, 'inicio', '2027-01-03T09:00', parte));
    await enviar();
    const chave = recusar();
    await atualizar();
    botao('Carregar a versão atual')?.click();
    responderAtual();
    await atualizar();
    expect(tela().textContent).toContain('ao abrir era');
    expect(tela().textContent).toContain('você informou');
    expect(listarDatas(exigir(edicao.documento()))[0].inicio).toContain('2027-01-03T12:00:00');
    expect(
      fixture.debugElement.injector.get(PublicacaoDaRetificacao).ato.formulario.controls.motivo
        .value,
    ).toBe('Correção das datas');
    await enviar();
    const pedido = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
    expect(pedido.request.headers.get('If-Match')).toBe('"v4"');
    expect(pedido.request.headers.get('Idempotency-Key')).not.toBe(chave);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await atualizar();
    responderLeitura(http, PROCESSO_ID);
    await atualizar();
  });
  it('mantém a data incompleta e impede a publicação após carregar a versão atual', async () => {
    await abrir();
    preencher();
    await enviar();
    recusar();
    await atualizar();
    const campo = exigir(tela().querySelector<HTMLInputElement>('#retificacao-fase-0-inicio'));
    Object.defineProperty(campo, 'validity', { value: { badInput: true }, configurable: true });
    campo.dispatchEvent(new Event('input'));
    campo.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    botao('Carregar a versão atual')?.click();
    responderAtual();
    await atualizar();
    expect(tela().querySelector('#retificacao-fase-0-inicio')).toBe(campo);
    expect(tela().textContent).toContain('Complete a data e a hora.');
    botao('Enviar retificação')?.click();
    fixture.detectChanges();
    expect(tela().querySelector('dialog[open]')).toBeNull();
  });
  it('mostra a falha da releitura e permite repetir', async () => {
    await abrir();
    preencher();
    await enviar();
    recusar();
    await atualizar();
    botao('Carregar a versão atual')?.click();
    http.expectOne(rotaDoProcesso(PROCESSO_ID)).flush(problema(503), {
      status: 503,
      statusText: 'Erro',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    responderAndamento(http, PROCESSO_ID, 3);
    http
      .expectOne(rotaDaConfiguracao(PROCESSO_ID))
      .flush(documentoDaVersao('Processo'), comEtag('"v3"'));
    await atualizar();
    expect(tela().textContent).toContain('Detalhe da falha');
    botao('Carregar a versão atual')?.click();
    responderAtual();
    await atualizar();
    expect(botao('Carregar a versão atual')).toBeUndefined();
  });
  it('explica quando o processo não pode mais ser retificado', async () => {
    await abrir();
    preencher();
    await enviar();
    recusar();
    await atualizar();
    botao('Carregar a versão atual')?.click();
    responderAtual(SituacaoDoProcessoSeletivoCodigo.RASCUNHO);
    await atualizar();
    expect(tela().textContent).toContain('Este processo não pode mais ser retificado');
    expect(tela().querySelector(`a[href="/processo-seletivo/${PROCESSO_ID}"]`)).not.toBeNull();
  });
  it('permite enviar mantendo anexos quando a leitura de atos falha', async () => {
    falhaDosAtos = true;
    await abrir();
    preencher();
    expect(tela().textContent).toContain('Detalhe da falha');
    await enviar();
    const pedido = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
    expect(pedido.request.body.anexos).toBeUndefined();
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await atualizar();
    responderLeitura(http, PROCESSO_ID);
    await atualizar();
  });
  it.each([false, true])(
    'permite publicar mantendo anexos após falha na releitura (alterando: %s)',
    async (alterando) => {
      await abrir();
      preencher();
      const arquivos = fixture.debugElement.injector.get(PublicacaoDaRetificacao).arquivos;
      arquivos.formulario.controls.escolha.setValue(alterando ? 'alterar' : 'manter');
      await enviar();
      recusar();
      await atualizar();
      falhaDosAtos = true;
      botao('Carregar a versão atual')?.click();
      responderAtual();
      await atualizar();
      expect(arquivos.alterando()).toBe(false);
      expect(tela().textContent).toContain('Detalhe da falha');
      if (alterando) {
        expect(tela().textContent).toContain('A escolha voltou para manter os anexos');
        expect(tela().textContent).toContain('Confira antes de publicar');
      }
      await enviar();
      const pedido = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
      expect(pedido.request.body.anexos).toBeUndefined();
      expect(pedido.request.headers.get('If-Match')).toBe('"v4"');
      pedido.flush(null, { status: 204, statusText: 'No Content' });
      await atualizar();
      responderLeitura(http, PROCESSO_ID);
      await atualizar();
    },
  );
  it('avisa quando a lista editada é substituída na releitura', async () => {
    await abrir();
    preencher();
    const arquivos = fixture.debugElement.injector.get(PublicacaoDaRetificacao).arquivos;
    arquivos.formulario.controls.escolha.setValue('alterar');
    arquivos.formulario.controls.herdados.push(
      grupoDoAnexo({
        chave: 'anexo',
        documentoAPublicarId: 'documento',
        nome: 'Anexo',
        arquivo: 'anexo.pdf',
        formato: 'PDF',
      }),
    );
    arquivos.anexosLidos.set([{ ...arquivos.herdados()[0], nome: 'Anterior' }]);
    await enviar();
    recusar();
    await atualizar();
    botao('Carregar a versão atual')?.click();
    responderAtual();
    await atualizar();
    expect(tela().textContent).toContain('A lista de anexos que você editou foi substituída');
  });
});
