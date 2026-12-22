import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH, StatusArquivoEnviadoCodigo } from '@uniplus/shared-data/selecao';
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
const URL_B = 'http://localhost:9000/uniplus-selecao/anexos/b?X-Amz-Signature=b';
const ROTA_DOCUMENTOS = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/documentos-a-publicar`;
function arquivo(nome: string): File {
  return new File([new Uint8Array(2048).fill(37)], nome);
}
function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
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
let servidor: AnexoDoEditalDto[] = [];
describe('AnexosDoEditalComponent', () => {
  let fixture: ComponentFixture<AnexosDoEditalComponent>;
  let componente: AnexosDoEditalComponent;
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;
  let leiturasEsperadas: number;
  beforeEach(async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [AnexosDoEditalComponent],
      providers: [
        LeituraDoAtoPublicado,
        { provide: BASE_DA_LEITURA, useValue: 'http://localhost:5000' },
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
  async function confirmarEnvio(confirmacao: string): Promise<void> {
    const pedido = controller.expectOne(confirmacao);
    registrarNoServidor(pedido, 'b.pdf');
    pedido.flush(documentoConfirmado(DOCUMENTO_B, 'a'.repeat(64), '2026-08-20T12:05:00Z'));
    await tick();
  }
  async function enviarEAlterarNome(): Promise<void> {
    componente.aoEscolherArquivos([arquivo('b.pdf')]);
    await tick();
    const { confirmacao } = await iniciarEEnviar(DOCUMENTO_B, URL_B, 'application/pdf');
    componente.renomear(DOCUMENTO_A, { target: { value: 'Novo' } } as unknown as Event);
    const gravacao = componente.guardarNomes();
    await confirmarEnvio(confirmacao);
    const pedido = controller.expectOne((r) => r.method === 'PUT' && r.url.includes('anexos'));
    expect(pedido.request.body.anexos).toHaveLength(2);
    pedido.flush(servidor);
    await gravacao;
  }
  it('relê o envio antes de guardar nome alterado durante o envio', async () => {
    leiturasEsperadas = 3;
    servidor.push(anexoDoServidor(DOCUMENTO_A, 'a.pdf', 1));
    await TestBed.inject(ListaDeAnexosDoRascunho).reler();
    await enviarEAlterarNome();
  });
  it('relê após envio mesmo ao sair da Revisão', async () => {
    leiturasEsperadas = 2;
    componente.aoEscolherArquivos([arquivo('b.pdf')]);
    await tick();
    const { confirmacao } = await iniciarEEnviar(DOCUMENTO_B, URL_B, 'application/pdf');
    store.passoAtual.set(0);
    await confirmarEnvio(confirmacao);
    expect(store.draft().publicacao.anexos[0].noServidor?.nome).toBe('b');
  });

  it('mostra só o formato sem situação do servidor', () => {
    store.patchObjectSection('publicacao', {
      anexos: [{ id: 'a', nome: 'A', nomeArquivo: 'a.pdf', fase: 'enviando', progress: 10 }],
    });
    expect(componente.itens()[0].detalhe).toBe('PDF');
    expect(componente.listaDeConsulta()[0].formato).toBe('PDF');
  });

  it('não repete a situação anunciada na mensagem', () => {
    const recebido = anexoDoServidor(DOCUMENTO_A, 'a.pdf', 1);
    store.patchObjectSection('publicacao', {
      anexos: [
        {
          id: 'a',
          nome: 'A',
          nomeArquivo: 'a.pdf',
          fase: 'erro',
          progress: 100,
          mensagem: 'Arquivo indisponível.',
          noServidor: {
            ...recebido,
            situacao: {
              ...recebido.situacao,
              codigo: StatusArquivoEnviadoCodigo.RECUSADO,
              rotulo: 'Recusado',
            },
          },
        },
      ],
    });
    expect(componente.itens()[0].detalhe).toBe('PDF');
    expect(componente.itens()[0].mensagem).toBe('Recusado. Arquivo indisponível.');
  });
});
