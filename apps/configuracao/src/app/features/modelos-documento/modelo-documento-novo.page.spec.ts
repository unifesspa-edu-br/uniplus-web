import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModeloDocumentoNovoPage } from './modelo-documento-novo.page';
import {
  botao,
  digitar,
  enviarFormulario,
  criarTipos,
  criarStoreFalsa,
  montar,
  prepararPagina,
  motivoDaRecusa,
  escolher,
  type Tela,
  estabilizar,
  DADOS_MODELO,
  falhaDeRede,
  ok,
} from './modelos-documento.testing';
import type { ProgressoDoEnvio } from '@uniplus/shared-core/http';
import { AVISO_DO_ENVIO_PENDENTE } from '../../shared/escrita/envio-pendente';

const store = criarStoreFalsa();
const falhas = store.falhasDeArquivos;
const tipos = criarTipos([
  { label: 'Tipos', options: [{ value: 't1', label: 'Certidão (CERT)' }] },
]);

beforeEach(() => {
  vi.clearAllMocks();
  store.idDoModeloCriado.set(null);
  store.acessoNegado.set(false);
  falhas.set([]);
  store.autorizado.mockResolvedValue(undefined);
  tipos.carregar.mockResolvedValue(undefined);
  prepararPagina(ModeloDocumentoNovoPage, store, tipos);
});

function preencher(fixture: Tela<ModeloDocumentoNovoPage>) {
  digitar(fixture, '#nome-modelo', 'Modelo');
  const combo = fixture.nativeElement.querySelector('[role="combobox"]') as HTMLInputElement;
  expect(combo.disabled).toBe(false);
  combo.dispatchEvent(new Event('focus'));
  fixture.detectChanges();
  const opcao = fixture.nativeElement.querySelector('[role=option]') as HTMLElement;
  opcao.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  fixture.detectChanges();
}

describe('cadastro de modelo de documento', () => {
  it('trava os dados após falha incerta e navega depois do reenvio', async () => {
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    escolher(fixture, new File(['x'], 'modelo.pdf'), 'Adicionar arquivo');
    store.envioDoCadastro.abrir('novo');
    store.criar.mockImplementationOnce(async () => {
      store.envioDoCadastro.contexto(DADOS_MODELO);
      store.envioDoCadastro.concluir(falhaDeRede());
      return false;
    });
    store.criar.mockImplementationOnce(async () => {
      store.envioDoCadastro.contexto(DADOS_MODELO);
      store.envioDoCadastro.concluir(ok('m1'));
      store.idDoModeloCriado.set('m1');
      return true;
    });
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect((fixture.nativeElement.querySelector('#nome-modelo') as HTMLInputElement).disabled).toBe(
      true,
    );
    expect(
      (fixture.nativeElement.querySelector('[role="combobox"]') as HTMLInputElement).disabled,
    ).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(AVISO_DO_ENVIO_PENDENTE);
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(store.criar).toHaveBeenCalledTimes(2);
    expect(store.criar.mock.calls[1][1]).toHaveLength(1);
    expect(navegar).toHaveBeenCalled();
  });
  it.each([
    [new File(['x'], 'repetido.pdf'), 'Já foi escolhido um arquivo PDF'],
    [new File([], 'vazio.pdf'), motivoDaRecusa(new File([], 'vazio.pdf'))],
    [new File(['x'], 'imagem.png'), motivoDaRecusa(new File(['x'], 'imagem.png'))],
  ])('descarta escolha anterior após recusa de %s', async (recusado, mensagem) => {
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    escolher(fixture, new File(['x'], 'anterior.pdf'), 'Adicionar arquivo');
    escolher(fixture, recusado, 'Adicionar arquivo');
    expect(fixture.nativeElement.textContent).toContain(mensagem);
    expect(fixture.nativeElement.textContent).not.toContain('anterior.pdf');
    expect(fixture.nativeElement.textContent).not.toContain(recusado.name);
    expect(
      (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).disabled,
    ).toBe(true);
    enviarFormulario(fixture);
    expect(store.criar).not.toHaveBeenCalled();
    escolher(fixture, new File(['x'], 'aceito.docx'), 'Adicionar arquivo');
    expect(
      (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).disabled,
    ).toBe(false);
  });
  it('valida campos obrigatórios e foca o primeiro erro', async () => {
    const fixture = await montar(ModeloDocumentoNovoPage);
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Confira');
    expect(document.activeElement?.id).toBe('nome-modelo');
    expect(store.criar).not.toHaveBeenCalled();
  });

  it.each([['DOCX'], ['PDF', 'DOCX']])('cadastra arquivos %s', async (...formatos) => {
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    const arquivos = formatos
      .flat()
      .map((formato) => new File(['x'], `exemplo.${formato.toLowerCase()}`));
    arquivos.forEach((arquivo) => escolher(fixture, arquivo, 'Adicionar arquivo'));
    store.criar.mockImplementation(async () => {
      store.idDoModeloCriado.set('m1');
      return true;
    });
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    enviarFormulario(fixture);
    await fixture.whenStable();
    expect(store.criar.mock.calls[0][1]).toEqual(arquivos);
    expect(navegar).toHaveBeenCalled();
  });

  it('mostra os dados do arquivo e aguarda o cadastro para enviar', async () => {
    const fixture = await montar(ModeloDocumentoNovoPage);
    escolher(fixture, new File(['abc'], 'conferencia.pdf'), 'Adicionar arquivo');
    expect(fixture.nativeElement.textContent).toContain('conferencia.pdf — PDF — 3 B');
    expect(store.criar).not.toHaveBeenCalled();
    expect(store.acrescentarArquivo).not.toHaveBeenCalled();
  });

  it('valida o tamanho dos campos e exige arquivo', async () => {
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    digitar(fixture, '#nome-modelo', 'a'.repeat(201));
    digitar(fixture, '#descricao-modelo', 'a'.repeat(1001));
    enviarFormulario(fixture);
    expect(fixture.nativeElement.textContent).toContain('Informe no máximo 200 caracteres');
    expect(fixture.nativeElement.textContent).toContain('Informe no máximo 1000 caracteres');
    expect(fixture.nativeElement.textContent).toContain('Escolha pelo menos um arquivo');
    expect(store.criar).not.toHaveBeenCalled();
  });

  it('devolve o foco à zona de escolha ao retirar arquivo', async () => {
    const fixture = await montar(ModeloDocumentoNovoPage);
    escolher(fixture, new File(['x'], 'modelo.pdf'), 'Adicionar arquivo');
    const retirar = fixture.nativeElement.querySelector(
      '[aria-label^="Remover PDF"]',
    ) as HTMLButtonElement;
    retirar.click();
    fixture.detectChanges();
    await estabilizar(fixture);
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.uni-uploader__drop'));
  });

  it('permite trocar arquivo recusado e abrir o modelo criado', async () => {
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    escolher(fixture, new File(['x'], 'original.docx'), 'Adicionar arquivo');
    prepararRecusaDefinitiva();
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain(falhaDefinitiva.mensagem);
    expect(fixture.nativeElement.textContent).toContain('Abrir modelo criado');
    trocarArquivoRecusado(fixture);
    expect(store.acrescentarArquivo).not.toHaveBeenCalled();
    botao(fixture, 'Enviar arquivo DOCX').click();
    await fixture.whenStable();
    expect(store.acrescentarArquivo.mock.calls[0][1].name).toBe('corrigido.docx');
    expect(store.criar).toHaveBeenCalledTimes(1);
  });

  it('recusa arquivo maior que 10 MB', async () => {
    const fixture = await montar(ModeloDocumentoNovoPage);
    escolher(
      fixture,
      new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'grande.pdf'),
      'Adicionar arquivo',
    );
    expect(fixture.nativeElement.textContent).toContain('tamanho máximo');
    expect(store.criar).not.toHaveBeenCalled();
  });

  it('mostra progresso e permite repetir o arquivo que falhou sem recriar', async () => {
    const fixture = await montar(ModeloDocumentoNovoPage);
    preencher(fixture);
    const arquivo = new File(['x'], 'modelo.docx');
    escolher(fixture, arquivo, 'Adicionar arquivo');
    prepararProgressoERecusaDeRede(fixture, arquivo);
    prepararConfirmacaoDoArquivo();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain('DOCX');
    botao(fixture, 'Enviar arquivo DOCX').click();
    await fixture.whenStable();
    expect(store.acrescentarArquivo.mock.calls[0][1]).toBe(arquivo);
    expect(store.criar).toHaveBeenCalledTimes(1);
  });
});

const falhaDefinitiva = { formato: 'DOCX', mensagem: 'Recusa simulada' };

function prepararRecusaDefinitiva(): void {
  store.criar.mockImplementation(async () => {
    store.idDoModeloCriado.set('m1');
    falhas.set([falhaDefinitiva]);
    return true;
  });
  store.acrescentarArquivo.mockResolvedValue({ ok: false });
}

function trocarArquivoRecusado(fixture: Tela<ModeloDocumentoNovoPage>): void {
  const remover = fixture.nativeElement.querySelector(
    '[aria-label^="Remover DOCX"]',
  ) as HTMLButtonElement;
  remover.click();
  fixture.detectChanges();
  escolher(fixture, new File(['x'], 'corrigido.docx'), 'Adicionar arquivo');
}

function prepararProgressoERecusaDeRede(
  fixture: Tela<ModeloDocumentoNovoPage>,
  arquivo: File,
): void {
  store.criar.mockImplementation(async (_dados, _arquivos, progresso: ProgressoDoEnvio) => {
    store.idDoModeloCriado.set('m1');
    progresso('enviando', 50, arquivo);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[role="progressbar"]').getAttribute('aria-valuenow'),
    ).toBe('50');
    falhas.set([{ formato: 'DOCX', mensagem: 'Falha simulada' }]);
    return true;
  });
}

function prepararConfirmacaoDoArquivo(): void {
  store.acrescentarArquivo.mockImplementation(async () => {
    falhas.set([]);
    return { ok: true };
  });
}
