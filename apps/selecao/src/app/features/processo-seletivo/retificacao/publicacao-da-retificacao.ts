import { Injectable, computed, inject } from '@angular/core';
import { recusasDoProblema, type RecusaDoProblema } from '@uniplus/shared-core/http';
import type { PedidoDeRetificacao } from '@uniplus/shared-data/selecao';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { DatasDaRetificacaoEmEdicao } from './datas-da-retificacao-em-edicao';
import { datasAlteradas, listarDatas, ponteiroDaParte } from './datas-da-retificacao';
import { EnvioDaRetificacao } from './envio-da-retificacao.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

@Injectable()
export class PublicacaoDaRetificacao {
  readonly edicao = inject(RetificacaoEmEdicao);
  readonly ato = inject(AtoDaRetificacaoEmEdicao);
  readonly arquivos = inject(ArquivosDaRetificacao);
  readonly datas = inject(DatasDaRetificacaoEmEdicao);
  readonly envio = inject(EnvioDaRetificacao);
  readonly faltas = computed<readonly Pick<RecusaDoProblema, 'campo' | 'mensagem'>[]>(() => [
    ...this.datas.faltas(),
    ...this.ato.faltas(),
    ...this.arquivos.faltas(),
  ]);
  readonly recusas = computed(() => {
    const estado = this.envio.estado();
    return estado.estado === 'recusado' ? recusasDoProblema(estado.problema).deCampo : [];
  });
  readonly alteracoes = computed(() => {
    const base = this.edicao.base();
    const documento = this.edicao.documento();
    return base && documento ? datasAlteradas(base.documento, documento) : [];
  });
  readonly nomeDoCampo = (campo: string): string | null => {
    const documento = this.edicao.documento();
    const parte =
      documento &&
      listarDatas(documento).find(
        (item) =>
          campo === `${ponteiroDaParte(item)}/inicio` || campo === `${ponteiroDaParte(item)}/fim`,
      );
    return parte
      ? `${parte.parte === 'fase' ? 'Fase' : 'Etapa'} ${parte.nome}, ${campo.endsWith('/inicio') ? 'início' : 'fim'}`
      : null;
  };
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
  limpar(): void {
    this.ato.limpar();
    this.arquivos.limpar();
    this.envio.reiniciar();
  }
}
