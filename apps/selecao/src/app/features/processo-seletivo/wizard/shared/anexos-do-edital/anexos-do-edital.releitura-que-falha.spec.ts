import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  SELECAO_BASE_PATH,
  type AnexoDoEditalDto,
} from '@uniplus/shared-data/selecao';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';
import { anexoDoServidor } from './anexos-do-edital.component.testing';
import {
  AVISO_LISTA_SEM_CONFERENCIA,
  ListaDeAnexosDoRascunho,
} from './lista-de-anexos-do-rascunho.service';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';

type Primeira = 'troca' | 'nomes' | 'retirada' | 'envio';
type Segunda = 'nomes' | 'troca';
const a = anexoDoServidor('a', 'A.pdf', 1);
const b = anexoDoServidor('b', 'B.pdf', 2);
const c = anexoDoServidor('c', 'C.pdf', 3);
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const rota = 'http://localhost:5000/api/selecao/processos-seletivos/processo/documentos-a-publicar';

class Cenario {
  readonly store = TestBed.inject(ProcessoSeletivoStore);
  readonly lista = TestBed.inject(ListaDeAnexosDoRascunho);
  readonly alteracoes = TestBed.inject(AlteracoesDaListaDeAnexos);
  readonly troca = TestBed.inject(TrocaDeOrdemDosAnexos);
  readonly api = TestBed.inject(DocumentosEAtosDoProcessoApi);
  readonly http = TestBed.inject(HttpTestingController);
  readonly fixture = TestBed.createComponent(AnexosDoEditalComponent);
  readonly resposta = new Subject<never>();
  servidor: AnexoDoEditalDto[] = [a, b, c];
  operacaoAnterior: Promise<unknown> | undefined;

  async montar(): Promise<void> {
    this.store.processoSeletivoId.set('processo');
    this.store.passoAtual.set(this.store.totalDePassos - 1);
    vi.spyOn(this.api, 'listarAnexosDoEdital').mockReturnValue(
      of({ ok: true, status: 200, headers: new HttpHeaders(), data: this.servidor }),
    );
    vi.spyOn(this.api, 'definirAnexosDoEdital').mockReturnValue(
      throwError(() => new Error('rede')),
    );
    vi.spyOn(this.api, 'removerDocumentoAPublicar').mockReturnValue(this.resposta);
    document.body.appendChild(this.fixture.nativeElement);
    this.fixture.detectChanges();
    await tick();
    this.fixture.detectChanges();
  }

  renomear(): void {
    this.lista.atualizar(
      this.lista.anexos().map((item) => (item.id === 'b' ? { ...item, nome: 'Digitado' } : item)),
    );
  }

  async iniciar(primeira: Primeira): Promise<void> {
    if (primeira === 'envio') return this.prepararEnvio();
    if (primeira === 'nomes' || primeira === 'troca')
      vi.mocked(this.api.definirAnexosDoEdital).mockReturnValueOnce(this.resposta);
    if (primeira === 'nomes') this.renomear();
    this.operacaoAnterior = this.iniciarAlteracao(primeira);
    await tick();
  }

  iniciarAlteracao(primeira: Primeira): Promise<unknown> {
    if (primeira === 'troca') return this.troca.mover('a', 1);
    if (primeira === 'nomes') return this.alteracoes.guardarNomes();
    return this.alteracoes.retirar('a');
  }

  async prepararEnvio(): Promise<void> {
    this.fixture.componentInstance.aoEscolherArquivos([new File(['teste'], 'D.pdf')]);
    await tick();
    this.http.expectOne(rota).flush(this.destino());
    await tick();
    this.http.expectOne('http://storage/d').flush(null, { headers: { ETag: 'etag' } });
    await tick();
  }

  destino() {
    return {
      documentoAPublicarId: 'd',
      urlUpload: 'http://storage/d',
      contentTypeExigido: 'application/pdf',
      expiraEm: new Date(Date.now() + 900000).toISOString(),
    };
  }

  async perderResposta(primeira: Primeira): Promise<void> {
    if (primeira === 'envio') {
      this.http.expectOne(`${rota}/d/confirmacao`).error(new ProgressEvent('error'));
    } else this.resposta.error(new Error('rede'));
    await this.lista.aguardarPendentes();
  }

  async executar(primeira: Primeira, segunda: Segunda): Promise<void> {
    await this.iniciar(primeira);
    if (primeira !== 'nomes') this.renomear();
    const operacao =
      segunda === 'nomes' ? this.alteracoes.guardarNomes() : this.troca.mover('b', 1);
    this.atualizarServidor(primeira);
    vi.mocked(this.api.listarAnexosDoEdital).mockReturnValue(throwError(() => new Error('rede')));
    await this.perderResposta(primeira);
    await operacao;
    await this.operacaoAnterior;
    this.conferirRecusa(primeira);
    await this.recarregar();
    await this.repetir(segunda);
  }

  atualizarServidor(primeira: Primeira): void {
    if (primeira === 'troca') this.servidor = [b, a, c];
    if (primeira === 'nomes') this.servidor = [a, { ...b, nome: 'Digitado' }, c];
    if (primeira === 'retirada') this.servidor = [b, c];
    if (primeira === 'envio') this.servidor = [a, b, c, anexoDoServidor('d', 'D.pdf', 4)];
  }

  conferirRecusa(primeira: Primeira): void {
    const put = vi.mocked(this.api.definirAnexosDoEdital);
    expect(put).toHaveBeenCalledTimes(primeira === 'troca' || primeira === 'nomes' ? 1 : 0);
    expect(this.lista.estado()).toBe('falha');
    expect(this.alteracoes.avisoDaLista()).toContain(AVISO_LISTA_SEM_CONFERENCIA);
    this.fixture.detectChanges();
    expect((this.fixture.nativeElement as HTMLElement).textContent).toContain(
      AVISO_LISTA_SEM_CONFERENCIA,
    );
  }

  async recarregar(): Promise<void> {
    vi.mocked(this.api.listarAnexosDoEdital).mockReturnValue(
      of({ ok: true, status: 200, headers: new HttpHeaders(), data: this.servidor }),
    );
    expect(await this.lista.ler()).toBe(true);
    const ids = this.lista
      .anexos()
      .filter((item) => item.noServidor)
      .map((item) => item.documentoAPublicarId);
    expect(ids).toEqual(this.servidor.map((item) => item.documentoId));
    expect(this.lista.anexos().find((item) => item.id === 'b')?.nome).toBe('Digitado');
  }

  async repetir(segunda: Segunda): Promise<void> {
    const put = vi.mocked(this.api.definirAnexosDoEdital);
    put.mockReturnValue(
      of({ ok: true, status: 200, headers: new HttpHeaders(), data: this.servidor }),
    );
    if (segunda === 'nomes') await this.alteracoes.guardarNomes();
    else await this.troca.mover('b', 1);
    expect(put).toHaveBeenLastCalledWith('processo', { anexos: this.pedidoEsperado(segunda) });
    this.http.verify();
  }

  pedidoEsperado(segunda: Segunda) {
    const ordenados = [...this.servidor];
    if (segunda === 'troca') {
      const indice = ordenados.findIndex((item) => item.documentoId === 'b');
      [ordenados[indice], ordenados[indice + 1]] = [ordenados[indice + 1], ordenados[indice]];
    }
    return ordenados.map((item) => ({
      documentoId: item.documentoId,
      nome: segunda === 'nomes' && item.documentoId === 'b' ? 'Digitado' : item.nome,
    }));
  }
}

describe('releitura que falha antes da próxima alteração', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AnexosDoEditalComponent],
      providers: [
        LeituraDoAtoPublicado,
        { provide: BASE_DA_LEITURA, useValue: 'http://localhost:5000' },
        ProcessoSeletivoStore,
        ListaDeAnexosDoRascunho,
        AlteracoesDaListaDeAnexos,
        TrocaDeOrdemDosAnexos,
        NumeracaoDasRespostasRecusadas,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
        { provide: PermissoesService, useValue: { tem: () => true } },
        { provide: AnuncioDaConclusao, useValue: { anunciar: vi.fn() } },
      ],
    });
  });
  it.each<[Primeira, Segunda]>([
    ['troca', 'nomes'],
    ['nomes', 'troca'],
    ['retirada', 'nomes'],
    ['retirada', 'troca'],
    ['envio', 'nomes'],
    ['envio', 'troca'],
  ])('%s seguida de %s', async (primeira, segunda) => {
    const cenario = new Cenario();
    await cenario.montar();
    await cenario.executar(primeira, segunda);
  });
});
