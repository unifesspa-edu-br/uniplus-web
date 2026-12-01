import type { CenarioDoEditorDeFormulario } from './editor-de-formulario.testing';
import { conteudo, dado, item } from './editor-de-formulario.testing';
import type { DadoDoFormulario, ItemDoFormulario, RegrasDoCampo } from './modelo/tipos';

export const data = (codigo: string): DadoDoFormulario => ({
  ...dado(codigo),
  dominio: { codigo: 'DATA', rotulo: 'DATA' },
  operadoresAdmitidos: [],
});

const nascimento = (restricoes?: RegrasDoCampo['restricoes']): ItemDoFormulario =>
  item('NASCIMENTO', 1, { apresentacao: { tipoDeCampo: 'DATA' }, regras: { restricoes } });

export class CenarioDaFaixaDeDatas {
  constructor(readonly editor: CenarioDoEditorDeFormulario) {}

  faixaDe(dadoCodigo: string): HTMLElement {
    return this.editor.tela.querySelector(
      `[aria-labelledby="f-item-${dadoCodigo}-titulo"]`,
    ) as HTMLElement;
  }

  limite(dadoCodigo: string, nome: string): HTMLElement {
    return [...this.faixaDe(dadoCodigo).querySelectorAll('fieldset')].find(
      (f) => f.querySelector('legend')?.textContent?.trim() === nome,
    ) as HTMLElement;
  }

  trocar(controle: HTMLInputElement | HTMLSelectElement, valor: string): void {
    controle.value = valor;
    controle.dispatchEvent(new Event('change'));
    this.editor.detectar();
  }

  emitida(dadoCodigo: string): unknown {
    return this.editor.emitidos.at(-1)?.itens?.find((i) => i.dadoCodigo === dadoCodigo)?.regras
      .restricoes;
  }

  comData(restricoes?: RegrasDoCampo['restricoes']): void {
    this.editor.entrada('catalogo', [dado('A'), data('NASCIMENTO')]);
    this.editor.entrada('conteudo', { ...conteudo, itens: [item('A', 0), nascimento(restricoes)] });
    this.editor.detectar();
  }

  acrescentarFaixa(): void {
    const tipo = this.editor.tela.querySelector('#f-item-NASCIMENTO-restricao');
    this.trocar(tipo as HTMLSelectElement, 'FAIXA_DE_DATA');
    const botoes = [...this.faixaDe('NASCIMENTO').querySelectorAll('button')];
    const acrescentar = botoes.find((b) => b.textContent?.trim() === 'Acrescentar restrição');
    (acrescentar as HTMLButtonElement).click();
    this.editor.detectar();
  }
}
