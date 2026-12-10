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
