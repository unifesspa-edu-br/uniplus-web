import { signal } from '@angular/core';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { HttpHeaders } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ConfirmacaoDeSaida } from '../wizard/shared/saida-com-ato-digitado.guard';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { apiOk } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import {
  DocumentosEAtosDoProcessoApi,
  PublicacaoDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { BehaviorSubject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listarDatas } from './datas-da-retificacao';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  PROCESSO_ID,
  OUTRO_PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  processoNaSituacao,
  provedoresDeLeitura,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

const headers = new HttpHeaders();
let parametros: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
let http: HttpTestingController;
let fixture: ReturnType<typeof TestBed.createComponent<RetificacaoDoProcessoPage>>;
const tela = () => fixture.nativeElement as HTMLElement;
const publicacao = () => fixture.debugElement.injector.get(PublicacaoDaRetificacao);
const botao = (texto: string) =>
  [...tela().querySelectorAll('button')].find((item) => item.textContent?.includes(texto));
async function atualizar(): Promise<void> {
  await tick();
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
}
async function abrir(id: string): Promise<void> {
  http
    .expectOne(rotaDoProcesso(id))
    .flush(processoNaSituacao(id, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  http.expectOne(rotaDaConfiguracao(id)).flush(documentoDaVersao('Processo', 3), comEtag('"v3"'));
  await atualizar();
}
function preencher(): void {
  const { ato, arquivos } = publicacao();
  ato.motivo.set('Correção das datas');
  ato.tipoAtoCodigo.set('PORTARIA');
  ato.orgao.set('Reitoria');
  ato.serie.set('1');
  ato.ano.set('2027');
  ato.dataDoAto.set('2027-01-15');
  ato.assinante.set('Reitoria');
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
function registrarDataIncompleta(incompleta: boolean): void {
  const edicao = publicacao().edicao;
  edicao.documento.update(
    (documento) =>
      documento && { ...documento, etapas: [{ chave: 'etapa', nome: 'Etapa fictícia' }] },
  );
  const documento = edicao.documento();
  if (!documento) throw new Error('Documento ausente');
  publicacao().datas.registrar(listarDatas(documento)[0], 'inicio', incompleta, '');
}
function confirmar(): void {
  botao('Publicar retificação')?.click();
  fixture.detectChanges();
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  fixture.detectChanges();
}
const pedido = () => http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);

beforeEach(async () => {
  parametros = new BehaviorSubject(convertToParamMap({ id: PROCESSO_ID }));
  TestBed.configureTestingModule({
    imports: [RetificacaoDoProcessoPage],
    providers: [
      ...provedoresDeLeitura,
      { provide: PermissoesService, useValue: { estado: signal('carregada'), tem: () => true } },
      { provide: ConfirmacaoDeSaida, useValue: { confirmar: () => true } },
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { paramMap: parametros } },
      { provide: TiposAtoApi, useValue: { listar: () => of(apiOk([], 200, headers)) } },
      {
        provide: PublicacaoDoProcessoApi,
        useValue: { obterSnapshotVigente: () => of(apiOk({ atoId: 'ato' }, 200, headers)) },
      },
      {
        provide: DocumentosEAtosDoProcessoApi,
        useValue: {
          listarDocumentosAPublicar: () => of(apiOk([], 200, new HttpHeaders())),
          listarAtosDoProcesso: () => of(apiOk([{ id: 'ato', anexos: [] }], 200, headers)),
        },
      },
    ],
  });
  http = TestBed.inject(HttpTestingController);
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  fixture = TestBed.createComponent(RetificacaoDoProcessoPage);
  fixture.detectChanges();
  await abrir(PROCESSO_ID);
});
afterEach(() => http.verify());
describe('publicação da retificação', () => {
  it('acumula as faltas e destaca a confirmação sem mudanças de datas', async () => {
    registrarDataIncompleta(true);
    botao('Publicar retificação')?.click();
    await atualizar();
    expect(tela().querySelector('#resumo-das-faltas')?.textContent).toContain(
      'Complete a data e a hora.',
    );
    expect(tela().querySelector('#resumo-das-faltas')?.textContent).toContain('Informe o motivo');
    expect(tela().querySelector('#resumo-das-faltas')?.textContent).toContain('Envie o PDF');
    registrarDataIncompleta(false);
    preencher();
    botao('Publicar retificação')?.click();
    fixture.detectChanges();
    expect(tela().querySelector('dialog')?.textContent).toContain(
      'Nenhuma data muda nesta retificação',
    );
  });
  it('lista todas as faltas na ordem dos campos exibidos', () => {
    registrarDataIncompleta(true);
    expect(
      publicacao()
        .faltas()
        .map(({ campo, mensagem }) => ({ campo, mensagem })),
    ).toEqual([
      { campo: '/etapas/0/inicio', mensagem: 'Complete a data e a hora.' },
      { campo: 'motivo', mensagem: 'Informe o motivo da retificação.' },
      { campo: 'ato.tipoAtoCodigo', mensagem: 'Selecione o tipo do ato.' },
      { campo: 'ato.orgao', mensagem: 'Informe o órgão do ato de publicação.' },
      { campo: 'ato.serie', mensagem: 'Informe a série do ato de publicação.' },
      { campo: 'ato.ano', mensagem: 'Informe o ano do ato de publicação.' },
      { campo: 'ato.dataDoAto', mensagem: 'Informe a data do ato.' },
      { campo: 'ato.assinante', mensagem: 'Informe quem assina o ato.' },
      { campo: 'documentoEditalId', mensagem: 'Envie o PDF do edital de retificação.' },
    ]);
  });
  it('envia o corpo e ETag e navega após o sucesso', async () => {
    const avisar = vi.spyOn(TestBed.inject(NotificationService), 'success');
    preencher();
    confirmar();
    const requisicao = pedido();
    expect(requisicao.request.headers.get('If-Match')).toBe('"v3"');
    expect(requisicao.request.body).toEqual({
      configuracao: documentoDaVersao('Processo', 3),
      motivo: 'Correção das datas',
      documentoEditalId: 'documento',
      ato: {
        tipoAtoCodigo: 'PORTARIA',
        orgao: 'Reitoria',
        serie: '1',
        ano: 2027,
        dataDoAto: '2027-01-15',
        assinante: 'Reitoria',
      },
    });
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await atualizar();
    expect(avisar).toHaveBeenCalledOnce();
    expect(avisar).toHaveBeenCalledWith('Retificação publicada', 'Ela já aparece em Publicações.');
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith([
      '/processo-seletivo',
      PROCESSO_ID,
      'publicacoes',
    ]);
  });
  it('conserva o pedido e a chave na repetição', async () => {
    preencher();
    confirmar();
    const primeira = pedido();
    const corpo = primeira.request.body;
    const chave = primeira.request.headers.get('Idempotency-Key');
    primeira.error(new ProgressEvent('error'));
    await atualizar();
    expect(tela().textContent).toContain('Resposta não confirmada');
    botao('Repetir o envio')?.click();
    const segunda = pedido();
    expect(segunda.request.body).toEqual(corpo);
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(chave);
    segunda.flush(null, { status: 204, statusText: 'No Content' });
    await atualizar();
  });
  it('mostra as duas recusas no resumo e junto dos campos', async () => {
    preencher();
    confirmar();
    pedido().flush(
      {
        type: 'about:blank',
        traceId: '',
        title: 'Confira os dados',
        code: 'recusa',
        status: 422,
        errors: [
          { field: 'motivo', code: 'motivo_invalido', message: 'Motivo recusado' },
          { field: 'ato.orgao', code: 'orgao_invalido', message: 'Órgão recusado' },
          {
            code: 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado',
            message: 'Declare o ciclo.',
          },
        ],
      },
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await atualizar();
    expect(tela().querySelector('#resumo-da-falha')?.textContent).toContain('Motivo recusado');
    expect(tela().querySelector('#resumo-da-falha')?.textContent).toContain('Órgão recusado');
    expect(tela().querySelector('#resumo-da-falha')?.textContent).toContain(
      'Esta tela ainda não declara ciclos novos',
    );
    expect(tela().querySelector('#retificacao-motivo-recusas')?.textContent).toContain(
      'Motivo recusado',
    );
    expect(tela().querySelector('#retificacao-orgao-recusas')?.textContent).toContain(
      'Órgão recusado',
    );
  });
  it('conserva o digitado em 412 e limpa ao trocar de processo', async () => {
    preencher();
    confirmar();
    pedido().flush(
      { title: 'Versão mudou', code: 'versao', status: 412 },
      { status: 412, statusText: 'Precondition Failed' },
    );
    await atualizar();
    expect(publicacao().ato.motivo()).toBe('Correção das datas');
    expect(botao('Publicar retificação')?.disabled).toBe(true);
    const confirmacao = vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar');
    parametros.next(convertToParamMap({ id: OUTRO_PROCESSO_ID }));
    expect(confirmacao).toHaveBeenCalledTimes(1);
    fixture.detectChanges();
    await abrir(OUTRO_PROCESSO_ID);
    expect(publicacao().ato.motivo()).toBe('');
    expect(publicacao().arquivos.documentoEditalId()).toBeNull();
  });
});
