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
    const anterior = this.paginaAnterior;
    // O nome pode ter sido atualizado com um dado já carregado; mudar só a consulta ou o fragmento não o desfaz.
    if (anterior && mesmaRota(anterior, pagina)) {
      return;
    }
    this.paginaAnterior = pagina;
    const nome = nomeDaPagina(pagina.at(-1));
    this.atualizarNome(nome);
    if (nome && anterior && !mesmaPagina(anterior, pagina)) {
      this.anunciador.dizer(nome);
    }
  }

  atualizarNome(nome: string | undefined): void {
    this.titulo.setTitle(nome ? `${semSufixo(nome)} — Uni+` : 'Uni+');
  }
}

function semSufixo(nome: string): string {
  return nome.replace(/(?: — Uni\+)+$/, '');
}

function nomeDaPagina(rota: ActivatedRouteSnapshot | undefined): string | undefined {
  return rota?.routeConfig?.title === undefined || rota.title === undefined
    ? undefined
    : semSufixo(rota.title);
}

function mesmaRota(anterior: ActivatedRouteSnapshot[], atual: ActivatedRouteSnapshot[]): boolean {
  return anterior.at(-1)?.routeConfig === atual.at(-1)?.routeConfig && mesmaPagina(anterior, atual);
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
