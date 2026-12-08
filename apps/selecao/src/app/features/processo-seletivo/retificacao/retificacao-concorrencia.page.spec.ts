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
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import {
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  processoNaSituacao,
  montarPagina,
  iniciarPagina,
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
  http
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush(documentoDaVersao('Processo'), comEtag('"v3"'));
  await atualizar();
}
function preencher(): void {
  const { ato, arquivos } = fixture.debugElement.injector.get(PublicacaoDaRetificacao);
  ato.formulario.patchValue({
    motivo: 'Correção das datas',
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
function enviar(): void {
  botao('Publicar retificação')?.click();
  fixture.detectChanges();
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  fixture.detectChanges();
}
beforeEach(() => {
  const headers = new HttpHeaders();
  montarPagina([
    { provide: PermissoesService, useValue: { estado: signal('carregada'), tem: () => true } },
    {
      provide: DocumentosEAtosDoProcessoApi,
      useValue: {
        listarDocumentosAPublicar: () => of(apiOk([], 200, headers)),
        listarAtosDoProcesso: () => of(apiOk([{ id: 'ato', anexos: [] }], 200, headers)),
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
    enviar();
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
});
