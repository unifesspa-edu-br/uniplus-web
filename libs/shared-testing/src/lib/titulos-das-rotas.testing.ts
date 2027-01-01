import type { Route, Routes } from '@angular/router';
import { firstValueFrom, isObservable } from 'rxjs';

export async function verificarTitulosDasRotas(routes: Routes): Promise<void> {
  await verificarRotas(routes, '');
}

async function verificarRotas(rotas: Routes, caminho: string): Promise<void> {
  for (const rota of rotas) {
    const endereco = [caminho, rota.path].filter(Boolean).join('/');
    verificarPagina(rota, endereco);
    if (rota.children) await verificarRotas(rota.children, endereco);
    if (rota.loadChildren) await verificarRotas(await carregarRotas(rota.loadChildren), endereco);
  }
}

function verificarPagina(rota: Route, endereco: string): void {
  if (rota.redirectTo !== undefined || rota.children || rota.loadChildren) return;
  if ((rota.component || rota.loadComponent) && !rota.title) {
    throw new Error(`Rota sem título: /${endereco}`);
  }
}

async function carregarRotas(carregar: NonNullable<Route['loadChildren']>): Promise<Routes> {
  const resultado = carregar();
  const carregado = await (isObservable(resultado) ? firstValueFrom(resultado) : resultado);
  const rotas = 'default' in carregado ? carregado.default : carregado;
  if (!Array.isArray(rotas)) throw new Error('loadChildren precisa devolver uma lista de rotas.');
  return rotas;
}
