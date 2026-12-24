import { computed, type Signal } from '@angular/core';

import type { NomesDeMunicipios } from '@uniplus/shared-ui/components';
import { resumoDoFator } from './fator-de-atenuacao';
import {
  type ErroDoServidor,
  type FormularioDoCandidato,
  type FormularioNoProcesso,
  mensagemDosErros,
  type PassoPrefixado,
  type RespostaFixa,
} from './formulario-do-candidato.model';
import type { OcorrenciaSimulada, ValorJson } from './interpretador/regras-do-formulario';
import { type AvaliacaoNaTela, secoesQueDefinemAsModalidades } from './modalidades-avaliadas';
import type { PassoDoFormulario, TermoNoPasso } from './passos-do-formulario';
import { termoSemAceite } from './pendencias-do-passo';
import type { MunicipiosGravados } from './valor-de-municipio-gravado';
import { respostaExibida } from './resposta-exibida';

/** O que a Revisão resume, lido do formulário. */
export interface FontesDaRevisao {
  readonly formulario: Signal<FormularioDoCandidato>;
  readonly noProcesso: Signal<FormularioNoProcesso | null>;
  readonly avaliacao: Signal<AvaliacaoNaTela | null>;
  readonly passos: () => readonly PassoDoFormulario[];
  readonly passosPrefixados: Signal<readonly PassoPrefixado[]>;
  readonly respostas: Signal<Readonly<Record<string, ValorJson>>>;
  readonly grupos: Signal<Readonly<Record<string, readonly OcorrenciaSimulada[]>>>;
  readonly respostasFixas: Signal<Readonly<Partial<Record<string, RespostaFixa>>>>;
  readonly municipiosGravados: Signal<MunicipiosGravados>;
  readonly municipios: NomesDeMunicipios;
  readonly erros: () => readonly ErroDoServidor[];
  readonly aceitos: () => ReadonlySet<string>;
  /** Se a seção mostra a pendência em cada campo: concluída, ou visitada pelo link da pendência. */
  readonly mostraPendencia: (passo: PassoDoFormulario) => boolean;
}

/** O que a seção de Revisão mostra do que o candidato respondeu e do que a API calculou. */
export class RevisaoDoFormulario {
  readonly edicoesDoEnem = computed(() => {
    const valor = this.fontes.respostas()['EDICOES_DO_ENEM'];
    if (!Array.isArray(valor) || valor.length === 0) return null;
    for (const passo of this.fontes.passos()) {
      const campo = passo.campos.find((item) => item.campo.dadoCodigo === 'EDICOES_DO_ENEM');
      if (campo)
        return {
          chave: passo.chave,
          rotulo: campo.campo.apresentacao.rotulo,
          valor: respostaExibida(campo.campo, valor),
        };
    }
    return null;
  });
  /** Os passos prefixados que mostram algo na Revisão. */
  readonly resumosDosPrefixados = computed(() =>
    this.fontes.passosPrefixados().filter((p) => (p.resumo?.length ?? 0) > 0),
  );
  /** A avaliação com modalidades derivadas: só ela tem resumo na Revisão. */
  readonly avaliacaoDerivada = computed(() => {
    const avaliacao = this.fontes.avaliacao();
    return avaliacao?.modalidades?.derivada ? avaliacao : null;
  });
  readonly fatorNaRevisao = computed(() =>
    resumoDoFator(this.fontes.passos(), {
      respostas: this.fontes.respostas(),
      municipios: this.fontes.municipios,
      gravados: this.fontes.municipiosGravados(),
      dependencias: this.fontes.noProcesso()?.dependenciasDoFator,
      ocorrencias: this.fontes.grupos(),
      fixas: this.fontes.respostasFixas(),
    }),
  );
  /** As seções cujas respostas definem as modalidades: onde levar o candidato que quer corrigir. */
  readonly secoesQueDefinem = computed(() =>
    secoesQueDefinemAsModalidades(
      this.fontes.passos(),
      this.fontes.noProcesso()?.dependenciasDaAvaliacao,
    ),
  );

  constructor(private readonly fontes: FontesDaRevisao) {}

  /** O que dizer ao lado do termo: a recusa do servidor ou, com a seção concluída, a falta do aceite. */
  problemaDoTermo(
    passo: PassoDoFormulario,
    termo: TermoNoPasso,
    emLeitura: boolean,
  ): string | null {
    const { erros, aceitos, mostraPendencia } = this.fontes;
    const pendente = !emLeitura && mostraPendencia(passo) && termoSemAceite(termo, aceitos());
    return (
      mensagemDosErros(erros(), termo.termo.codigoNasRegras) ??
      (pendente ? 'Aceite o termo para concluir.' : null)
    );
  }
}
