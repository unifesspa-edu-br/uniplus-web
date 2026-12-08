import type { ActivatedRouteSnapshot, Route, RouterStateSnapshot } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { saidaDaRetificacaoGuard } from './saida-da-retificacao.guard';

describe('saída da rota de retificação', () => {
  it('não pergunta na troca de identificador da mesma rota', () => {
    const configuracao: Route = { path: ':id/retificacao' };
    const pagina = { confirmarSaida: vi.fn(() => false) };
    const rota = { routeConfig: configuracao } as ActivatedRouteSnapshot;
    const proxima = {
      root: { routeConfig: configuracao, children: [] },
    } as unknown as RouterStateSnapshot;
    expect(saidaDaRetificacaoGuard(pagina, rota, {} as RouterStateSnapshot, proxima)).toBe(true);
    expect(pagina.confirmarSaida).not.toHaveBeenCalled();
  });
  it('pergunta ao sair para outra rota', () => {
    const pagina = { confirmarSaida: vi.fn(() => false) };
    const rota = { routeConfig: { path: ':id/retificacao' } } as ActivatedRouteSnapshot;
    const proxima = {
      root: { routeConfig: { path: 'publicacoes' }, children: [] },
    } as unknown as RouterStateSnapshot;
    expect(saidaDaRetificacaoGuard(pagina, rota, {} as RouterStateSnapshot, proxima)).toBe(false);
    expect(pagina.confirmarSaida).toHaveBeenCalledTimes(1);
  });
});
