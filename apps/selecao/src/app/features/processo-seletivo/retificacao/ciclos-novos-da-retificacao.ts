import { Injectable, computed, signal } from '@angular/core';
import type { PedidoDeRetificacao } from '@uniplus/shared-data/selecao';

type CicloNovo = NonNullable<PedidoDeRetificacao['ciclosNovos']>[number];
export type CicloNovoDisponivel = CicloNovo & { readonly rotulo: string };

export function identidadeDoCiclo(ciclo: CicloNovo): string {
  return JSON.stringify([
    ciclo.faseChave ?? null,
    ciclo.etapaChave ?? null,
    ciclo.atoCodigo,
    ciclo.papel,
  ]);
}

export function identificadorDoCiclo(ciclo: CicloNovo): string {
  return `retificacao-ciclo-${encodeURIComponent(identidadeDoCiclo(ciclo))}`;
}

@Injectable()
export class CiclosNovosDaRetificacao {
  private readonly lista = signal<readonly CicloNovoDisponivel[]>([]);
  private readonly identidades = signal<readonly string[]>([]);
  readonly disponiveis = this.lista.asReadonly();
  readonly marcados = computed(() => this.lista().filter((item) => this.estaMarcado(item)));

  receber(itens: readonly CicloNovoDisponivel[]): boolean {
    const chaves = new Set(itens.map(identidadeDoCiclo));
    const anteriores = this.identidades();
    const mantidas = anteriores.filter((identidade) => chaves.has(identidade));
    this.lista.set([...itens]);
    this.identidades.set(mantidas);
    return mantidas.length !== anteriores.length;
  }

  estaMarcado(item: CicloNovo): boolean {
    return this.identidades().includes(identidadeDoCiclo(item));
  }

  marcar(item: CicloNovo, marcado: boolean): void {
    const chave = identidadeDoCiclo(item);
    if (!this.lista().some((disponivel) => identidadeDoCiclo(disponivel) === chave)) return;
    this.identidades.update((atuais) => [
      ...atuais.filter((identidade) => identidade !== chave),
      ...(marcado ? [chave] : []),
    ]);
  }

  limpar(): void {
    this.identidades.set([]);
  }
}
