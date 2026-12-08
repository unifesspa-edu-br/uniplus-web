import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { PrecedenciasFaseApi, TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { RascunhoImportadoPage } from './rascunho-importado.page';

const base = 'http://localhost/api/selecao/rascunhos-de-processos-seletivos/exemplo';
const lista = () => of(apiOk([], 200, new HttpHeaders()));
const aguardar = () => new Promise((resolve) => setTimeout(resolve, 0));
const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  identificacao: { nome: 'Seleção de exemplo' },
};
const estrutural = {
  processoSeletivoId: 'exemplo',
  itens: [
    {
      codigo: 'recusa:/identificacao/nome',
      dimensao: 'identificacao',
      mensagem: 'Confira o nome',
      ok: false,
    },
  ],
  avisos: [],
};
const legal = {
  processoSeletivoId: 'exemplo',
  dataReferencia: '2027-01-01',
  regras: [],
  avisos: [],
};
const recusa = {
  type: 'https://exemplo.test/falha',
  title: 'Conformidade indisponível',
  detail: 'Detalhe integral',
  code: 'falha',
  traceId: '',
  status: 503,
};
const provedores = [
  provideRouter([]),
  provideHttpClient(withInterceptors([apiResultInterceptor])),
  provideHttpClientTesting(),
  { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'exemplo' })) } },
  { provide: SELECAO_BASE_PATH, useValue: 'http://localhost' },
  { provide: TiposDeFaseApi, useValue: { listar: lista } },
  { provide: PrecedenciasFaseApi, useValue: { listar: lista } },
  { provide: TiposAtoApi, useValue: { listar: lista } },
  { provide: PermissoesService, useValue: { tem: () => false } },
];

async function preparar(conteudo: object = documento) {
  TestBed.configureTestingModule({ providers: provedores });
  const tela = TestBed.createComponent(RascunhoImportadoPage);
  const http = TestBed.inject(HttpTestingController);
  tela.detectChanges();
  http.expectOne(base).flush(conteudo, { headers: { ETag: '"1"' } });
  tela.detectChanges();
  await aguardar();
  return { tela, http };
}

function responderDiagnosticos(http: HttpTestingController): void {
  http
    .expectOne(`${base}/conformidade`)
    .flush(estrutural, { headers: { 'X-Revisao-Do-Rascunho': '2' } });
  http
    .expectOne(`${base}/conformidade-legal`)
    .flush(legal, { headers: { 'X-Revisao-Do-Rascunho': '1' } });
}

function responderFalha(http: HttpTestingController, status: number): void {
  const parte = status === 503 ? 'conformidade' : 'conformidade-legal';
  const outra = status === 503 ? 'conformidade-legal' : 'conformidade';
  http.expectOne(`${base}/${outra}`).flush(status === 503 ? legal : estrutural);
  http.expectOne(`${base}/${parte}`).flush(
    { ...recusa, status },
    {
      status,
      statusText: 'Falha',
      headers: { 'Content-Type': 'application/problem+json' },
    },
  );
}

function conferirFoco(elemento: HTMLElement): void {
  document.body.append(elemento);
  const botao = [...elemento.querySelectorAll('button')].find((item) =>
    item.textContent?.includes('Ver ponto'),
  );
  expect(botao).toBeDefined();
  botao?.click();
  expect((document.activeElement as HTMLElement).id).toContain('identificacao%2Fnome');
  expect(document.activeElement?.closest('details')?.open).toBe(true);
}

describe('conferência do rascunho', () => {
  it('impede a confirmação e permite recarregar quando a leitura vem sem ETag', async () => {
    TestBed.configureTestingModule({ providers: provedores });
    const tela = TestBed.createComponent(RascunhoImportadoPage);
    const http = TestBed.inject(HttpTestingController);
    tela.detectChanges();
    http.expectOne(base).flush(documento);
    tela.detectChanges();
    await aguardar();
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Não foi possível carregar o rascunho');
    expect(elemento.querySelector('sel-publicacao-do-rascunho')).toBeNull();
    const botao = [...elemento.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('Recarregar o rascunho'),
    );
    expect(botao).toBeDefined();
    botao?.click();
    http.expectOne(base).flush(documento, { headers: { ETag: '"1"' } });
    tela.detectChanges();
    await aguardar();
    responderDiagnosticos(http);
    await aguardar();
    tela.detectChanges();
    expect(elemento.querySelector('sel-publicacao-do-rascunho')).not.toBeNull();
    http.verify();
  });
  it('usa as rotas do rascunho e oferece o ponto informado', async () => {
    const { tela, http } = await preparar();
    responderDiagnosticos(http);
    await aguardar();
    await tela.whenStable();
    await expect
      .poll(() => {
        tela.detectChanges();
        return (tela.nativeElement as HTMLElement).querySelector('sel-visualizacao-do-documento');
      })
      .not.toBeNull();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Confira o nome');
    expect(elemento.textContent).toContain('O rascunho mudou depois que você o abriu');
    expect(elemento.textContent).toContain('Ver ponto da configuração: /identificacao/nome');
    conferirFoco(elemento);
    const cadastro = tela.debugElement.injector.get(CadastroInicial);
    const resultado = await cadastro.publicar(
      'exemplo',
      {} as Parameters<CadastroInicial['publicar']>[1],
    );
    expect(resultado.ok).toBe(false);
    expect(
      http.match((pedido) => pedido.url.includes('/processos-seletivos/exemplo')),
    ).toHaveLength(0);
    http.verify();
  });
  it.each([503, 422])('mostra a recusa de conformidade %s', async (status) => {
    const { tela, http } = await preparar();
    responderFalha(http, status);
    await aguardar();
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Detalhe integral');
    expect(elemento.textContent).toContain('falha');
    expect(elemento.querySelector('a[href="https://exemplo.test/falha"]')).not.toBeNull();
    http.verify();
  });
  it('relê o documento e os diagnósticos ao recarregar uma revisão divergente', async () => {
    const { tela, http } = await preparar();
    responderDiagnosticos(http);
    await aguardar();
    tela.detectChanges();
    const botoes = [...(tela.nativeElement as HTMLElement).querySelectorAll('button')];
    botoes.find((botao) => botao.textContent?.includes('Recarregar o rascunho'))?.click();
    http.expectOne(base).flush(documento, { headers: { ETag: '"1"' } });
    tela.detectChanges();
    await aguardar();
    responderDiagnosticos(http);
    await aguardar();
    http.verify();
  });
  it('impede recarregar enquanto a publicação não está confirmada', async () => {
    const { tela, http } = await preparar();
    responderDiagnosticos(http);
    await aguardar();
    tela.debugElement.injector.get(ProcessoSeletivoStore).publicacaoNaoConfirmada.set(true);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).not.toContain('Recarregar o rascunho');
    (tela.componentInstance as unknown as { carregar(): void }).carregar();
    http.expectNone(base);
    http.verify();
  });
  it('mostra uma vez os códigos de fase desconhecidos', async () => {
    const fase = {
      chave: 'primeira',
      tipoFaseCodigo: 'DESCONHECIDA',
      noMesmoMomentoDaAnterior: false,
    };
    const { tela, http } = await preparar({
      ...documento,
      cronograma: { fases: [fase, { ...fase, chave: 'segunda' }] },
    });
    responderDiagnosticos(http);
    await aguardar();
    tela.detectChanges();
    const avisos = [...(tela.nativeElement as HTMLElement).querySelectorAll('.alert--warning')];
    const texto =
      avisos.find((aviso) => aviso.textContent?.includes('Tipos de fase'))?.textContent ?? '';
    expect(texto).toContain('Não é possível publicar');
    expect(texto.match(/DESCONHECIDA/g)).toHaveLength(1);
    http.verify();
  });
});
