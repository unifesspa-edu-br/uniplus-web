import { inject, Injectable } from '@angular/core';
import { motivoDaRecusa, recusasDoProblema } from '@uniplus/shared-core/http';

import type { ValidacaoDoPasso } from '../../../processo-seletivo.models';
import { recusaDoServidor } from '../../../shared/gravacao/recusa-do-servidor';
import { NumeracaoDasRespostasRecusadas } from '../../../shared/recusas/numeracao-das-respostas-recusadas';
import { resumoDaGravacaoRecusada } from '../../../shared/recusas/texto-da-recusa-no-resumo';
import { CatalogoDeTiposDeEtapa } from '../catalogos/catalogo-de-tipos-de-etapa.service';
import { lugarDaRecusaNaEtapa } from '../lugar-da-recusa-na-etapa';
import { campoNaTelaDaEtapa } from '../campo-da-etapa';
import { etapaDoFormulario } from '../cronograma-form';
import { recusaDaEtapaDeNotaDoEnem } from '../recusas-do-servidor-da-etapa';
import type { ConteudoDaGravacao, ProblemaDaGravacao } from './conteudo-da-gravacao';
import type {
  ControleNaTelaDaEtapa,
  DistribuicaoDasRecusasDasEtapas,
} from './distribuicao-das-recusas-das-etapas';
import { ExpansaoDoCronograma } from './expansao-do-cronograma.service';
import { FormularioDoCronograma } from './formulario-do-cronograma.service';
import { RecusasDoServidorNasEtapas } from './recusas-do-servidor-nas-etapas.service';

const CAMPO_DE_RECURSO = /^recursos\./;

/**
 * O que a recusa da gravação das etapas faz na tela: guarda cada recusa na etapa e no campo a que
 * ela se refere, abre a etapa e o bloco dos recursos quando necessário e apresenta o resumo.
 */
@Injectable()
export class RecusaDaGravacaoDasEtapas {
  private readonly cronograma = inject(FormularioDoCronograma);
  private readonly recusas = inject(RecusasDoServidorNasEtapas);
  private readonly expansao = inject(ExpansaoDoCronograma);
  private readonly numeracao = inject(NumeracaoDasRespostasRecusadas);
  private readonly tiposDeEtapa = inject(CatalogoDeTiposDeEtapa);

  recusar(conteudo: ConteudoDaGravacao, problema: ProblemaDaGravacao): ValidacaoDoPasso {
    const { deCampo } = recusasDoProblema(problema);
    const { porEtapa } = this.recusas.registrar(
      this.numeracao.proxima(),
      conteudo,
      deCampo,
      this.controleNaTela(),
    );
    this.abrirAsEtapas(porEtapa);
    return recusaDoServidor(problema, this.resumo(problema, conteudo));
  }

  /** O que o resumo do passo diz: o texto do código da resposta e todas as causas. */
  private resumo(problema: ProblemaDaGravacao, conteudo: ConteudoDaGravacao): string[] {
    return resumoDaGravacaoRecusada(
      problema,
      {
        doCodigo: recusaDaEtapaDeNotaDoEnem(problema.code),
        motivo: () => motivoDaRecusa(problema),
      },
      (campo) => lugarDaRecusaNaEtapa(campo, conteudo.etapas),
    );
  }

  /** A etapa tem controle para o campo agora, com o que ela declara hoje e o catálogo de tipos. */
  private controleNaTela(): ControleNaTelaDaEtapa {
    const tipos = this.tiposDeEtapa.tipoEtapaPorId();
    return (grupo, campo) => {
      const etapa = etapaDoFormulario(grupo);
      return campoNaTelaDaEtapa(campo, etapa, tipos.get(etapa.tipoEtapaOrigemId));
    };
  }

  /** Abre as etapas que receberam recusa, e o bloco dos recursos nas que têm recusa de recurso. */
  private abrirAsEtapas(porEtapa: DistribuicaoDasRecusasDasEtapas['porEtapa']): void {
    for (const [grupo, recusas] of porEtapa) {
      const posicao = this.cronograma.etapas.controls.indexOf(grupo);
      if (posicao < 0) continue;
      this.expansao.abrirEtapas([posicao]);
      if (recusas.some((recusa) => CAMPO_DE_RECURSO.test(recusa.campo))) {
        this.expansao.abrirBloco(posicao, 'recursos');
      }
    }
  }
}
