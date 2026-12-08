import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import { segmentosDoPonteiro } from '../wizard/documento/ponteiro/segmentos-do-ponteiro';
import { instanteEmUtc } from '../wizard/documento/instante-em-utc';
import { campoDoInstante } from '../wizard/shared/fuso-institucional';
import {
  editarData,
  encontrarParte,
  listarDatas,
  ponteiroDaParte,
  type CampoDaData,
  type DatasDaParte,
} from './datas-da-retificacao';
import { identificadorDaData, rotuloDaData, nomeDaParte } from './campos-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { faltasDoCampo, type FaltaDoCampo } from './falta-do-campo';
import { DatasDaRetificacaoEmEdicao } from './datas-da-retificacao-em-edicao';

@Component({
  selector: 'sel-datas-da-retificacao',
  standalone: true,
  imports: [RecusaDoCampoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './datas-da-retificacao.component.html',
  styleUrl: './datas-da-retificacao.component.css',
})
export class DatasDaRetificacaoComponent {
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  readonly mostrarFaltas = input(false);
  private readonly camposVisitados = signal<{ revisao: number; campos: readonly string[] }>({
    revisao: -1,
    campos: [],
  });
  readonly estado = inject(DatasDaRetificacaoEmEdicao);
  readonly faltas = this.estado.faltas;
  protected readonly edicao = inject(RetificacaoEmEdicao);
  protected readonly partes = computed(() => {
    const documento = this.edicao.documento();
    const revisao = this.edicao.revisaoDaEdicao();
    return documento === null ? [] : listarDatas(documento).map((parte) => ({ ...parte, revisao }));
  });
  protected readonly nomeDaParte = nomeDaParte;
  protected readonly rotuloDaData = rotuloDaData;
  protected readonly campos = ['inicio', 'fim'] as const;
  protected readonly identificador = identificadorDaData;
  protected readonly ponteiro = ponteiroDaParte;
  protected readonly campoDoInstante = campoDoInstante;

  protected recusasEm(endereco: string, outrosCampos = false): readonly RecusaDoProblema[] {
    const alvo = segmentosDoPonteiro(endereco);
    if (!alvo.lido) return [];
    return this.recusas().filter((recusa) =>
      correspondeAoEndereco(recusa.campo, alvo.segmentos, outrosCampos),
    );
  }

  protected faltasEm(parte: DatasDaParte, campo: CampoDaData): readonly FaltaDoCampo[] {
    const endereco = `${ponteiroDaParte(parte)}/${campo}`;
    const chave = `${parte.parte}:${parte.chave}:${campo}`;
    const visitados = this.camposVisitados();
    const visitado =
      visitados.revisao === this.edicao.revisaoDaEdicao() && visitados.campos.includes(chave);
    return faltasDoCampo(this.faltas(), endereco, this.mostrarFaltas() || visitado);
  }

  protected visitar(parte: DatasDaParte, campo: CampoDaData): void {
    const chave = `${parte.parte}:${parte.chave}:${campo}`;
    const revisao = this.edicao.revisaoDaEdicao();
    const registro = this.camposVisitados();
    const campos = registro.revisao === revisao ? registro.campos : [];
    this.camposVisitados.set({ revisao, campos: [...campos, chave] });
  }

  protected alterar(parte: DatasDaParte, campo: CampoDaData, evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const valor = entrada.value.replace(/\.000$/, '');
    const incompleto =
      entrada.validity.badInput || (valor !== '' && instanteEmUtc(valor) === undefined);
    const data = parte[campo];
    this.estado.registrar(parte, campo, incompleto, data ? campoDoInstante(data) : '');
    if (incompleto) return;
    this.aplicar(parte, campo, valor);
  }

  private aplicar(parte: DatasDaParte, campo: CampoDaData, valor: string): void {
    const base = this.edicao.base();
    const original = base && encontrarParte(parte, listarDatas(base.documento));
    if (original) this.edicao.aplicar(editarData(parte, campo, valor, original));
  }
}

function correspondeAoEndereco(
  endereco: string,
  alvo: readonly string[],
  outrosCampos: boolean,
): boolean {
  const lido = segmentosDoPonteiro(endereco);
  if (!lido.lido || lido.segmentos.length < alvo.length) return false;
  const corresponde = alvo.every((segmento, indice) => segmento === lido.segmentos[indice]);
  const resto = lido.segmentos.slice(alvo.length);
  const data = resto.length === 1 && (resto[0] === 'inicio' || resto[0] === 'fim');
  return corresponde && (resto.length === 0 || (outrosCampos && !data));
}
