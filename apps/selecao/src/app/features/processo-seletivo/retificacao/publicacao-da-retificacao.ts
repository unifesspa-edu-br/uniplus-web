import { Injectable, computed, inject } from '@angular/core';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import type { PedidoDeRetificacao } from '@uniplus/shared-data/selecao';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { DatasDaRetificacaoEmEdicao } from './datas-da-retificacao-em-edicao';
import { dadosDoCampo } from './campos-da-retificacao';
import type { FaltaDoCampo } from './falta-do-campo';
import { EnvioDaRetificacao } from './envio-da-retificacao.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

@Injectable()
export class PublicacaoDaRetificacao {
  readonly edicao = inject(RetificacaoEmEdicao);
  readonly ato = inject(AtoDaRetificacaoEmEdicao);
  readonly arquivos = inject(ArquivosDaRetificacao);
  readonly datas = inject(DatasDaRetificacaoEmEdicao);
  readonly envio = inject(EnvioDaRetificacao);
  readonly faltas = computed<readonly FaltaDoCampo[]>(() => [
    ...this.datas.faltas(),
    ...this.ato.faltas(),
    ...this.arquivos.faltas(),
  ]);
  readonly recusas = computed(() => {
    const estado = this.envio.estado();
    return estado.estado === 'recusado' ? recusasDoProblema(estado.problema).deCampo : [];
  });
  readonly alteracoes = this.edicao.alteracoes;
  readonly nomeDoCampo = (campo: string): string | null =>
    dadosDoCampo(campo, this.edicao.documento(), this.arquivos)?.nome ?? null;
  pedido(): PedidoDeRetificacao | null {
    const configuracao = this.edicao.documento();
    const documentoEditalId = this.arquivos.documentoEditalId();
    if (!configuracao || !documentoEditalId) return null;
    const anexos = this.arquivos.anexos();
    return {
      configuracao,
      ...this.ato.declaracao(),
      documentoEditalId,
      ...(anexos === undefined ? {} : { anexos }),
    };
  }
  limpar(preservarVersaoMudou = false): void {
    this.ato.limpar();
    this.arquivos.limpar();
    if (!preservarVersaoMudou) this.envio.reiniciar();
  }
}
