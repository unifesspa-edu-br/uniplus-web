import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fase, ID_CPF } from './fase.testing';
import { identificadorDaRegra, usarFase, type ContextoDaFase } from './fase-passo.testing';

describe('foco ao acrescentar documento', () => {
  let tela: ContextoDaFase;
  usarFase((contexto) => (tela = contexto));

  beforeEach(() => {
    document.body.appendChild(tela.nativo);
    tela.comCronograma(fase({}));
  });
  afterEach(() => tela.nativo.remove());

  it('leva o foco ao nome do documento cujos campos foram abertos', () => {
    tela.documentos().escolherDocumento(ID_CPF);
    tela.detectar();
    const botao = Array.from(tela.nativo.querySelectorAll('button')).find(
      (item) => item.textContent?.trim() === 'Acrescentar documento',
    );
    expect(botao?.disabled).toBe(false);
    botao?.focus();
    botao?.click();
    tela.detectar();

    const id = identificadorDaRegra(tela.exigencias(), ID_CPF);
    const documento = tela.nativo.querySelector(`#fase-AVALIACAO-doc-linha-${id}`);
    expect(documento?.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(documento);
  });

  it('mantém o documento aberto e focado mesmo fora do público filtrado', () => {
    tela.documentos().escolherPublico('condicao:outra-condicao');
    tela.documentos().escolherDocumento(ID_CPF);
    tela.documentos().acrescentarDocumento();
    tela.detectar();

    const id = identificadorDaRegra(tela.exigencias(), ID_CPF);
    const documento = tela.nativo.querySelector(`#fase-AVALIACAO-doc-linha-${id}`);
    expect(documento?.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(documento);
  });
});
