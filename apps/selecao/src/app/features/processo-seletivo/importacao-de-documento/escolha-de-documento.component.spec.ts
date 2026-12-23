import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EscolhaDeDocumentoComponent } from './escolha-de-documento.component';
import { lerDocumentoEscolhido } from './leitura-do-documento-escolhido';

vi.mock('./leitura-do-documento-escolhido', () => ({ lerDocumentoEscolhido: vi.fn() }));

describe('Escolha de documento', () => {
  beforeEach(() => vi.mocked(lerDocumentoEscolhido).mockReset());
  function montar(bloqueada = false) {
    const tela = TestBed.createComponent(EscolhaDeDocumentoComponent);
    tela.componentRef.setInput('rotulo', 'Escolher documento');
    tela.componentRef.setInput('bloqueada', bloqueada);
    tela.detectChanges();
    return tela;
  }
  function escolher(tela: ReturnType<typeof montar>) {
    const entrada = tela.nativeElement.querySelector('input') as HTMLInputElement;
    Object.defineProperty(entrada, 'files', {
      value: [new File(['{}'], 'documento.json')],
      configurable: true,
    });
    entrada.dispatchEvent(new Event('change'));
  }
  it('emite o texto lido e limpa o campo', async () => {
    vi.mocked(lerDocumentoEscolhido).mockResolvedValue({ ok: true, texto: '{}' });
    const tela = montar();
    const lido = vi.fn();
    tela.componentInstance.lido.subscribe(lido);
    escolher(tela);
    await Promise.resolve();
    expect(lido).toHaveBeenCalledWith('{}');
    expect(tela.nativeElement.querySelector('input').value).toBe('');
  });
  it('emite a recusa sem emitir texto', async () => {
    vi.mocked(lerDocumentoEscolhido).mockResolvedValue({ ok: false, mensagem: 'Arquivo recusado' });
    const tela = montar();
    const lido = vi.fn();
    const recusado = vi.fn();
    tela.componentInstance.lido.subscribe(lido);
    tela.componentInstance.arquivoRecusado.subscribe(recusado);
    escolher(tela);
    await Promise.resolve();
    expect(recusado).toHaveBeenCalledWith('Arquivo recusado');
    expect(lido).not.toHaveBeenCalled();
  });
  function adiarLeitura() {
    let concluir: (resultado: { ok: true; texto: string }) => void = () => undefined;
    vi.mocked(lerDocumentoEscolhido).mockReturnValue(
      new Promise((resolve) => {
        concluir = resolve;
      }),
    );
    return concluir;
  }
  it('não emite após a destruição durante a leitura', async () => {
    const concluir = adiarLeitura();
    const tela = montar();
    const lido = vi.fn();
    const recusado = vi.fn();
    tela.componentInstance.lido.subscribe(lido);
    tela.componentInstance.arquivoRecusado.subscribe(recusado);
    escolher(tela);
    tela.destroy();
    concluir({ ok: true, texto: '{}' });
    await Promise.resolve();
    expect(lido).not.toHaveBeenCalled();
    expect(recusado).not.toHaveBeenCalled();
  });
  it('impede a escolha quando bloqueada', () => {
    const tela = montar(true);
    expect(tela.nativeElement.querySelector('button').disabled).toBe(true);
    escolher(tela);
    expect(lerDocumentoEscolhido).not.toHaveBeenCalled();
  });
});

describe('Duas leituras de arquivo ao mesmo tempo', () => {
  type Leitura = Awaited<ReturnType<typeof lerDocumentoEscolhido>>;
  const concluir = new Map<string, (leitura: Leitura) => void>();
  const lido = vi.fn();
  const recusado = vi.fn();

  beforeEach(() => {
    concluir.clear();
    lido.mockClear();
    recusado.mockClear();
    vi.mocked(lerDocumentoEscolhido).mockImplementation(
      ({ name }) => new Promise((resolver) => concluir.set(name, resolver)),
    );
  });

  function botao() {
    const tela = TestBed.createComponent(EscolhaDeDocumentoComponent);
    tela.componentRef.setInput('rotulo', 'Escolher documento');
    tela.componentInstance.lido.subscribe(lido);
    tela.componentInstance.arquivoRecusado.subscribe(recusado);
    tela.detectChanges();
    return (nome: string) => {
      const entrada = tela.nativeElement.querySelector('input') as HTMLInputElement;
      Object.defineProperty(entrada, 'files', {
        value: [new File(['{}'], nome)],
        configurable: true,
      });
      entrada.dispatchEvent(new Event('change'));
    };
  }

  async function terminar(nome: string, leitura: Leitura = { ok: true, texto: nome }) {
    concluir.get(nome)?.(leitura);
    await Promise.resolve();
  }

  it.each([
    ['a primeira termina antes', ['primeiro', 'segundo']],
    ['a segunda termina antes', ['segundo', 'primeiro']],
  ])('no mesmo botão, vale a última escolha quando %s', async (_caso, ordem) => {
    const escolher = botao();
    escolher('primeiro');
    escolher('segundo');
    for (const nome of ordem) await terminar(nome);
    expect(lido.mock.calls).toEqual([['segundo']]);
  });

  it('ignora também a recusa da leitura anterior', async () => {
    const escolher = botao();
    escolher('primeiro');
    escolher('segundo');
    await terminar('segundo');
    await terminar('primeiro', { ok: false, mensagem: 'Arquivo recusado' });
    expect(lido.mock.calls).toEqual([['segundo']]);
    expect(recusado).not.toHaveBeenCalled();
  });

  it('não divide a leitura entre botões de telas que não a fornecem', async () => {
    botao()('primeiro');
    botao()('segundo');
    await terminar('primeiro');
    await terminar('segundo');
    expect(lido.mock.calls).toEqual([['primeiro'], ['segundo']]);
  });
});
