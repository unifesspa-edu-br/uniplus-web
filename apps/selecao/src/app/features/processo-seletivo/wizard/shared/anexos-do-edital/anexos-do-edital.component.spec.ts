import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { DocumentosEAtosDoProcessoApi, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { documentoConfirmado } from '../anexo-edital/anexo-edital.testing';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';
import { anexoDoServidor } from './anexos-do-edital.component.testing';
const BASE = 'http://localhost:5000';
const PROCESSO_ID = '01960000-0000-7000-0000-0000000005aa';
const DOCUMENTO_A = '01960000-0000-7000-0000-0000000005d1';
const DOCUMENTO_B = '01960000-0000-7000-0000-0000000005d2';
const URL_A = 'http://localhost:9000/uniplus-selecao/anexos/a?X-Amz-Signature=a';
const URL_B = 'http://localhost:9000/uniplus-selecao/anexos/b?X-Amz-Signature=b';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const ATO_ID = '01960000-0000-7000-0000-0000000005e1';
const ATO_DA_RETIFICACAO = '01960000-0000-7000-0000-0000000005e2';
const ROTA_ATOS = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/atos`;
const ROTA_DOCUMENTOS = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/documentos-a-publicar`;
function arquivo(nome: string): File {
  return new File([new Uint8Array(2048).fill(37)], nome);
}
function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
function problema(status: number, code: string, title: string) {
  return {
    body: { type: 'about:blank', title, status, code, traceId: 'trace-1' },
    opts: {
      status,
      statusText: title,
      headers: { 'Content-Type': 'application/problem+json' },
    },
  };
}
function iniciacao(documentoAPublicarId: string, urlUpload: string, contentTypeExigido: string) {
  return {
    documentoAPublicarId,
    urlUpload,
    contentTypeExigido,
    expiraEm: new Date(Date.now() + 900_000).toISOString(),
  };
}
function registrarNoServidor(confirmacao: TestRequest, nomeArquivo: string): void {
  const documentoId = confirmacao.request.url.split('/').at(-2) ?? '';
  servidor.push(anexoDoServidor(documentoId, nomeArquivo, servidor.length + 1));
}
async function confirmarAnexo(
  controller: HttpTestingController,
  confirmacao: TestRequest,
  documento: ReturnType<typeof documentoConfirmado>,
  nomeArquivo: string,
): Promise<void> {
  registrarNoServidor(confirmacao, nomeArquivo);
  confirmacao.flush(documento);
  await tick();
  controller.expectNone((r) => r.method === 'GET' && r.url === ROTA_DOCUMENTOS);
}
let servidor: AnexoDoEditalDto[] = [];
describe('AnexosDoEditalComponent', () => {
  let fixture: ComponentFixture<AnexosDoEditalComponent>;
  let componente: AnexosDoEditalComponent;
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;
  let host: HTMLElement;
  let leiturasEsperadas: number;
  beforeEach(async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [AnexosDoEditalComponent],
      providers: [
        ProcessoSeletivoStore,
        ListaDeAnexosDoRascunho,
        AlteracoesDaListaDeAnexos,
        TrocaDeOrdemDosAnexos,
        NumeracaoDasRespostasRecusadas,
        { provide: PermissoesService, useValue: { tem: () => true } },
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    }).compileComponents();
    store = TestBed.inject(ProcessoSeletivoStore);
    servidor = [];
    leiturasEsperadas = 1;
    vi.spyOn(
      TestBed.inject(DocumentosEAtosDoProcessoApi),
      'listarAnexosDoEdital',
    ).mockImplementation(() =>
      of({
        ok: true,
        status: 200,
        headers: new HttpHeaders(),
        data: [...servidor],
      }),
    );
    fixture = TestBed.createComponent(AnexosDoEditalComponent);
    componente = fixture.componentInstance;
    host = fixture.nativeElement as HTMLElement;
    store = TestBed.inject(ProcessoSeletivoStore);
    controller = TestBed.inject(HttpTestingController);
    store.processoSeletivoId.set(PROCESSO_ID);
    store.passoAtual.set(store.totalDePassos - 1);
    fixture.detectChanges();
    await tick();
    fixture.detectChanges();
    expect(
      TestBed.inject(DocumentosEAtosDoProcessoApi).listarAnexosDoEdital,
    ).toHaveBeenCalledOnce();
  });
  afterEach(() => {
    expect(TestBed.inject(DocumentosEAtosDoProcessoApi).listarAnexosDoEdital).toHaveBeenCalledTimes(
      leiturasEsperadas,
    );
    controller.verify();
  });
  const anexos = () => store.draft().publicacao.anexos;
  async function iniciarEEnviar(
    documentoId: string,
    url: string,
    tipo: string,
  ): Promise<{ confirmacao: string }> {
    controller
      .expectOne(ROTA_DOCUMENTOS)
      .flush(iniciacao(documentoId, url, tipo), { status: 201, statusText: 'Created' });
    await tick();
    controller.expectOne(url).flush(null, { headers: { ETag: 'etag-do-arquivo' } });
    await tick();
    return { confirmacao: `${ROTA_DOCUMENTOS}/${documentoId}/confirmacao` };
  }
  it('envia dois anexos um de cada vez, com a finalidade e o tipo de mídia de cada um', async () => {
    leiturasEsperadas = 3;
    componente.aoEscolherArquivos([arquivo('cronograma.pdf'), arquivo('modelo.docx')]);
    await tick();
    const inicioA = controller.expectOne(ROTA_DOCUMENTOS);
    expect(inicioA.request.body).toEqual({
      finalidade: 'ANEXO_DO_EDITAL',
      nomeArquivo: 'cronograma.pdf',
      tipoDeMidia: 'application/pdf',
    });
    inicioA.flush(iniciacao(DOCUMENTO_A, URL_A, 'application/pdf'), {
      status: 201,
      statusText: 'Created',
    });
    await tick();
    controller.expectOne(URL_A).flush(null, { headers: { ETag: 'etag-do-arquivo' } });
    await tick();
    controller.expectNone(ROTA_DOCUMENTOS);
    await confirmarAnexo(
      controller,
      controller.expectOne(`${ROTA_DOCUMENTOS}/${DOCUMENTO_A}/confirmacao`),
      documentoConfirmado(DOCUMENTO_A, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
      'cronograma.pdf',
    );
    await tick();
    expect(TestBed.inject(DocumentosEAtosDoProcessoApi).listarAnexosDoEdital).toHaveBeenCalledTimes(
      2,
    );
    const inicioB = controller.expectOne(ROTA_DOCUMENTOS);
    expect(inicioB.request.body).toMatchObject({ nomeArquivo: 'modelo.docx', tipoDeMidia: DOCX });
    inicioB.flush(iniciacao(DOCUMENTO_B, URL_B, DOCX), { status: 201, statusText: 'Created' });
    await tick();
    controller.expectOne(URL_B).flush(null, { headers: { ETag: 'etag-do-arquivo' } });
    await tick();
    await confirmarAnexo(
      controller,
      controller.expectOne(`${ROTA_DOCUMENTOS}/${DOCUMENTO_B}/confirmacao`),
      documentoConfirmado(DOCUMENTO_B, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
      'modelo.docx',
    );
    await tick();
    expect(anexos().map((a) => [a.fase, a.documentoAPublicarId, a.nome])).toEqual([
      ['confirmado', DOCUMENTO_A, 'cronograma'],
      ['confirmado', DOCUMENTO_B, 'modelo'],
    ]);
  });
  it('enfileira a segunda escolha atrás do envio em andamento', async () => {
    leiturasEsperadas = 3;
    componente.aoEscolherArquivos([arquivo('a.pdf')]);
    await tick();
    componente.aoEscolherArquivos([arquivo('b.pdf')]);
    await tick();
    const abertas = controller.match(ROTA_DOCUMENTOS);
    expect(abertas).toHaveLength(1);
    expect(abertas[0].request.body).toMatchObject({ nomeArquivo: 'a.pdf' });
    abertas[0].flush(null, { status: 500, statusText: 'x' });
    await tick();
    controller.expectOne(ROTA_DOCUMENTOS).flush(null, { status: 500, statusText: 'x' });
    await tick();
  });
  it('põe a nova tentativa atrás do anexo que ainda está enviando', async () => {
    leiturasEsperadas = 4;
    componente.aoEscolherArquivos([arquivo('a.pdf'), arquivo('b.pdf')]);
    await tick();
    controller.expectOne(ROTA_DOCUMENTOS).flush(null, { status: 500, statusText: 'x' });
    await tick();
    const segundo = controller.expectOne(ROTA_DOCUMENTOS);
    void componente.retomar(anexos()[0].id);
    await tick();
    controller.expectNone(ROTA_DOCUMENTOS);
    segundo.flush(null, { status: 500, statusText: 'x' });
    await tick();
    controller.expectOne(ROTA_DOCUMENTOS).flush(null, { status: 500, statusText: 'x' });
    await tick();
  });
  it('mostra a recusa do catálogo no anexo que falhou e segue para o próximo', async () => {
    leiturasEsperadas = 3;
    componente.aoEscolherArquivos([arquivo('a.pdf'), arquivo('b.pdf')]);
    await tick();
    const recusa = problema(
      422,
      'uniplus.selecao.documento_a_publicar.formato_nao_aceito_para_a_finalidade',
      'O formato do arquivo não é aceito para este documento.',
    );
    controller.expectOne(ROTA_DOCUMENTOS).flush(recusa.body, recusa.opts);
    await tick();
    fixture.detectChanges();
    expect(anexos()[0].fase).toBe('erro');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      'O formato do arquivo não é aceito',
    );
    controller.expectOne(ROTA_DOCUMENTOS).flush(iniciacao(DOCUMENTO_B, URL_B, 'application/pdf'), {
      status: 201,
      statusText: 'Created',
    });
    await tick();
    controller.expectOne(URL_B).flush(null, { headers: { ETag: 'etag-do-arquivo' } });
    await tick();
    await confirmarAnexo(
      controller,
      controller.expectOne(`${ROTA_DOCUMENTOS}/${DOCUMENTO_B}/confirmacao`),
      documentoConfirmado(DOCUMENTO_B, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
      'b.pdf',
    );
    await tick();
    expect(anexos().map((a) => a.fase)).toEqual(['confirmado', 'erro']);
  });
  it('retoma da confirmação, sem novo documento, quando só ela falhou', async () => {
    leiturasEsperadas = 3;
    componente.aoEscolherArquivos([arquivo('a.pdf')]);
    await tick();
    const { confirmacao } = await iniciarEEnviar(DOCUMENTO_A, URL_A, 'application/pdf');
    const queda = problema(503, 'uniplus.client.network_error', 'Serviço indisponível');
    controller.expectOne(confirmacao).flush(queda.body, queda.opts);
    await tick();
    expect(anexos()[0].fase).toBe('erro');
    expect(anexos()[0].confirmacaoIndefinida).toBe(true);
    void componente.retomar(anexos()[0].id);
    await tick();
    controller.expectNone(ROTA_DOCUMENTOS);
    await confirmarAnexo(
      controller,
      controller.expectOne(confirmacao),
      documentoConfirmado(DOCUMENTO_A, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
      'a.pdf',
    );
    await tick();
    expect(anexos()[0].fase).toBe('confirmado');
  });
  it('não oferece retirar o anexo enquanto ele é enviado', async () => {
    leiturasEsperadas = 2;
    componente.aoEscolherArquivos([arquivo('a.pdf')]);
    await tick();
    componente.retirar(anexos()[0].id);
    expect(anexos()).toHaveLength(1);
    expect(componente.itens()[0].podeRetirar).toBe(false);
    controller.expectOne(ROTA_DOCUMENTOS).flush(null, { status: 500, statusText: 'x' });
    await tick();
  });
  it('retira da lista o anexo que falhou', async () => {
    leiturasEsperadas = 3;
    componente.aoEscolherArquivos([arquivo('a.pdf')]);
    await tick();
    controller.expectOne(ROTA_DOCUMENTOS).flush(null, { status: 500, statusText: 'x' });
    await tick();
    componente.retirar(anexos()[0].id);
    await tick();
    expect(anexos()).toEqual([]);
  });
  it('recusa anexar antes de o processo existir', () => {
    store.processoSeletivoId.set(null);
    componente.aoEscolherArquivos([arquivo('a.pdf')]);
    expect(componente.recusa()).toContain('cadastro do processo precisa estar concluído');
    expect(anexos()).toEqual([]);
  });
  it('descarta a resposta de um envio de outro processo', async () => {
    componente.aoEscolherArquivos([arquivo('a.pdf')]);
    await tick();
    store.reset();
    store.processoSeletivoId.set('01960000-0000-7000-0000-0000000005bb');
    fixture.detectChanges();
    controller.expectOne(ROTA_DOCUMENTOS).flush(iniciacao(DOCUMENTO_A, URL_A, 'application/pdf'), {
      status: 201,
      statusText: 'Created',
    });
    await tick();
    controller.expectNone(URL_A);
    expect(anexos()).toEqual([]);
  });
  it('fica com a resposta da leitura mais nova quando a antiga chega depois', async () => {
    fixture.componentRef.setInput('publicado', true);
    fixture.componentRef.setInput('atoId', ATO_ID);
    fixture.detectChanges();
    await tick();
    const primeira = controller.expectOne(ROTA_ATOS);
    fixture.componentRef.setInput('atoId', ATO_DA_RETIFICACAO);
    fixture.detectChanges();
    await tick();
    const segunda = controller.expectOne(ROTA_ATOS);
    segunda.flush([{ id: ATO_DA_RETIFICACAO, anexos: [] }]);
    await tick();
    expect(componente.publicados()?.estado).toBe('lido');
    primeira.flush(null, { status: 500, statusText: 'x' });
    await tick();
    expect(componente.publicados()?.estado).toBe('lido');
  });
  it('sobe a espera dos anexos publicados antes da resposta e a derruba junto da falha', async () => {
    fixture.componentRef.setInput('publicado', true);
    fixture.componentRef.setInput('atoId', ATO_ID);
    fixture.detectChanges();
    await tick();
    expect(componente.leituraDosPublicados.pendente()).toBe(true);
    controller.expectOne(ROTA_ATOS).flush(null, { status: 500, statusText: 'x' });
    await tick();
    expect(componente.leituraDosPublicados.pendente()).toBe(false);
    expect(componente.leituraDosPublicados.visivel()).toBe(true);
  });
  describe('nome de exibição', () => {
    async function comAnexoConfirmado(): Promise<void> {
      leiturasEsperadas = 2;
      componente.aoEscolherArquivos([arquivo('cronograma.pdf')]);
      await tick();
      const { confirmacao } = await iniciarEEnviar(DOCUMENTO_A, URL_A, 'application/pdf');
      await confirmarAnexo(
        controller,
        controller.expectOne(confirmacao),
        documentoConfirmado(DOCUMENTO_A, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
        'cronograma.pdf',
      );
      await tick();
      fixture.detectChanges();
    }
    function campo(): HTMLInputElement {
      return host.querySelector<HTMLInputElement>(
        `#anexo-nome-${anexos()[0].id}`,
      ) as HTMLInputElement;
    }
    function digitar(valor: string): void {
      const input = campo();
      input.value = valor;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }
    it('começa pelo nome do arquivo sem a extensão e grava o que o operador digita', async () => {
      await comAnexoConfirmado();
      expect(campo().value).toBe('cronograma');
      digitar('Cronograma detalhado');
      expect(anexos()[0].nome).toBe('Cronograma detalhado');
      expect(host.textContent).toContain('Baixado como “Cronograma detalhado.pdf”');
    });
    it('mostra a extensão uma só vez quando o nome já vem com ela', async () => {
      await comAnexoConfirmado();
      digitar('Cronograma detalhado.pdf');
      expect(host.textContent).toContain('Baixado como “Cronograma detalhado.pdf”');
      expect(host.textContent).not.toContain('.pdf.pdf');
    });
    it('acusa o nome que o servidor recusaria, no campo e ligado a ele', async () => {
      await comAnexoConfirmado();
      digitar('pasta/cronograma');
      expect(campo().getAttribute('aria-invalid')).toBe('true');
      const erro = host.querySelector(`#anexo-nome-erro-${anexos()[0].id}`);
      expect(erro?.textContent).toContain('não pode ter');
      expect(campo().getAttribute('aria-describedby')).toContain(erro?.id ?? '?');
    });
    it('trava o campo enquanto uma gravação está em curso', async () => {
      await comAnexoConfirmado();
      store.salvando.set(true);
      fixture.detectChanges();
      expect(campo().readOnly).toBe(true);
      expect(campo().getAttribute('aria-disabled')).toBe('true');
      expect(campo().disabled).toBe(false);
    });
  });
});
