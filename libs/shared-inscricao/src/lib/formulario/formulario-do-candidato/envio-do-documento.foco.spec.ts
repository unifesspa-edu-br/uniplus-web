import { describe, expect, it } from 'vitest';
import { CONFIRMADO, CenarioDoEnvio } from './envio-do-documento.testing';

describe('Foco ao retirar o documento da inscrição', () => {
  it('devolve o foco ao botão de anexar ao retirar o último arquivo', async () => {
    const cenario = new CenarioDoEnvio();
    const removerArquivo = cenario.envio.remover.getMockImplementation();
    if (!removerArquivo) throw new Error('Remoção simulada ausente.');
    let concluir = (): void => undefined;
    cenario.envio.remover.mockImplementationOnce(async (id) => {
      await new Promise<void>((resolve) => (concluir = resolve));
      return removerArquivo(id);
    });
    const tela = cenario.montar();
    document.body.append(tela);
    const seguinte = document.createElement('button');
    seguinte.textContent = 'Continuar';
    document.body.append(seguinte);
    cenario.envio.arquivos.set([{ ...CONFIRMADO, situacao: 'EM_VERIFICACAO' }]);
    await cenario.fixture.whenStable();
    cenario.fixture.detectChanges();
    const remover = tela.querySelector<HTMLButtonElement>('[data-remover]');
    if (!remover) throw new Error('Botão de remoção ausente.');
    remover.focus();
    remover.click();
    cenario.fixture.detectChanges();
    console.warn('Foco durante a retirada:', document.activeElement?.outerHTML);
    concluir();
    await cenario.fixture.whenStable();
    cenario.fixture.detectChanges();
    console.warn('Foco após retirar:', document.activeElement?.outerHTML);
    try {
      expect(document.activeElement).toBe(tela.querySelector('.uni-uploader__drop'));
    } finally {
      tela.remove();
      seguinte.remove();
    }
  });
});
