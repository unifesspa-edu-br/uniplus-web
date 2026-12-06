import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModeloDocumentoDetalhePage } from './modelo-documento-detalhe.page';
import {
  ARQUIVO,
  MODELO,
  MODELO_COM_ARQUIVO,
  botao,
  criarTipos,
  criarStoreFalsa,
  montar,
  prepararPagina,
  escolher,
} from './modelos-documento.testing';

const store = criarStoreFalsa();

beforeEach(() => {
  vi.clearAllMocks();
  store.modeloAberto.set(MODELO_COM_ARQUIVO);
  store.abrir.mockResolvedValue(true);
  store.acrescentarArquivo.mockResolvedValue({ ok: true, arquivo: ARQUIVO });
  prepararPagina(ModeloDocumentoDetalhePage, store, criarTipos());
});

describe('conferência de arquivo no detalhe', () => {
  it('mostra nome, formato e tamanho e envia apenas após confirmação', async () => {
    const tela = await montar(ModeloDocumentoDetalhePage);
    const arquivo = new File(['conteúdo'], 'escolhido.docx');
    escolher(tela, arquivo, 'Acrescentar arquivo');
    expect(tela.nativeElement.textContent).toContain('escolhido.docx — DOCX —');
    expect(tela.nativeElement.textContent).toContain('9 B');
    expect(store.acrescentarArquivo).not.toHaveBeenCalled();
    botao(tela, 'Enviar arquivo').click();
    await tela.whenStable();
    expect(store.acrescentarArquivo).toHaveBeenCalledWith(MODELO.id, arquivo, expect.any(Function));
  });

  it('permite escolher outro ou cancelar sem enviar', async () => {
    const tela = await montar(ModeloDocumentoDetalhePage);
    escolher(tela, new File(['a'], 'primeiro.docx'), 'Acrescentar arquivo');
    escolher(tela, new File(['b'], 'outro.odt'), 'Acrescentar arquivo');
    expect(tela.nativeElement.textContent).toContain('outro.odt');
    expect(tela.nativeElement.textContent).not.toContain('primeiro.docx');
    botao(tela, 'Cancelar').click();
    tela.detectChanges();
    expect(tela.nativeElement.textContent).not.toContain('outro.odt');
    expect(store.acrescentarArquivo).not.toHaveBeenCalled();
  });

  it('não inclui o nome em alertas de validação', async () => {
    const tela = await montar(ModeloDocumentoDetalhePage);
    escolher(tela, new File(['a'], 'sigiloso.png'), 'Acrescentar arquivo');
    const alertas = [...(tela.nativeElement as HTMLElement).querySelectorAll('[role="alert"]')];
    expect(alertas.map((item) => item.textContent).join()).not.toContain('sigiloso.png');
    expect(store.acrescentarArquivo).not.toHaveBeenCalled();
  });
});
