import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { recusarPorEspera } from './recusa-de-espera.testing';
import { aguardar, rascunho } from './apoio-da-tela-de-publicacao.testing';
import { ImportacaoDoDocumentoCorrigidoComponent } from './importacao-do-documento-corrigido.component';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { RascunhoAbertoService } from './rascunho-aberto.service';
const documento = { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 };
const estado = signal({ tipo: 'aberto', documento, etag: '"7"' });
const divergente = signal(false);
const atualizando = signal(false);
const operacao = signal(false);
const aguardaPublicacao = signal(false);
const envio = signal({ tipo: 'nao-enviada' });
const geracao = signal(0);
const draft = signal({
  identificacao: { uploads: [] as { fase: string }[] },
  publicacao: { anexos: [] as { fase: string; retirando?: boolean }[] },
});
const publicar = vi.fn();
const sucesso = vi.fn();
const causasDaRecusa = [
  '/unidade',
  '/nome',
  'Unidade inválida',
  'Nome inválido',
  'Você não configura processos',
];
function iniciarOutraAcao(causa: string) {
  if (causa === 'publicação') aguardaPublicacao.set(true);
  if (causa === 'exclusão') operacao.set(true);
  if (causa === 'atualização') atualizando.set(true);
  if (causa === 'anexo')
    draft.update((atual) => ({ ...atual, publicacao: { anexos: [{ fase: 'enviando' }] } }));
}
function configurar() {
  TestBed.configureTestingModule({
    providers: [
      DocumentoCorrigidoGuardado,
      provideRouter([]),
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost' },
      {
        provide: ProcessoSeletivoStore,
        useValue: {
          processoSeletivoId: signal('exemplo'),
          geracao,
          salvando: signal(false),
          operacaoEmAndamento: operacao,
          draft,
        },
      },
      {
        provide: RascunhoAbertoService,
        useValue: {
          estado,
          atualizando,
          revisaoDivergente: divergente,
          registrarRecusa: (status: number) => divergente.set(status === 412),
          atualizar: vi.fn().mockResolvedValue('atualizado'),
        },
      },
      {
        provide: OperacoesDePublicacaoDoRascunho,
        useValue: { aguardaConfirmacao: aguardaPublicacao, publicar, envio },
      },
      { provide: NotificationService, useValue: { success: sucesso } },
    ],
  });
}
function montar() {
  const fixture = TestBed.createComponent(ImportacaoDoDocumentoCorrigidoComponent);
  const elemento = fixture.nativeElement as HTMLElement;
  document.body.append(elemento);
  fixture.detectChanges();
  return { fixture, elemento, http: TestBed.inject(HttpTestingController) };
}
type Tela = ReturnType<typeof montar>;
async function escolher(tela: Tela, arquivo = new File(['{"nome":"exemplo"}'], 'documento.json')) {
  const entrada = tela.elemento.querySelector<HTMLInputElement>('input[type=file]');
  if (!entrada) throw new Error('Entrada de arquivo ausente');
  const indisponivel = !!tela.elemento.querySelector('[aria-disabled="true"]');
  Object.defineProperty(entrada, 'files', { configurable: true, value: [arquivo] });
  entrada.dispatchEvent(new Event('change'));
  if (indisponivel) return;
  await vi.waitFor(() => {
    tela.fixture.detectChanges();
    expect(tela.elemento.textContent).toMatch(/Enviando o documento corrigido|Arquivo recusado/);
  });
}
function iniciarEscolha(tela: Tela) {
  const entrada = tela.elemento.querySelector<HTMLInputElement>('input[type=file]');
  if (!entrada) throw new Error('Entrada ausente');
  Object.defineProperty(entrada, 'files', {
    configurable: true,
    value: [new File(['{}'], 'documento.json')],
  });
  entrada.dispatchEvent(new Event('change'));
}
function aceitarComDiagnostico(tela: Tela) {
  tela.http.expectOne(rascunho).flush({
    diagnosticos: [{ field: '/nome', code: 'exemplo', message: 'Pendente' }],
  });
}
function recusarUnidadeENome(tela: Tela) {
  falhar(tela, 422, 'uniplus.selecao.rascunho_de_processo_seletivo.unidade_fora_da_permissao', [
    { field: '/unidade', code: 'uniplus.exemplo', message: 'Unidade inválida' },
    { field: '/nome', code: 'uniplus.exemplo', message: 'Nome inválido' },
  ]);
}
function observarAberturaDoArquivo(tela: Tela) {
  const entrada = tela.elemento.querySelector<HTMLInputElement>('input[type=file]');
  if (!entrada) throw new Error('Entrada ausente');
  return vi.spyOn(entrada, 'click');
}
function observarCorrecao(tela: Tela) {
  const corrigido = vi.fn();
  tela.fixture.componentInstance.corrigido.subscribe(corrigido);
  return corrigido;
}
function montarComReleitura(resultado: 'falhou' | 'cancelado') {
  vi.mocked(TestBed.inject(RascunhoAbertoService).atualizar).mockResolvedValueOnce(resultado);
  return montar();
}
function botao(tela: Tela, texto: string) {
  return [...tela.elemento.querySelectorAll('button')].find((item) =>
    item.textContent?.includes(texto),
  );
}
function falhar(tela: Tela, status: number, code: string, errors: object[] = []) {
  tela.http.expectOne(rascunho).flush(
    {
      status,
      code,
      title: 'Título da API',
      detail: 'Detalhe da API',
      type: 'about:blank',
      traceId: '',
      errors,
    },
    { status, statusText: 'Recusado', headers: { 'Content-Type': 'application/problem+json' } },
  );
}
async function atualizarTela(tela: Tela) {
  await aguardar();
  tela.fixture.detectChanges();
  await aguardar();
  tela.fixture.detectChanges();
}
describe('Importação do documento corrigido', () => {
  beforeEach(() => {
    estado.set({ tipo: 'aberto', documento, etag: '"7"' });
    divergente.set(false);
    atualizando.set(false);
    operacao.set(false);
    aguardaPublicacao.set(false);
    geracao.set(0);
    publicar.mockReset();
    sucesso.mockReset();
    draft.set({ identificacao: { uploads: [] }, publicacao: { anexos: [] } });
    configurar();
  });
  it.each([
    ['conteúdo que não é JSON', new File(['texto'], 'documento.json')],
    ['conteúdo que não é UTF-8', new File([new Uint8Array([255])], 'documento.json')],
  ])('recusa %s e foca o título sem chamar a API', async (_caso, arquivo) => {
    const tela = montar();
    await escolher(tela, arquivo);
    await atualizarTela(tela);
    expect(tela.elemento.textContent).toContain('Arquivo recusado');
    expect(document.activeElement?.textContent?.trim()).toBe('Arquivo recusado');
    tela.http.expectNone(rascunho);
  });
  it('envia a revisão atual sem publicar', async () => {
    const tela = montar();
    estado.update((atual) => ({ ...atual, etag: '"8"' }));
    await escolher(tela);
    const pedido = tela.http.expectOne(rascunho);
    expect(pedido.request.headers.get('If-Match')).toBe('"8"');
    expect(pedido.request.method).toBe('PUT');
    tela.http.expectNone(`${rascunho}/publicacao`);
    expect(publicar).not.toHaveBeenCalled();
    pedido.flush({ diagnosticos: [] });
    await atualizarTela(tela);
  });
  it('mostra as causas com caminhos e orientação de unidade sem mudar o rascunho', async () => {
    const tela = montar();
    const anterior = estado();
    await escolher(tela);
    recusarUnidadeENome(tela);
    await atualizarTela(tela);
    for (const texto of causasDaRecusa) expect(tela.elemento.textContent).toContain(texto);
    expect(estado()).toBe(anterior);
    expect(document.activeElement?.textContent?.trim()).toBe(
      'Resultado da importação do documento corrigido',
    );
  });
  it.each([
    [403, 'uniplus.selecao.permissao'],
    [404, 'uniplus.selecao.inexistente'],
  ])('mostra o texto da API na recusa %s', async (status, codigo) => {
    const tela = montar();
    await escolher(tela);
    falhar(tela, status, codigo);
    await atualizarTela(tela);
    expect(tela.elemento.textContent).toContain('Título da API');
    expect(tela.elemento.textContent).toContain('Detalhe da API');
  });
  it('marca revisão divergente ao receber 412', async () => {
    const tela = montar();
    await escolher(tela);
    falhar(tela, 412, 'uniplus.selecao.precondicao_falhou');
    await atualizarTela(tela);
    expect(divergente()).toBe(true);
  });
  it('oferece recarga e emite o pedido ao receber 428', async () => {
    const tela = montar();
    const recarregar = vi.fn();
    tela.fixture.componentInstance.recarregar.subscribe(recarregar);
    await escolher(tela);
    falhar(tela, 428, 'uniplus.selecao.precondicao_requerida');
    await atualizarTela(tela);
    botao(tela, 'Recarregar')?.click();
    expect(recarregar).toHaveBeenCalledOnce();
  });
  it('mostra o link do processo já publicado', async () => {
    const tela = montar();
    await escolher(tela);
    falhar(tela, 409, 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado');
    await atualizarTela(tela);
    expect(tela.elemento.querySelector('a')?.getAttribute('href')).toContain(
      '/processo-seletivo/exemplo',
    );
  });
  it('repete o mesmo texto com a revisão atual após espera esgotada', async () => {
    const tela = montar();
    await escolher(tela);
    const primeiro = tela.http.expectOne(rascunho);
    recusarPorEspera(primeiro);
    await atualizarTela(tela);
    estado.update((atual) => ({ ...atual, etag: '"8"' }));
    botao(tela, 'Repetir o envio')?.click();
    const segundo = tela.http.expectOne(rascunho);
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('If-Match')).toBe('"8"');
    segundo.flush({ diagnosticos: [] });
    await atualizarTela(tela);
  });
  it.each(['rede', 'servidor'])(
    'guarda o arquivo e oferece conferência sem repetir após falha de %s',
    async (causa) => {
      const tela = montar();
      await escolher(tela);
      if (causa === 'rede') tela.http.expectOne(rascunho).error(new ProgressEvent('error'));
      else falhar(tela, 500, 'uniplus.selecao.erro');
      await atualizarTela(tela);
      expect(botao(tela, 'Recarregar para conferir')).toBeDefined();
      expect(botao(tela, 'Repetir')).toBeUndefined();
      expect(TestBed.inject(DocumentoCorrigidoGuardado).texto()).toBe('{"nome":"exemplo"}');
    },
  );
  it.each(['publicação', 'exclusão', 'anexo', 'atualização'])(
    'impede selecionar e enviar durante %s',
    async (causa) => {
      iniciarOutraAcao(causa);
      const tela = montar();
      const abrir = observarAberturaDoArquivo(tela);
      botao(tela, 'Importar documento corrigido')?.click();
      await escolher(tela);
      expect(abrir).not.toHaveBeenCalled();
      tela.http.expectNone(rascunho);
    },
  );
  it('anuncia o sucesso, os diagnósticos e emite corrigido', async () => {
    const tela = montar();
    const corrigido = observarCorrecao(tela);
    await escolher(tela);
    tela.http.expectOne(rascunho).flush({
      diagnosticos: [{ field: '/nome', code: 'uniplus.exemplo', message: 'Nome pendente' }],
    });
    await atualizarTela(tela);
    expect(corrigido).toHaveBeenCalledOnce();
    expect(sucesso).toHaveBeenCalledWith('Documento corrigido importado.');
    expect(tela.elemento.textContent).toContain('Nome pendente');
    expect(document.activeElement?.textContent?.trim()).toBe('Documento corrigido importado');
  });
  it('descarta a resposta ao trocar de processo', async () => {
    const tela = montar();
    const corrigido = vi.fn();
    tela.fixture.componentInstance.corrigido.subscribe(corrigido);
    await escolher(tela);
    geracao.set(1);
    tela.http.expectOne(rascunho).flush({ diagnosticos: [] });
    await atualizarTela(tela);
    expect(corrigido).not.toHaveBeenCalled();
    expect(sucesso).not.toHaveBeenCalled();
    expect(estado().etag).toBe('"7"');
  });
  it.each([
    [422, 'uniplus.selecao.recusa', false],
    [403, 'uniplus.selecao.recusa', false],
    [404, 'uniplus.selecao.recusa', false],
    [409, 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado', false],
    [412, 'uniplus.selecao.recusa', true],
    [428, 'uniplus.selecao.recusa', true],
    [500, 'uniplus.selecao.recusa', true],
    [503, 'uniplus.selecao.recusa', true],
  ])('guarda o arquivo na recusa %s só se ela permite reenviar', async (status, codigo, guarda) => {
    const tela = montar();
    await escolher(tela);
    falhar(tela, status, codigo);
    await atualizarTela(tela);
    const texto = TestBed.inject(DocumentoCorrigidoGuardado).texto();
    expect(texto).toBe(guarda ? '{"nome":"exemplo"}' : null);
  });
  it('guarda o arquivo e oferece repetir quando o pedido não foi enviado', async () => {
    const tela = montar();
    await escolher(tela);
    falhar(tela, 424, 'uniplus.client.pedido_nao_enviado');
    await atualizarTela(tela);
    expect(TestBed.inject(DocumentoCorrigidoGuardado).texto()).toBe('{"nome":"exemplo"}');
    expect(botao(tela, 'Recarregar para conferir')).toBeUndefined();
    expect(botao(tela, 'Repetir o envio')).toBeDefined();
    botao(tela, 'Repetir o envio')?.click();
    await aguardar();
    tela.fixture.detectChanges();
    tela.http.expectOne(rascunho);
  });
  it('desliga a leitura ao destruir o componente', () => {
    const tela = montar();
    const guardado = TestBed.inject(DocumentoCorrigidoGuardado);
    iniciarEscolha(tela);
    expect(guardado.lendo()).toBe(true);
    tela.fixture.destroy();
    expect(guardado.lendo()).toBe(false);
  });
  it('mostra o arquivo guardado e permite descartá-lo', () => {
    const guardado = TestBed.inject(DocumentoCorrigidoGuardado);
    guardado.guardar('{}');
    const tela = montar();
    expect(botao(tela, 'Enviar o arquivo guardado')).toBeDefined();
    botao(tela, 'Descartar o arquivo')?.click();
    expect(guardado.texto()).toBeNull();
  });
  it('mostra diagnósticos sem notificar sucesso quando a releitura falha', async () => {
    const tela = montarComReleitura('falhou');
    const corrigido = observarCorrecao(tela);
    await escolher(tela);
    aceitarComDiagnostico(tela);
    await atualizarTela(tela);
    expect(sucesso).not.toHaveBeenCalled();
    expect(corrigido).not.toHaveBeenCalled();
    expect(tela.elemento.textContent).toContain('Pendente');
    expect(tela.elemento.querySelector('[role="alert"]')?.textContent).toContain(
      'não foi possível reler',
    );
    expect(botao(tela, 'Recarregar para conferir')).toBeDefined();
  });
  it('não notifica nem altera o estado ao cancelar a releitura', async () => {
    const tela = montarComReleitura('cancelado');
    const corrigido = vi.fn();
    tela.fixture.componentInstance.corrigido.subscribe(corrigido);
    await escolher(tela);
    tela.http.expectOne(rascunho).flush({ diagnosticos: [] });
    await atualizarTela(tela);
    expect(sucesso).not.toHaveBeenCalled();
    expect(corrigido).not.toHaveBeenCalled();
    expect(tela.elemento.textContent).toContain('Atualizando o processo importado');
  });
  it('retém o arquivo quando outra ação começa durante a leitura', async () => {
    const tela = montar();
    iniciarEscolha(tela);
    operacao.set(true);
    await vi.waitFor(() => expect(TestBed.inject(DocumentoCorrigidoGuardado).texto()).toBe('{}'));
    tela.fixture.detectChanges();
    expect(tela.elemento.textContent).toContain(
      'Outra ação estava em andamento. O arquivo continua guardado; envie quando ela terminar.',
    );
    tela.http.expectNone(rascunho);
  });
  it('substitui o texto guardado ao escolher outro arquivo', async () => {
    const guardado = TestBed.inject(DocumentoCorrigidoGuardado);
    guardado.guardar('{"anterior":true}');
    const tela = montar();
    await escolher(tela);
    expect(guardado.texto()).toBe('{"nome":"exemplo"}');
    tela.http.expectOne(rascunho).flush({ diagnosticos: [] });
    await atualizarTela(tela);
  });
});
