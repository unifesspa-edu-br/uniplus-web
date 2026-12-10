import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import { recusasDoProblema, type ProblemDetails } from '@uniplus/shared-core/http';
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
    return estado.estado === 'recusado' || estado.estado === 'versaoMudou'
      ? recusasDoProblema(this.problemaComCampo(estado.problema)).deCampo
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
    const indice = /^ciclosNovos\[(\d+)\]$/.exec(campo);
    const estado = this.envio.estado();
    if (!indice || (estado.estado !== 'recusado' && estado.estado !== 'versaoMudou')) return null;
    const ciclo = estado.pedido.ciclosNovos?.[Number(indice[1])];
    return ciclo ? identidadeDoCiclo(ciclo) : null;
  }
  destinoDoCiclo(campo: string): string | null {
    const identidade = this.cicloDaRecusa(campo);
    const item = this.ciclos.disponiveis().find((ciclo) => identidadeDoCiclo(ciclo) === identidade);
    return item ? identificadorDoCiclo(item) : null;
  }
  private problemaComCampo(problema: ProblemDetails): ProblemDetails {
    const codigo = 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado';
    const errors = (problema.errors ?? []).map((erro) =>
      erro.code === codigo && !erro.field ? { ...erro, field: 'ciclosNovos' } : erro,
    );
    if (problema.code === codigo && !errors.some((erro) => erro.code === codigo))
      errors.push({
        field: 'ciclosNovos',
        code: codigo,
        message: problema.detail ?? problema.title,
      });
    return { ...problema, errors };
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
