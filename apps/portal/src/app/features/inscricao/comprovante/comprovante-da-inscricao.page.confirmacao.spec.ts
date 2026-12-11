import { TestBed } from '@angular/core/testing';
import { Router, type Navigation } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';
import { AnunciadorAoLeitorDeTela } from '@uniplus/shared-ui/components';
import { RECIBO } from '../formulario/inscricao-do-candidato.page.testing';
import {
  botaoDeTentar,
  CenarioDoComprovante,
  falha,
} from './comprovante-da-inscricao.page.testing';

describe('confirmação no comprovante', () => {
  let cenario: CenarioDoComprovante;
  beforeEach(() => {
    cenario = CenarioDoComprovante.preparar();
  });
  afterEach(() => cenario.encerrar());

  it('não mostra confirmação ao abrir sem informação de envio', async () => {
    const tela = await cenario.abrir();
    expect(tela.querySelector('ui-alert[variant="success"]')).toBeNull();
  });

  it('mostra a confirmação transitória e não a repete ao trocar e voltar', async () => {
    vi.spyOn(TestBed.inject(Router), 'currentNavigation').mockReturnValue({
      extras: { info: { envioConfirmado: RECIBO } },
    } as Navigation);
    const tela = await cenario.abrir();
    const aviso = tela.querySelector('ui-alert[variant="success"]');
    expect(aviso?.textContent).toContain('Inscrição realizada com sucesso!');
    expect(aviso?.textContent).toContain(RECIBO.numeroInscricao);
    expect(aviso?.classList.contains('u-no-print')).toBe(true);
    expect(aviso?.querySelector('[role="alert"], [aria-live]')).toBeNull();
    await cenario.trocarPara('1');
    await cenario.trocarPara('2');
    expect(tela.querySelector('ui-alert[variant="success"]')).toBeNull();
  });

  it('anuncia uma vez depois do foco no título', async () => {
    vi.spyOn(TestBed.inject(Router), 'currentNavigation').mockReturnValue({
      extras: { info: { envioConfirmado: RECIBO } },
    } as Navigation);
    const focos: (Element | null)[] = [];
    const dizer = vi.spyOn(AnunciadorAoLeitorDeTela.prototype, 'dizer');
    dizer.mockImplementation(() => focos.push(document.activeElement));
    const tela = await cenario.abrir();
    expect(dizer).toHaveBeenCalledOnce();
    expect(focos).toEqual([tela.querySelector('h1')]);
    expect(dizer).toHaveBeenCalledWith(
      'Inscrição realizada com sucesso! Sua inscrição recebeu o número 2027-000001. Você pode corrigi-la até o fim do período de inscrição.',
    );
  });

  it('anuncia uma vez quando a primeira leitura falha e depois é repetida', async () => {
    vi.spyOn(TestBed.inject(Router), 'currentNavigation').mockReturnValue({
      extras: { info: { envioConfirmado: RECIBO } },
    } as Navigation);
    const obter = vi.spyOn(cenario.servico, 'comprovante');
    obter.mockReturnValueOnce(of(falha(503, 'indisponivel')));
    const dizer = vi.spyOn(AnunciadorAoLeitorDeTela.prototype, 'dizer');
    const tela = await cenario.abrir();
    expect(dizer).toHaveBeenCalledOnce();
    expect(botaoDeTentar(tela)).toBeDefined();
    botaoDeTentar(tela)?.click();
    await cenario.atualizar();
    expect(dizer).toHaveBeenCalledOnce();
  });
  it('anuncia uma vez quando a leitura falha pelo canal de erro e é repetida', async () => {
    vi.spyOn(TestBed.inject(Router), 'currentNavigation').mockReturnValue({
      extras: { info: { envioConfirmado: RECIBO } },
    } as Navigation);
    vi.spyOn(cenario.servico, 'comprovante').mockReturnValueOnce(
      throwError(() => new Error('falha')),
    );
    const dizer = vi.spyOn(AnunciadorAoLeitorDeTela.prototype, 'dizer');
    const tela = await cenario.abrir();
    expect(dizer).toHaveBeenCalledOnce();
    expect(botaoDeTentar(tela)).toBeDefined();
    botaoDeTentar(tela)?.click();
    await cenario.atualizar();
    expect(dizer).toHaveBeenCalledOnce();
  });
});
