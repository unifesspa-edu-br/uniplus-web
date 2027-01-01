import { Location } from '@angular/common';
import { HttpHeaders } from '@angular/common/http';
import { By } from '@angular/platform-browser';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { ImportacaoDoDocumentoCorrigidoComponent } from './importacao-do-documento-corrigido.component';
import { RascunhoImportadoPage } from './rascunho-importado.page';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { expect, it, onTestFinished, vi } from 'vitest';
import {
  aguardar,
  carregarTela,
  montarTela,
  rascunho,
  prepararPublicacao,
  enviar,
  recusar,
  simularConfirmacao,
  conferirAviso,
  botao,
} from './apoio-da-tela-de-publicacao.testing';

async function abrirPaginaComDiagnostico() {
  const estadoDaNavegacao = vi.spyOn(Location.prototype, 'getState').mockReturnValue({
    importacao: {
      rascunhoId: 'exemplo',
      diagnosticos: [{ field: '/nome', code: 'uniplus.exemplo', message: 'Diagnóstico antigo' }],
    },
  });
  onTestFinished(() => estadoDaNavegacao.mockRestore());
  const tela = await montarTela();
  document.body.append(tela.elemento);
  await carregarTela(tela);
  expect(tela.elemento.textContent).toContain('Diagnóstico antigo');
  estadoDaNavegacao.mockRestore();
  return tela;
}

async function escolherArquivo(tela: Awaited<ReturnType<typeof montarTela>>) {
  const entrada = tela.elemento.querySelector<HTMLInputElement>(
    'sel-importacao-do-documento-corrigido input[type="file"]',
  );
  expect(entrada).not.toBeNull();
  Object.defineProperty(entrada, 'files', { value: [new File(['{}'], 'documento.json')] });
  entrada?.dispatchEvent(new Event('change'));
  return vi.waitFor(() => tela.http.expectOne(rascunho));
}

async function aceitarSubstituicao(tela: Awaited<ReturnType<typeof montarTela>>) {
  const pedido = await escolherArquivo(tela);
  pedido.flush({ diagnosticos: [] });
  await aguardar();
  tela.fixture.detectChanges();
  expect(tela.elemento.textContent).toContain('Diagnóstico antigo');
  expect(tela.elemento.textContent).not.toContain('Carregando processo importado');
  tela.http.expectNone(`${rascunho}/publicacao`);
  tela.http
    .expectOne(rascunho)
    .flush(
      { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 },
      { headers: new HttpHeaders({ ETag: '"8"' }) },
    );
  await aguardar();
  tela.fixture.detectChanges();
  expect(tela.elemento.textContent).not.toContain('Diagnóstico antigo');
}

function conferirReleituras(tela: Awaited<ReturnType<typeof montarTela>>) {
  expect(tela.http.match((pedido) => pedido.url.endsWith('/conformidade')).length).toBeGreaterThan(
    0,
  );
  expect(
    tela.http.match((pedido) => pedido.url.endsWith('/conformidade-legal')).length,
  ).toBeGreaterThan(0);
}

it('mantém o foco no resultado depois da releitura do documento corrigido', async () => {
  const tela = await abrirPaginaComDiagnostico();
  await aceitarSubstituicao(tela);
  conferirReleituras(tela);
  await aguardar();
  tela.fixture.detectChanges();
  expect(document.activeElement?.textContent?.trim()).toBe('Documento corrigido importado');
});

it('avisa sobre gravação em andamento ao sair durante o envio', async () => {
  const tela = await montarTela();
  await carregarTela(tela);
  const pergunta = simularConfirmacao(false);
  const pedido = await escolherArquivo(tela);
  await tela.router.navigateByUrl('/saida');
  expect(pergunta).toHaveBeenCalledWith(expect.stringContaining('Há uma gravação em andamento'));
  pedido.flush({ diagnosticos: [] });
  await aguardar();
});

it('mantém o aviso de publicação não confirmada ao sair', async () => {
  const tela = await prepararPublicacao();
  const pedido = await enviar(tela);
  await recusar(tela, pedido);
  const pergunta = simularConfirmacao(false);
  await tela.router.navigateByUrl('/saida');
  conferirAviso(pergunta);
});

async function recusarERecarregar(tela: Awaited<ReturnType<typeof montarTela>>, status: number) {
  const pedido = await escolherArquivo(tela);
  const code =
    status === 428 ? 'uniplus.selecao.precondicao_requerida' : 'uniplus.selecao.precondicao_falhou';
  pedido.flush(
    { status, title: 'Recusa', code, type: 'about:blank', traceId: '' },
    { status, statusText: 'Recusado', headers: { 'Content-Type': 'application/problem+json' } },
  );
  await aguardar();
  tela.fixture.detectChanges();
  botao(tela, 'Recarregar o processo importado').click();
  tela.fixture.detectChanges();
  tela.http
    .expectOne(rascunho)
    .flush(
      { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 },
      { headers: new HttpHeaders({ ETag: '"8"' }) },
    );
  await aguardar();
  tela.fixture.detectChanges();
  return pedido;
}

it.each([412, 428])(
  'recarregar após recusa %s preserva o arquivo e usa a nova revisão',
  async (status) => {
    const tela = await montarTela();
    await carregarTela(tela);
    const pedido = await recusarERecarregar(tela, status);
    botao(tela, 'Enviar o arquivo guardado').click();
    const reenvio = tela.http.expectOne(rascunho);
    expect(reenvio.request.body).toEqual(pedido.request.body);
    expect(reenvio.request.headers.get('If-Match')).toBe('"8"');
  },
);

it('prioriza o aviso de publicação não confirmada durante o envio', async () => {
  const tela = await prepararPublicacao();
  const pedido = await enviar(tela);
  const pergunta = simularConfirmacao(false);
  await tela.router.navigateByUrl('/saida');
  conferirAviso(pergunta);
  pedido.flush({}, { status: 503, statusText: 'Falha' });
});

async function abrirOutroProcesso(tela: Awaited<ReturnType<typeof montarTela>>) {
  await tela.router.navigate(['/processo-seletivo/rascunhos/outro'], {
    state: {
      importacao: {
        rascunhoId: 'outro',
        diagnosticos: [{ field: '/nome', code: 'exemplo', message: 'Novo diagnóstico' }],
      },
    },
  });
  tela.http
    .expectOne(rascunho.replace('/exemplo', '/outro'))
    .flush(
      { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 },
      { headers: new HttpHeaders({ ETag: '"1"' }) },
    );
  await aguardar();
  tela.fixture.detectChanges();
}

it('ao trocar de processo descarta o arquivo e volta a mostrar o diagnóstico', async () => {
  const tela = await montarTela();
  await carregarTela(tela);
  const pagina = tela.fixture.debugElement.query(By.directive(RascunhoImportadoPage));
  const guardado = pagina.injector.get(DocumentoCorrigidoGuardado);
  guardado.guardar('{}');
  pagina
    .query(By.directive(ImportacaoDoDocumentoCorrigidoComponent))
    .componentInstance.corrigido.emit();
  tela.fixture.detectChanges();
  await abrirOutroProcesso(tela);
  expect(guardado.texto()).toBeNull();
  expect(tela.elemento.textContent).toContain('Novo diagnóstico');
});

function iniciarEscolhaDuranteLeitura(tela: Awaited<ReturnType<typeof montarTela>>) {
  const entrada = tela.elemento.querySelector<HTMLInputElement>(
    'sel-importacao-do-documento-corrigido input',
  );
  if (!entrada) throw new Error('Entrada ausente');
  const abrir = vi.spyOn(entrada, 'click');
  Object.defineProperty(entrada, 'files', { value: [new File(['{}'], 'documento.json')] });
  entrada.dispatchEvent(new Event('change'));
  tela.fixture.detectChanges();
  return abrir;
}

it('impede outra escolha enquanto o arquivo está sendo lido', async () => {
  const tela = await montarTela();
  await carregarTela(tela);
  const abrir = iniciarEscolhaDuranteLeitura(tela);
  botao(tela, 'Importar documento corrigido').click();
  expect(abrir).not.toHaveBeenCalled();
  const pedido = await vi.waitFor(() => tela.http.expectOne(rascunho));
  pedido.flush({ diagnosticos: [] });
});

function iniciarConferenciaAtrasada(tela: Awaited<ReturnType<typeof montarTela>>) {
  const pagina = tela.fixture.debugElement.query(By.directive(RascunhoImportadoPage));
  const operacoes = pagina.injector.get(OperacoesDePublicacaoDoRascunho);
  operacoes.obterConformidade('exemplo').subscribe();
  return {
    leitura: pagina.injector.get(RascunhoAbertoService),
    pedido: tela.http.expectOne(`${rascunho}/conformidade`),
  };
}

function responderConferenciaAtrasada(
  pedido: ReturnType<typeof iniciarConferenciaAtrasada>['pedido'],
) {
  pedido.flush(
    { processoSeletivoId: 'exemplo', itens: [], avisos: [] },
    { headers: { 'X-Revisao-Do-Rascunho': '8' } },
  );
}
function responderReleitura(tela: Awaited<ReturnType<typeof montarTela>>) {
  tela.http
    .expectOne(rascunho)
    .flush(
      { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 },
      { headers: new HttpHeaders({ ETag: '"8"' }) },
    );
}

it('limpa a divergência causada pela conferência atrasada após a releitura', async () => {
  const tela = await montarTela();
  await carregarTela(tela);
  const conferencia = iniciarConferenciaAtrasada(tela);
  const substituicao = await escolherArquivo(tela);
  substituicao.flush({ diagnosticos: [] });
  await aguardar();
  responderConferenciaAtrasada(conferencia.pedido);
  expect(conferencia.leitura.revisaoDivergente()).toBe(true);
  responderReleitura(tela);
  await aguardar();
  expect(conferencia.leitura.revisaoDivergente()).toBe(false);
});
