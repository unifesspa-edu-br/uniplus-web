import { describe, expect, it, vi } from 'vitest';
import {
  atualizar,
  caixaDoMotivo,
  CATALOGO_DE_TESTE,
  montarMotivos,
} from './motivos-da-fase-ou-etapa.testing';
import { FASE_DA_INSCRICAO, umMotivoNoDocumento } from './motivos.testing';

const { semEnem, cota } = CATALOGO_DE_TESTE;

describe('Caixas dos motivos com edição parada', () => {
  it('mantém as caixas na ordem de navegação por Tab', async () => {
    const fixture = await montarMotivos({ catalogo: [semEnem, cota], modo: 'bloqueado' });
    const caixas = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
        'input[type="checkbox"]',
      ),
    );
    expect(caixas).toHaveLength(2);
    expect(caixas.every((caixa) => caixa.tabIndex === 0 && !caixa.disabled)).toBe(true);
    expect(caixas.map((caixa) => caixa.id)).toEqual([
      caixaDoMotivo(fixture, 'SEM_ENEM')?.id,
      caixaDoMotivo(fixture, 'FORA_DA_COTA')?.id,
    ]);
  });

  it('restaura caixas marcadas e desmarcadas sem emitir ao clicar', async () => {
    const fixture = await montarMotivos({
      catalogo: [semEnem, cota],
      escolhidos: [umMotivoNoDocumento(FASE_DA_INSCRICAO, { codigo: 'SEM_ENEM' })],
      modo: 'bloqueado',
    });
    const escolher = vi.fn();
    const retirar = vi.fn();
    fixture.componentInstance.escolher.subscribe(escolher);
    fixture.componentInstance.retirar.subscribe(retirar);
    const marcada = caixaDoMotivo(fixture, 'SEM_ENEM') as HTMLInputElement;
    const desmarcada = caixaDoMotivo(fixture, 'FORA_DA_COTA') as HTMLInputElement;
    marcada.click();
    desmarcada.click();
    expect(marcada.checked).toBe(true);
    expect(desmarcada.checked).toBe(false);
    expect(marcada.getAttribute('aria-disabled')).toBe('true');
    expect(escolher).not.toHaveBeenCalled();
    expect(retirar).not.toHaveBeenCalled();
  });

  it('permite escolher em edição e remove o atributo de bloqueio', async () => {
    const fixture = await montarMotivos({ catalogo: [semEnem], modo: 'bloqueado' });
    const escolher = vi.fn();
    fixture.componentInstance.escolher.subscribe(escolher);
    await atualizar(fixture, { modo: 'edicao' });
    const caixa = caixaDoMotivo(fixture, 'SEM_ENEM') as HTMLInputElement;
    expect(caixa.hasAttribute('aria-disabled')).toBe(false);
    caixa.click();
    expect(escolher).toHaveBeenCalledOnce();
  });
});
