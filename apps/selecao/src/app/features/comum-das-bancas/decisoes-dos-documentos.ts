import { computed, signal } from '@angular/core';
import { FormRecord } from '@angular/forms';
import type { ProblemValidationError } from '@uniplus/shared-core/http';
import { SentidoDoMotivoCodigo } from '@uniplus/shared-data/selecao';

import type { DocumentoADecidir, MotivoDaDecisao } from './documento-a-decidir';
import { errosDosDocumentos, type ErrosDosDocumentos } from './erros-dos-documentos';
import {
  acrescentarCampos,
  type FormularioDoDocumento,
  type ValoresDosDocumentos,
} from './formulario-do-documento';
import { itensDoPedido, type DecisaoNoPedido } from './pedido-dos-documentos';
import { recusasNosDocumentos, type RecusasNosDocumentos } from './recusas-nos-documentos';

/** As decisões que a banca está preenchendo, uma por documento. Nada disso vai ao navegador. */
export class DecisoesDosDocumentos {
  readonly campos = new FormRecord<FormularioDoDocumento>({});
  private readonly preenchido = signal<ValoresDosDocumentos>({});
  private readonly emTela = signal<readonly DocumentoADecidir[]>([]);
  private readonly motivos = signal<readonly MotivoDaDecisao[]>([]);
  readonly valores = this.preenchido.asReadonly();
  readonly documentos = this.emTela.asReadonly();
  readonly motivosDesfavoraveis = computed(() =>
    this.motivos().filter((motivo) => motivo.sentido.codigo === SentidoDoMotivoCodigo.DESFAVORAVEL),
  );

  constructor() {
    this.campos.valueChanges.subscribe(() => this.preenchido.set(this.campos.getRawValue()));
  }

  /** Os documentos e os motivos de uma leitura; o que já estava digitado continua nos campos. */
  receber(documentos: readonly DocumentoADecidir[], motivos: readonly MotivoDaDecisao[]): void {
    acrescentarCampos(
      this.campos,
      documentos.map((documento) => documento.itemId),
    );
    this.emTela.set(documentos);
    this.motivos.set(motivos);
  }

  limpar(): void {
    this.campos.reset();
    this.emTela.set([]);
    this.motivos.set([]);
  }

  erros(): ErrosDosDocumentos {
    const motivos = this.motivosDesfavoraveis().map((motivo) => motivo.motivoDeDecisaoId);
    return errosDosDocumentos(this.documentos(), this.valores(), {
      motivosDesfavoraveis: new Set(motivos),
      comItemRecusado: this.comItemRecusado(),
    });
  }

  itensDoPedido(): DecisaoNoPedido[] {
    return itensDoPedido(this.documentos(), this.valores());
  }

  recusas(
    causas: readonly ProblemValidationError[],
    enviados: readonly DecisaoNoPedido[],
  ): RecusasNosDocumentos {
    const tela = { documentos: this.documentos(), valores: this.valores() };
    return recusasNosDocumentos(causas, enviados, tela);
  }

  private comItemRecusado(): ReadonlySet<string> {
    const recusados = Object.entries(this.campos.controls).filter(([, campo]) =>
      campo.controls.itensDoEdital.hasError('itensRecusados'),
    );
    return new Set(recusados.map(([id]) => id));
  }
}
