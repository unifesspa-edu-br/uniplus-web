import { describe, expect, it } from 'vitest';
import { IDS, montarPrazo } from '../configuracao-do-recurso/prazo-do-recurso.testing';
import {
  LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA,
  LEGENDA_DO_PRAZO_DE_INTERPOSICAO,
  NOME_DO_CONTROLE_DO_RECURSO,
} from './nome-do-controle-do-recurso';

describe('Nomes dos controles do recurso', () => {
  it.each(Object.entries(NOME_DO_CONTROLE_DO_RECURSO))(
    '%s tem nome não vazio e distinto',
    (_controle, nome) => {
      expect(nome.trim()).not.toBe('');
      expect(
        Object.values(NOME_DO_CONTROLE_DO_RECURSO).filter((outro) => outro === nome),
      ).toHaveLength(1);
    },
  );

  it.each([
    ['prazoValor', LEGENDA_DO_PRAZO_DE_INTERPOSICAO, 'valor'],
    ['prazoUnidade', LEGENDA_DO_PRAZO_DE_INTERPOSICAO, 'unidade'],
    ['prazoSegundaInstanciaValor', LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA, 'valor'],
    ['prazoSegundaInstanciaUnidade', LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA, 'unidade'],
  ] as const)('%s combina a legenda e o rótulo', (controle, legenda, rotulo) => {
    expect(NOME_DO_CONTROLE_DO_RECURSO[controle]).toBe(`${legenda} (${rotulo})`);
  });

  it('mostra no prazo a legenda e o rótulo usados no nome do valor', () => {
    const elemento = montarPrazo().nativeElement as HTMLElement;
    const legenda = elemento.querySelector('legend')?.textContent?.trim();
    const rotulo = elemento.querySelector(`label[for="${IDS.valor}"]`)?.textContent?.trim();
    expect(`${legenda} (${rotulo?.toLowerCase()})`).toBe(NOME_DO_CONTROLE_DO_RECURSO.prazoValor);
  });
});
