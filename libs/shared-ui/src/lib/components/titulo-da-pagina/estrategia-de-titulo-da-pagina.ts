import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import {
  ActivatedRouteSnapshot,
  PRIMARY_OUTLET,
  RouterStateSnapshot,
  TitleStrategy,
} from '@angular/router';
import { AnunciadorAoLeitorDeTela } from '../aviso-ao-leitor-de-tela/anunciador-ao-leitor-de-tela';

@Injectable({ providedIn: 'root' })
export class EstrategiaDeTituloDaPagina extends TitleStrategy {
  private readonly titulo = inject(Title);
  private readonly anunciador = new AnunciadorAoLeitorDeTela();
  private paginaAnterior?: ActivatedRouteSnapshot[];
  readonly aviso = this.anunciador.aviso;

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const pagina = rotasAtivas(snapshot.root);
    const ultima = pagina.at(-1);
    const nome =
      ultima?.routeConfig?.title === undefined
        ? undefined
        : ultima.title?.replace(/(?: — Uni\+)+$/, '');
    this.titulo.setTitle(nome ? `${nome} — Uni+` : 'Uni+');
    if (nome && this.paginaAnterior && !mesmaPagina(this.paginaAnterior, pagina)) {
      this.anunciador.dizer(nome);
    }
    this.paginaAnterior = pagina;
  }
}

function rotasAtivas(raiz: ActivatedRouteSnapshot): ActivatedRouteSnapshot[] {
  const rotas = [raiz];
  let filha = filhaPrincipal(raiz);
  while (filha) {
    rotas.push(filha);
    filha = filhaPrincipal(filha);
  }
  return rotas;
}

function filhaPrincipal(rota: ActivatedRouteSnapshot): ActivatedRouteSnapshot | undefined {
  return rota.children.find((filha) => filha.outlet === PRIMARY_OUTLET);
}

function mesmaPagina(anterior: ActivatedRouteSnapshot[], atual: ActivatedRouteSnapshot[]): boolean {
  return (
    anterior.length === atual.length &&
    anterior.every((rota, indice) => {
      const chave: unknown = rota.routeConfig?.data?.['reuseKey'];
      const chaveAtual: unknown = atual[indice].routeConfig?.data?.['reuseKey'];
      return (
        (typeof chave === 'string' && chave === chaveAtual) ||
        (rota.routeConfig === atual[indice].routeConfig &&
          JSON.stringify(rota.params) === JSON.stringify(atual[indice].params))
      );
    })
  );
}
