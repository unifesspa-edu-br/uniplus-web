import {
  ORIENTACAO_ACRESCENTAR_ATIVO,
  ORIENTACAO_TIPO_BLOQUEADO,
  ORIENTACAO_ATIVAR,
} from './regras-do-modelo-de-documento';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModeloDocumentoDetalhePage } from './modelo-documento-detalhe.page';
import {
  ARQUIVO,
  DOCX,
  MODELO_COM_ARQUIVO,
  MODELO,
  MODELO_ATIVO,
  digitar,
  enviarFormulario,
  botao,
  criarTipos,
  criarStoreFalsa,
  montar,
  prepararPagina,
  motivoDaRecusa,
  escolher,
  estabilizar,
  type Tela,
} from './modelos-documento.testing';

const store = criarStoreFalsa();
const tipos = criarTipos([]);

beforeEach(() => {
  vi.clearAllMocks();
  store.acrescentarArquivo.mockReset();
  store.modeloAberto.set(MODELO_ATIVO);
  store.acessoNegado.set(false);
  store.erro.set(null);
  store.abrir.mockResolvedValue(undefined);
  tipos.carregando.set(false);
  tipos.erro.set(false);
  tipos.carregar.mockResolvedValue(undefined);
  prepararPagina(ModeloDocumentoDetalhePage, store, tipos);
});

function escolherEEnviar(fixture: Tela<ModeloDocumentoDetalhePage>, arquivo: File): void {
  escolher(fixture, arquivo, 'Acrescentar arquivo');
  const enviar = botao(fixture, 'Enviar arquivo');
  if (!enviar.disabled) enviar.click();
}

describe('detalhe do modelo de documento', () => {
  it.each([
    [new File([], 'vazio.pdf'), motivoDaRecusa(new File([], 'vazio.pdf'))],
    [new File(['x'], 'imagem.png'), motivoDaRecusa(new File(['x'], 'imagem.png'))],
  ])('descarta escolha anterior após recusa de %s', async (recusado, mensagem) => {
    const fixture = await montar(ModeloDocumentoDetalhePage);
    escolher(fixture, new File(['x'], 'anterior.docx'), 'Acrescentar arquivo');
    expect(botao(fixture, 'Enviar arquivo').disabled).toBe(false);
    escolher(fixture, recusado, 'Acrescentar arquivo');
    expect(fixture.nativeElement.textContent).toContain(mensagem);
    expect(fixture.nativeElement.textContent).not.toContain('anterior.docx');
    expect(fixture.nativeElement.textContent).not.toContain('Enviar arquivo');
    expect(store.acrescentarArquivo).not.toHaveBeenCalled();
  });
  it('repete o envio com falha e retira a linha quando o envio é aceito para verificação', async () => {
    const fixture = await montar(ModeloDocumentoDetalhePage);
    const arquivo = new File(['x'], 'novo.docx');
    store.acrescentarArquivo
      .mockResolvedValueOnce({ ok: false, mensagem: 'Falha' })
      .mockResolvedValueOnce({ ok: true, arquivo: ARQUIVO });
    escolherEEnviar(fixture, arquivo);
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).not.toContain('Tentar novamente');
    botao(fixture, 'Enviar arquivo').click();
    await estabilizar(fixture);
    expect(store.acrescentarArquivo).toHaveBeenCalledTimes(2);
    expect(store.acrescentarArquivo).toHaveBeenLastCalledWith(
      MODELO_ATIVO.id,
      arquivo,
      expect.any(Function),
    );
    expect(fixture.nativeElement.querySelector('cfg-modelo-documento-linha-de-envio')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Arquivo enviado para verificação.');
  });

  it('remove a linha com falha e descarta o arquivo sem chamar a API', async () => {
    const fixture = await montar(ModeloDocumentoDetalhePage);
    store.acrescentarArquivo.mockResolvedValue({
      ok: false,
      mensagem: 'Falha',
    });
    escolherEEnviar(fixture, new File(['x'], 'novo.docx'));
    await estabilizar(fixture);
    botao(fixture, 'Remover').click();
    await estabilizar(fixture);
    expect(fixture.nativeElement.querySelector('cfg-modelo-documento-linha-de-envio')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('novo.docx');
    expect(store.acrescentarArquivo).toHaveBeenCalledTimes(1);
    expect(store.retirarArquivo).not.toHaveBeenCalled();
  });

  it('não oferece ações da linha durante o envio nem depois que é aceito para verificação', async () => {
    const fixture = await montar(ModeloDocumentoDetalhePage);
    let confirmar!: (valor: { ok: true; arquivo: typeof ARQUIVO }) => void;
    store.acrescentarArquivo.mockImplementation(
      () => new Promise((resolve) => (confirmar = resolve)),
    );
    escolherEEnviar(fixture, new File(['x'], 'novo.docx'));
    fixture.detectChanges();
    const linha = fixture.nativeElement.querySelector('cfg-modelo-documento-linha-de-envio');
    expect(linha).not.toBeNull();
    expect(linha.textContent).not.toContain('Remover');
    expect(linha.textContent).not.toContain('Tentar novamente');
    confirmar({ ok: true, arquivo: ARQUIVO });
    await estabilizar(fixture);
    expect(fixture.nativeElement.querySelector('cfg-modelo-documento-linha-de-envio')).toBeNull();
  });

  it('preserva campo editado e atualiza os demais após conflito e repetição', async () => {
    const fixture = await montar(ModeloDocumentoDetalhePage);
    editarNome(fixture, 'Minha edição');
    prepararConflitoDeAlteracao();
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain('O modelo foi alterado por outra pessoa.');
    expect(campo(fixture, '#nome-modelo').value).toBe('Minha edição');
    expect(campo(fixture, '#descricao-modelo').value).toBe('Descrição atualizada');
    enviarFormulario(fixture);
    await estabilizar(fixture);
    expect(store.atualizar).toHaveBeenCalledTimes(2);
  });

  it('permite escolher outro arquivo e realizar outras ações após falha no envio', async () => {
    const fixture = await montar(ModeloDocumentoDetalhePage);
    store.acrescentarArquivo.mockResolvedValue({
      ok: false,
      mensagem: 'Tente novamente.',
    });
    escolherEEnviar(fixture, new File(['x'], 'primeiro.docx'));
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain('Tente novamente.');
    expect(botao(fixture, 'Salvar alterações').disabled).toBe(false);
    escolherEEnviar(fixture, new File(['y'], 'outro.docx'));
    await estabilizar(fixture);
    expect(store.acrescentarArquivo).toHaveBeenCalledTimes(2);
    expect(store.acrescentarArquivo.mock.calls[1][1].name).toBe('outro.docx');
  });

  it('mostra o carregamento e permite repetir a leitura dos tipos', async () => {
    tipos.carregando.set(true);
    const fixture = await montar(ModeloDocumentoDetalhePage);
    expect(fixture.nativeElement.textContent).toContain('Carregando tipos de documento.');
    tipos.carregando.set(false);
    tipos.erro.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Não foi possível carregar os tipos de documento',
    );
    botao(fixture, 'Tentar novamente').click();
    expect(tipos.carregar).toHaveBeenCalledTimes(2);
  });

  it('não carrega tipos quando o acesso é negado', async () => {
    store.modeloAberto.set(null);
    store.abrir.mockImplementation(async () => {
      store.acessoNegado.set(true);
    });
    const fixture = await montar(ModeloDocumentoDetalhePage);
    expect(fixture.nativeElement.textContent).toContain('Acesso negado');
    expect(tipos.carregar).not.toHaveBeenCalled();
  });

  it('não permite ativar sem arquivo confirmado', async () => {
    store.modeloAberto.set(MODELO);
    const fixture = await montar(ModeloDocumentoDetalhePage);
    expect(botao(fixture, 'Ativar modelo').disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(ORIENTACAO_ATIVAR);
    expect(store.ativar).not.toHaveBeenCalled();
  });

  it('bloqueia o tipo no modelo ativo e explica o motivo', async () => {
    const fixture = await montar(ModeloDocumentoDetalhePage);
    const combo = fixture.nativeElement.querySelector('[role="combobox"]') as HTMLInputElement;
    expect(combo.disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(ORIENTACAO_TIPO_BLOQUEADO);
  });

  it('acrescenta outro formato no modelo ativo', async () => {
    const fixture = await montar(ModeloDocumentoDetalhePage);
    store.acrescentarArquivo.mockResolvedValue({ ok: true, arquivo: ARQUIVO });
    const arquivo = new File(['x'], 'novo.docx');
    escolherEEnviar(fixture, arquivo);
    await estabilizar(fixture);
    expect(store.acrescentarArquivo).toHaveBeenCalledWith(
      MODELO_ATIVO.id,
      arquivo,
      expect.any(Function),
    );
    expect(fixture.nativeElement.textContent).toContain(ORIENTACAO_ACRESCENTAR_ATIVO);
  });

  it('avisa qual modelo será inativado antes de ativar', async () => {
    store.modeloAberto.set(MODELO_COM_ARQUIVO);
    store.modeloQueSeraInativado.mockResolvedValue({ ...MODELO_ATIVO, nome: 'Modelo anterior' });
    const fixture = await montar(ModeloDocumentoDetalhePage);
    botao(fixture, 'Ativar modelo').click();
    await estabilizar(fixture);
    expect(fixture.nativeElement.textContent).toContain('Modelo anterior será inativado');
    expect(store.ativar).not.toHaveBeenCalled();
  });

  it('retira um formato e envia outro no mesmo modelo', async () => {
    store.modeloAberto.set({ ...MODELO_ATIVO, arquivos: [ARQUIVO, DOCX] });
    store.retirarArquivo.mockImplementation(async () => {
      store.modeloAberto.set(MODELO_ATIVO);
      return true;
    });
    store.acrescentarArquivo.mockResolvedValue({ ok: true, arquivo: DOCX });
    const fixture = await montar(ModeloDocumentoDetalhePage);
    const retirar = fixture.nativeElement.querySelector(
      '[aria-label="Retirar arquivo DOCX"]',
    ) as HTMLButtonElement;
    retirar.click();
    fixture.detectChanges();
    (
      fixture.nativeElement
        .querySelectorAll('ui-confirm-dialog')[1]
        .querySelector('[data-testid="confirm-dialog-confirm"]') as HTMLButtonElement
    ).click();
    await estabilizar(fixture);
    escolherEEnviar(fixture, new File(['x'], 'novo.docx'));
    await estabilizar(fixture);
    expect(store.retirarArquivo).toHaveBeenCalledWith(
      expect.objectContaining({ id: MODELO_ATIVO.id }),
      DOCX.id,
    );
    expect(store.acrescentarArquivo).toHaveBeenCalledWith(
      MODELO_ATIVO.id,
      expect.any(File),
      expect.any(Function),
    );
  });
});

function campo(fixture: Tela<ModeloDocumentoDetalhePage>, seletor: string): HTMLInputElement {
  return fixture.nativeElement.querySelector(seletor) as HTMLInputElement;
}

function editarNome(fixture: Tela<ModeloDocumentoDetalhePage>, valor: string): void {
  digitar(fixture, '#nome-modelo', valor);
}

function prepararConflitoDeAlteracao(): void {
  store.atualizar
    .mockImplementationOnce(async () => {
      store.modeloAberto.set({
        ...MODELO_ATIVO,
        nome: 'Nome externo',
        descricao: 'Descrição atualizada',
      });
      return false;
    })
    .mockResolvedValueOnce(true);
}
