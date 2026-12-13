import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { faseEmConsulta } from './consulta-da-fase';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { retirarDatasDaEtapa } from './datas-da-retificacao';
import { DataDigitadaDirective } from './data-digitada.directive';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import { segmentosDoPonteiro } from '../wizard/documento/ponteiro/segmentos-do-ponteiro';
import {
  listarDatas,
  ponteiroDaParte,
  type CampoDaData,
  type DatasDaParte,
} from './datas-da-retificacao';
import { identificadorDaData, rotuloDaData, nomeDaParte } from './campos-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import type { recusasDeFormularioObrigatorio } from './recusas-de-formulario-obrigatorio';
import { faltasDoCampo, type FaltaDoCampo } from './falta-do-campo';
import { CaraterDaEtapa } from '@uniplus/shared-data/selecao';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { OrigemDaConferenciaComponent } from './origem-da-conferencia.component';
import { PreAnaliseDosFormulariosComponent } from './pre-analise-dos-formularios.component';
import { VinculoDePreAnaliseComponent } from './vinculo-de-pre-analise.component';
import {
  recusaDaEtapaDeConferencia,
  recusasDaEtapaDeConferencia,
} from './recusas-da-etapa-de-conferencia';

@Component({
  selector: 'sel-datas-da-retificacao',
  standalone: true,
  imports: [
    RecusaDoCampoComponent,
    ReactiveFormsModule,
    DataDigitadaDirective,
    OrigemDaConferenciaComponent,
    PreAnaliseDosFormulariosComponent,
    VinculoDePreAnaliseComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './datas-da-retificacao.component.html',
})
export class DatasDaRetificacaoComponent {
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  readonly documentoEnviado = input<DocumentoDaConfiguracao | null>(null);
  readonly mostrarFaltas = input(false);
  protected readonly edicao = inject(RetificacaoEmEdicao);
  readonly recusasDeFormulario = input<ReturnType<typeof recusasDeFormularioObrigatorio>>([]);
  private readonly andamento = inject(LeituraDaVersaoVigente, { optional: true });
  protected readonly partes = computed(() => {
    this.edicao.revisaoDaEdicao();
    const documento = this.edicao.documento();
    return documento === null
      ? []
      : listarDatas(documento).map((parte) => ({
          ...parte,
          grupo: this.edicao.datas.grupo(parte),
        }));
  });
  protected readonly nomeDaParte = nomeDaParte;
  protected readonly rotuloDaData = rotuloDaData;
  protected readonly campos = ['inicio', 'fim'] as const;
  protected readonly identificador = identificadorDaData;
  protected readonly ponteiro = ponteiroDaParte;

  protected conferencia(parte: DatasDaParte): boolean {
    return (
      parte.parte === 'etapa' &&
      this.edicao.documento()?.etapas?.[parte.posicao]?.carater === CaraterDaEtapa.CONFERENCIA
    );
  }

  protected consulta(parte: DatasDaParte): boolean {
    const etapa = this.edicao.documento()?.etapas?.[parte.posicao];
    return faseEmConsulta(this.andamento, etapa?.faseChave ?? '', this.edicao.base()?.documento);
  }

  protected inicioFixo(parte: DatasDaParte): boolean {
    if (parte.parte !== 'fase') return false;
    const base = this.edicao.base()?.documento;
    if (
      !base ||
      !listarDatas(base).some((item) => item.parte === parte.parte && item.chave === parte.chave)
    )
      return false;
    const chave = parte.chave;
    if (faseEmConsulta(this.andamento, chave, base)) return true;
    return this.andamento?.andamentoDasFases?.().get(chave) === 'EM_ANDAMENTO';
  }

  protected retirarDatas(parte: DatasDaParte): void {
    if (!this.consulta(parte)) this.edicao.aplicar(retirarDatasDaEtapa(parte.chave));
  }

  protected recusasEm(endereco: string, outrosCampos = false): readonly RecusaDoProblema[] {
    const alvo = segmentosDoPonteiro(endereco);
    if (!alvo.lido) return [];
    return this.recusas().filter(
      (recusa) =>
        !recusaDaEtapaDeConferencia(recusa) &&
        correspondeAoEndereco(recusa.campo, alvo.segmentos, outrosCampos),
    );
  }

  protected recusasDaConferencia(parte: DatasDaParte): readonly RecusaDoProblema[] {
    return recusasDaEtapaDeConferencia(
      this.recusas(),
      this.documentoEnviado() ?? this.edicao.documento(),
      parte.chave,
    );
  }

  protected faltasEm(parte: DatasDaParte, campo: CampoDaData): readonly FaltaDoCampo[] {
    const endereco = `${ponteiroDaParte(parte)}/${campo}`;
    const visitado = this.edicao.datas.grupo(parte).controls[campo].touched;
    return faltasDoCampo(this.edicao.faltasDasDatas(), endereco, this.mostrarFaltas() || visitado);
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
