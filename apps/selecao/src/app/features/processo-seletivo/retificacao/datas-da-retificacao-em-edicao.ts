import { Injectable, computed, inject, signal } from '@angular/core';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { FaltaDoCampo } from './falta-do-campo';
import {
  encontrarParte,
  listarDatas,
  mesmaData,
  ponteiroDaParte,
  type CampoDaData,
  type DatasDaParte,
  type IdentificacaoDaData,
} from './datas-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

interface DataIncompleta extends IdentificacaoDaData {
  valorAnterior: string;
}

@Injectable()
export class DatasDaRetificacaoEmEdicao {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly registro = signal<{ revisao: number; campos: readonly DataIncompleta[] }>({
    revisao: -1,
    campos: [],
  });
  private readonly atuais = computed(() =>
    this.registro().revisao === this.edicao.revisaoDaEdicao() ? this.registro().campos : [],
  );
  readonly faltas = computed<readonly FaltaDoCampo[]>(() => {
    const documento = this.edicao.documento();
    if (!documento) return [];
    return listarDatas(documento).flatMap((parte) =>
      this.atuais()
        .filter((item) => encontrarParte(item.parte, [parte]))
        .map((item) => ({
          campo: `${ponteiroDaParte(parte)}/${item.campo}`,
          mensagem: 'Complete a data e a hora.',
          mostraAntesDoEnvio: false,
        })),
    );
  });
  valor(parte: DatasDaParte, campo: CampoDaData, valor: string): string {
    return this.atuais().find((item) => mesmaData(item, { parte, campo }))?.valorAnterior ?? valor;
  }
  registrar(
    parte: DatasDaParte,
    campo: CampoDaData,
    incompleto: boolean,
    valorAnterior: string,
  ): void {
    const anterior = this.valor(parte, campo, valorAnterior);
    const campos = this.atuais().filter((item) => !mesmaData(item, { parte, campo }));
    this.registro.set({
      revisao: this.edicao.revisaoDaEdicao(),
      campos: incompleto ? [...campos, { parte, campo, valorAnterior: anterior }] : campos,
    });
  }

  incompletasEExcluirDasPartesRetiradas(
    documento: DocumentoDaConfiguracao,
  ): readonly DataIncompleta[] {
    const campos = this.atuais();
    const partes = listarDatas(documento);
    this.registro.set({
      revisao: this.edicao.revisaoDaEdicao(),
      campos: campos.filter((item) => encontrarParte(item.parte, partes)),
    });
    return campos;
  }
}
