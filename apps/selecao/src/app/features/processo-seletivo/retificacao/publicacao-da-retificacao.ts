import { indiceDoCiclo, problemaComCampoDeCiclo } from './recusa-de-ciclo-novo';
import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import type { PedidoDeRetificacao } from '@uniplus/shared-data/selecao';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { dadosDoCampo } from './campos-da-retificacao';
import type { FaltaDoCampo } from './falta-do-campo';
import { EnvioDaRetificacao } from './envio-da-retificacao.service';
import {
  CiclosNovosDaRetificacao,
  identidadeDoCiclo,
  identificadorDoCiclo,
} from './ciclos-novos-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

@Injectable()
export class PublicacaoDaRetificacao {
  readonly edicao = inject(RetificacaoEmEdicao);
  readonly ato = inject(AtoDaRetificacaoEmEdicao);
  readonly arquivos = inject(ArquivosDaRetificacao);
  readonly envio = inject(EnvioDaRetificacao);
  readonly ciclos = inject(CiclosNovosDaRetificacao);
  readonly faltas = computed<readonly FaltaDoCampo[]>(() => [
    ...this.edicao.faltasDasDatas(),
    ...this.ato.faltas(),
    ...this.arquivos.faltas(),
  ]);
  readonly recusas = linkedSignal(() => {
    const estado = this.envio.estado();
    return temProblemaDaPublicacao(estado)
      ? recusasDoProblema(problemaComCampoDeCiclo(estado.problema)).deCampo
      : [];
  });
  readonly alteracoes = this.edicao.alteracoes;
  readonly nomeDoCampo = (campo: string): string | null =>
    dadosDoCampo(campo, this.edicao.documento(), this.arquivos)?.nome ?? null;
  pedido(): PedidoDeRetificacao | null {
    const configuracao = this.edicao.documento();
    const documentoEditalId = this.arquivos.documentoEditalId();
    if (!configuracao || !documentoEditalId) return null;
    const anexos = this.arquivos.anexos();
    const ciclosNovos = this.ciclos.marcados().map(({ rotulo: _rotulo, ...ciclo }) => ciclo);
    return {
      configuracao,
      ...this.ato.declaracao(),
      documentoEditalId,
      ...(anexos === undefined ? {} : { anexos }),
      ...(ciclosNovos.length ? { ciclosNovos } : {}),
    };
  }
  cicloDaRecusa(campo: string): string | null {
    const indice = indiceDoCiclo(campo);
    const estado = this.envio.estado();
    if (indice === null || !temProblemaDaPublicacao(estado)) return null;
    const ciclo = estado.pedido.ciclosNovos?.[indice];
    return ciclo ? identidadeDoCiclo(ciclo) : null;
  }
  destinoDoCiclo(campo: string): string | null {
    const identidade = this.cicloDaRecusa(campo);
    const item = this.ciclos.disponiveis().find((ciclo) => identidadeDoCiclo(ciclo) === identidade);
    return item ? identificadorDoCiclo(item) : null;
  }
  limpar(): void {
    this.recusas.set([]);
    this.ciclos.limpar();
    this.ato.limpar();
    this.arquivos.limpar();
  }
  reiniciar(): void {
    this.limpar();
    this.envio.reiniciar();
  }
}

function temProblemaDaPublicacao(
  estado: ReturnType<EnvioDaRetificacao['estado']>,
): estado is Extract<
  ReturnType<EnvioDaRetificacao['estado']>,
  { estado: 'recusado' | 'versaoMudou' }
> {
  return estado.estado === 'recusado' || estado.estado === 'versaoMudou';
}
