import { TestBed } from '@angular/core/testing';
import type { DadoEscolhivel } from '@uniplus/shared-inscricao/formulario';
import type { ItemDeConferencia } from './item-de-conferencia';
import { temItemComCondicao } from './item-de-conferencia';
import { ItensDeConferenciaComponent } from './itens-de-conferencia.component';

const DADO: DadoEscolhivel = {
  codigo: 'DADO_DE_TESTE',
  nome: 'Dado de teste',
  tipoDominio: 'BOOLEANO',
  operadoresAdmitidos: [{ codigo: 'IGUAL', rotulo: 'é igual a' }],
  valores: [],
  coletavel: true,
};

const SEM_CONDICAO: ItemDeConferencia = { chave: 'item_primeiro', texto: 'Primeiro ponto' };
const COM_CONDICAO: ItemDeConferencia = {
  chave: 'item_segundo',
  texto: 'Segundo ponto',
  condicoes: [[{ dado: 'DADO_DE_TESTE', operador: { codigo: 'IGUAL' }, valor: true }]],
};

async function montar(
  itens: readonly ItemDeConferencia[],
  dados: ReadonlyMap<string, DadoEscolhivel> | null,
): Promise<string> {
  const tela = TestBed.createComponent(ItensDeConferenciaComponent);
  tela.componentRef.setInput('itens', itens);
  tela.componentRef.setInput('dados', dados);
  await tela.whenStable();
  return (tela.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
}

describe('ItensDeConferenciaComponent', () => {
  it('mostra os itens na ordem, com o texto e a chave', async () => {
    const texto = await montar([SEM_CONDICAO, COM_CONDICAO], null);
    expect(texto.indexOf('Primeiro ponto')).toBeLessThan(texto.indexOf('Segundo ponto'));
    expect(texto).toContain('Chave: item_primeiro');
  });

  it('diz que o item sem condição vale para todas as pessoas', async () => {
    const texto = await montar([SEM_CONDICAO], null);
    expect(texto).toContain('Vale para todas as pessoas que a banca avalia.');
  });

  it('sem o catálogo, mostra a condição pelos códigos', async () => {
    const texto = await montar([COM_CONDICAO], null);
    expect(texto).toContain('Vale só para a pessoa cujos dados satisfazem');
    expect(texto).toContain('DADO_DE_TESTE IGUAL true');
  });

  it('com o catálogo, nomeia o dado da condição', async () => {
    const texto = await montar([COM_CONDICAO], new Map([[DADO.codigo, DADO]]));
    expect(texto).toContain('Dado de teste');
    expect(texto).not.toContain('DADO_DE_TESTE');
  });

  it('mantém os códigos quando o catálogo não tem o dado citado', async () => {
    const texto = await montar([COM_CONDICAO], new Map());
    expect(texto).toContain('DADO_DE_TESTE IGUAL true');
  });
});

describe('temItemComCondicao', () => {
  it('responde se algum item tem condição', () => {
    expect(temItemComCondicao({ itens: [SEM_CONDICAO] })).toBe(false);
    expect(temItemComCondicao({ itens: [SEM_CONDICAO, COM_CONDICAO] })).toBe(true);
  });
});
