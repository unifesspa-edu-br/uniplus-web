import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { documentoConfirmado } from '../wizard/shared/anexo-edital/anexo-edital.testing';
import { verificacaoTermina } from '../wizard/shared/verificacao.testing';

import {
  ato,
  botao,
  item,
  PaginaDePublicacoes,
  previstos,
  PROCESSO_ID,
  ROTA_ATOS,
  tick,
} from './publicacoes-do-processo.page.testing';

function escolherArquivo(seletor: string): void {
  const entrada = document.querySelector<HTMLInputElement>(seletor);
  if (!entrada) throw new Error('Campo de arquivo não encontrado');
  Object.defineProperty(entrada, 'files', {
    value: [new File([new Uint8Array(2048).fill(37)], 'arquivo.pdf')],
    configurable: true,
  });
  entrada.dispatchEvent(new Event('change'));
}

async function enviarArquivo(
  pagina: PaginaDePublicacoes,
  seletor: string,
  identificador: string,
): Promise<void> {
  escolherArquivo(seletor);
  await tick();
  await responderEnvio(pagina, identificador);
  await tick();
  pagina.fixture.detectChanges();
}

const rotaDosDocumentos = `http://localhost:5000/api/selecao/processos-seletivos/${PROCESSO_ID}/fases/f1/documentos-a-publicar`;

async function responderEnvio(pagina: PaginaDePublicacoes, identificador: string): Promise<void> {
  const endereco = `http://localhost:9000/uniplus-selecao/atos/${identificador}?X-Amz-Signature=a`;
  pagina.controller.expectOne(rotaDosDocumentos).flush({
    documentoAPublicarId: identificador,
    urlUpload: endereco,
    contentTypeExigido: 'application/pdf',
    expiraEm: new Date(Date.now() + 900000).toISOString(),
  });
  await tick();
  pagina.controller.expectOne(endereco).flush(null, { headers: { ETag: 'etag-do-arquivo' } });
  await tick();
  await confirmarEnvio(pagina, identificador);
}

async function confirmarEnvio(pagina: PaginaDePublicacoes, identificador: string): Promise<void> {
  await verificacaoTermina(
    pagina.controller,
    pagina.controller.expectOne(`${rotaDosDocumentos}/${identificador}/confirmacao`),
    documentoConfirmado(identificador, 'a'.repeat(64), '2026-08-20T12:05:00Z'),
  );
}

function idsRepetidos(raiz: Document): string[] {
  const encontrados = new Set<string>();
  const repetidos = new Set<string>();
  for (const elemento of raiz.querySelectorAll('[id]')) {
    if (encontrados.has(elemento.id)) repetidos.add(elemento.id);
    encontrados.add(elemento.id);
  }
  return [...repetidos];
}

function referenciasSemElemento(raiz: Document): string[] {
  const ausentes: string[] = [];
  for (const elemento of raiz.querySelectorAll('[aria-describedby], [aria-labelledby]')) {
    for (const atributo of ['aria-describedby', 'aria-labelledby']) {
      const valor = elemento.getAttribute(atributo);
      if (!valor) continue;
      for (const identificador of valor.trim().split(/\s+/))
        if (!raiz.getElementById(identificador)) ausentes.push(identificador);
    }
  }
  return ausentes;
}

function conferirDocumento(): void {
  expect(idsRepetidos(document)).toEqual([]);
  expect(referenciasSemElemento(document)).toEqual([]);
}

function conferirVisibilidade(descricao: HTMLElement): void {
  for (let elemento: HTMLElement | null = descricao; elemento; elemento = elemento.parentElement) {
    const estilo = getComputedStyle(elemento);
    expect(estilo.display).not.toBe('none');
    expect(estilo.visibility).not.toBe('hidden');
  }
}

function conferirBotao(pagina: PaginaDePublicacoes, identificador: string | null): void {
  const botao = pagina.botaoDe('Publicar documento');
  if (!botao) throw new Error('Botão não encontrado');
  expect(botao.getAttribute('aria-describedby')).toBe(identificador);
  expect(botao.getAttribute('aria-disabled')).toBe(identificador ? 'true' : null);
  if (identificador) {
    const descricao = document.getElementById(identificador);
    expect(descricao?.textContent?.trim()).toBeTruthy();
    expect(descricao?.closest('[hidden], [aria-hidden="true"]')).toBeNull();
    if (!descricao) throw new Error('Descrição não encontrada');
    conferirVisibilidade(descricao);
  }
  conferirDocumento();
}

async function prepararFormularioComArquivos(pagina: PaginaDePublicacoes): Promise<void> {
  const assinante = document.querySelector<HTMLInputElement>('#pub-assinante');
  if (!assinante) throw new Error('Campo de assinante não encontrado');
  assinante.value = 'Pró-reitoria de Ensino';
  assinante.dispatchEvent(new Event('input'));
  pagina.fixture.detectChanges();
  await enviarArquivo(pagina, '#pub-principal', '01960000-0000-7000-0000-0000000005d1');
  await enviarArquivo(pagina, '#pub-anexos', '01960000-0000-7000-0000-0000000005d2');
}

async function confirmarPublicacao(pagina: PaginaDePublicacoes): Promise<void> {
  document.querySelector<HTMLInputElement>('#pub-politica')?.click();
  pagina.fixture.detectChanges();
  document
    .querySelector<HTMLButtonElement>('sel-publicar-documento button[type="submit"]')
    ?.click();
  pagina.fixture.detectChanges();
  const resposta = previstos(
    item('previsto', { cabeRecurso: false, prazoPrevistoDoRecurso: null }),
  );
  pagina.controller
    .expectOne((pedido) => pedido.url.endsWith('/produtos-previstos'))
    .flush({
      ...resposta,
      fases: resposta.fases.map((fase) => ({ ...fase, inicioDaFase: null })),
    });
  await tick();
  pagina.fixture.detectChanges();
  document.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  pagina.fixture.detectChanges();
}

function conferirPoliticaEAnexo(): void {
  expect(document.querySelector('[aria-labelledby="pub-politica-titulo"]')).not.toBeNull();
  expect(document.body.textContent).toContain('Nome do anexo');
}

function conferirFormularioDurantePublicacao(pagina: PaginaDePublicacoes): void {
  expect(document.querySelector('sel-publicar-documento')).not.toBeNull();
  expect(document.querySelectorAll('input[id^="pub-anexo-nome-"]')).toHaveLength(1);
  expect(document.getElementById('pub-form-espera-da-publicacao')).not.toBeNull();
  conferirBotao(pagina, null);
}

async function prepararTresLocais(pagina: PaginaDePublicacoes): Promise<void> {
  const publicado = ato('aviso');
  const comAnexo = ato('outro', { anexos: [ato('anexo').documentoPrincipal] });
  await pagina.abrir(
    SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
    [publicado, comAnexo],
    previstos(item('previsto', { ato: publicado })),
  );
  conferirTresLocais(pagina);
}

function conferirTresLocais(pagina: PaginaDePublicacoes): void {
  for (const seletor of [
    'sel-previstos-no-edital',
    'sel-atos-do-processo',
    'sel-arquivos-do-ato',
  ]) {
    expect(pagina.host.querySelector(`${seletor} sel-botao-abrir-documento button`)).not.toBeNull();
  }
}

async function prepararFalhaDoProcesso(pagina: PaginaDePublicacoes): Promise<void> {
  pagina.iniciar();
  pagina.falharProcesso();
  pagina.controller.expectOne(ROTA_ATOS).flush([]);
  pagina.responderTipos();
  await pagina.estabilizar();
}

describe('Identificadores e descrições da página', () => {
  let pagina: PaginaDePublicacoes;
  beforeEach(() => {
    pagina = new PaginaDePublicacoes();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    pagina.controller.verify();
  });

  it('verifica carregamento e rascunho', async () => {
    pagina.iniciar();
    conferirBotao(pagina, 'pub-page-processo-lendo');
    pagina.responderProcesso(SituacaoDoProcessoSeletivoCodigo.RASCUNHO);
    pagina.controller.expectOne(ROTA_ATOS).flush([]);
    pagina.responderTipos();
    await pagina.estabilizar();
    conferirBotao(pagina, 'pub-page-rascunho');
  });

  it('verifica falha, nova tentativa e leitura', async () => {
    await prepararFalhaDoProcesso(pagina);
    conferirBotao(pagina, 'pub-page-processo-falha');
    pagina.botaoDe('Tentar novamente')?.click();
    pagina.fixture.detectChanges();
    conferirBotao(pagina, 'pub-page-processo-lendo');
    pagina.responderProcesso(SituacaoDoProcessoSeletivoCodigo.PUBLICADO);
    await tick();
    pagina.responderPrevistos(previstos());
    await pagina.estabilizar();
    conferirBotao(pagina, null);
  });

  it('verifica carregamento dos tipos', async () => {
    pagina.iniciar();
    pagina.responderProcesso(SituacaoDoProcessoSeletivoCodigo.PUBLICADO);
    pagina.controller.expectOne(ROTA_ATOS).flush([]);
    await tick();
    pagina.fixture.detectChanges();
    conferirBotao(pagina, 'pub-page-tipos-lendo');
    pagina.responderTipos();
    pagina.responderPrevistos(previstos());
    await pagina.estabilizar();
    conferirBotao(pagina, null);
  });

  it('verifica falha dos tipos', async () => {
    await pagina.abrirPublicadoComFalhaEm('tipos');
    conferirBotao(pagina, 'pub-page-tipos-falha');
  });

  it('verifica formulário com anexo e política durante publicação', async () => {
    await pagina.abrir(SituacaoDoProcessoSeletivoCodigo.PUBLICADO, [], previstos(item('previsto')));
    botao(pagina.linhasDosPrevistos()[0], 'Publicar')?.click();
    pagina.fixture.detectChanges();
    await prepararFormularioComArquivos(pagina);
    conferirPoliticaEAnexo();
    await confirmarPublicacao(pagina);
    const requisicao = pagina.controller.expectOne((pedido) =>
      pedido.url.endsWith('/produtos-previstos/previsto/publicacoes'),
    );
    conferirFormularioDurantePublicacao(pagina);
    requisicao.flush({}, { status: 422, statusText: 'Dados inválidos' });
    await tick();
  });

  it('verifica os três locais durante a abertura de documento', async () => {
    await prepararTresLocais(pagina);
    const aba = { close: vi.fn(), location: { href: '' }, opener: {} } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(aba);
    pagina.host.querySelector<HTMLButtonElement>('sel-botao-abrir-documento button')?.click();
    pagina.fixture.detectChanges();
    conferirBotao(pagina, null);
    conferirMotivoDaAbertura(pagina);
    pagina.controller
      .expectOne((requisicao) => requisicao.url.endsWith('/acesso'))
      .flush({ url: 'https://example.com/documento' });
    await tick();
  });
});

function conferirMotivoDaAbertura(pagina: PaginaDePublicacoes): void {
  const identificador = 'pub-page-espera-da-abertura';
  expect(document.querySelectorAll(`#${identificador}`)).toHaveLength(1);
  for (const seletor of [
    'sel-previstos-no-edital',
    'sel-atos-do-processo',
    'sel-arquivos-do-ato',
  ]) {
    const botao = pagina.host.querySelector(`${seletor} sel-botao-abrir-documento button`);
    expect(botao?.getAttribute('aria-describedby')).toBe(identificador);
  }
}
