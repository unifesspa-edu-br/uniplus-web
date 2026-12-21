import { inject, Injectable } from '@angular/core';

import type { RegraDeComprovacao } from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import {
  documentosDe,
  exigenciasLocalizadas,
} from '../../../shared/exigencias/consulta-das-exigencias';
import { RecusasDasExigencias } from '../../fase/documentos/recusas-das-exigencias.service';
import type { RecusaDaExigencia } from '../../../shared/exigencias/gravacao-das-exigencias-documentais.service';
import { ExpansaoDoCronograma } from './expansao-do-cronograma.service';
import { FormularioDoCronograma } from './formulario-do-cronograma.service';

@Injectable()
export class ApresentacaoDasRecusasDasExigencias {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cronograma = inject(FormularioDoCronograma);
  private readonly expansao = inject(ExpansaoDoCronograma);
  private readonly recusas = inject(RecusasDasExigencias);

  abrirFasesRecusadas(): void {
    const recusadas = this.recusasLocalizadas();
    const indices = this.cronograma
      .linhaDoTempo()
      .filter((fase) =>
        recusadas.some(
          ({ exigencia }) => exigencia.documento.faseCodigo === fase.grupo.controls.codigo.value,
        ),
      )
      .map((fase) => fase.indice);
    this.expansao.abrirFases(indices);
  }

  private recusasLocalizadas() {
    const rascunho = this.store.draft().documentos;
    const exigencias = exigenciasLocalizadas(rascunho);
    const grupos = rascunho.regrasDeComprovacao;
    return this.recusas.todas().flatMap((recusa) => {
      const exigencia = exigencias.find(
        (item) => item.identificadorNoRascunho === recusa.identificadorDaRegra,
      );
      const documento = exigencia?.documento ?? documentoDaRecusa(recusa, grupos, exigencias);
      return documento ? [{ recusa, exigencia: { documento } }] : [];
    });
  }
}

function documentoDaRecusa(
  recusa: RecusaDaExigencia,
  grupos: readonly RegraDeComprovacao[],
  exigencias: ReturnType<typeof exigenciasLocalizadas>,
) {
  const grupo = encontrarGrupo(grupos, recusa.identificadorDaRegra);
  const documento = grupo && documentosDe([grupo])[0];
  if (documento) return documento;
  const fase = recusa.faseCodigo;
  const herdada = exigencias.find(
    (item) => item.documento.tipoDocumentoId === recusa.identificadorDaRegra,
  );
  return fase && herdada ? { ...herdada.documento, faseCodigo: fase } : null;
}

function encontrarGrupo(
  regras: readonly RegraDeComprovacao[],
  identificador: string | null,
): RegraDeComprovacao | undefined {
  for (const regra of regras) {
    if (regra.forma !== 'DOCUMENTO' && regra.identificadorNoRascunho === identificador)
      return regra;
    const encontrado = encontrarGrupo(regra.itens ?? [], identificador);
    if (encontrado) return encontrado;
  }
  return undefined;
}
