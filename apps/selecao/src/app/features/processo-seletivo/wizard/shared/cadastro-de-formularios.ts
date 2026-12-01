import { Injectable, inject } from '@angular/core';
import {
  DefinirReferenciaTemporalDadosRequest,
  FormulariosDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import type {
  FormularioLido,
  FormularioParaGravar,
} from '../passos/formulario/formulario-do-processo';
import { gravarFormulario } from './gravacao-do-formulario';
import { GravacaoDoProcesso } from './gravacao/gravacao-do-processo';
import type {
  ResultadoAplicacaoDeModelo,
  ResultadoDaGravacaoDoFormulario,
  ResultadoGravacao,
} from './gravacao/resultado-da-gravacao';

@Injectable()
export class CadastroDeFormularios {
  protected readonly gravacao = inject(GravacaoDoProcesso);
  private readonly formulariosApi = inject(FormulariosDoProcessoApi);

  /** Instante contra o qual a idade do candidato é apurada. */
  definirReferenciaTemporalDados(
    processoSeletivoId: string,
    request: DefinirReferenciaTemporalDadosRequest,
  ): Promise<ResultadoGravacao> {
    const enviar = this.formulariosApi.definirReferenciaTemporalDados.bind(
      this.formulariosApi,
      processoSeletivoId,
    );
    return this.gravacao.gravarPasso('referenciaTemporal', request, enviar, 'Formulário');
  }

  gravarFormulario(
    processoSeletivoId: string,
    codigo: string,
    servidor: FormularioLido | null,
    desejado: FormularioParaGravar & { readonly faseId: string },
  ): Promise<ResultadoDaGravacaoDoFormulario> {
    return gravarFormulario(
      { gravacao: this.gravacao, api: this.formulariosApi },
      { processoSeletivoId, codigo },
      servidor,
      desejado,
    );
  }

  gravarFormularioDoModelo(
    processoSeletivoId: string,
    codigo: string,
    servidor: FormularioLido | null,
    desejado: FormularioParaGravar & { readonly faseId: string },
  ): Promise<ResultadoDaGravacaoDoFormulario> {
    return gravarFormulario(
      { gravacao: this.gravacao, api: this.formulariosApi, aplicacaoDeModelo: true },
      { processoSeletivoId, codigo },
      servidor,
      desejado,
    );
  }

  /**
   * Remove o formulário do código, com os itens e os termos dele. A API só remove em rascunho, e
   * quem chama confere o desfecho relendo o processo.
   */
  removerFormulario(processoSeletivoId: string, codigo: string): Promise<ResultadoGravacao> {
    return this.gravacao.remover((contexto) =>
      this.formulariosApi.removerFormulario(processoSeletivoId, codigo, contexto),
    );
  }

  /**
   * O conteúdo do formulário, que já deve estar gravado, é substituído por inteiro pela cópia do
   * modelo. Devolve o relato da cópia (o que trouxe, manteve, descartou e derivou), que só o
   * servidor sabe.
   */
  async aplicarModeloDeFormulario(
    processoSeletivoId: string,
    modeloId: string,
    formularioCodigo: string,
  ): Promise<ResultadoAplicacaoDeModelo> {
    const corpo = { modeloId, formularioCodigo };
    const resultado = await this.gravacao.gravar('aplicacaoDeModelo', corpo, (contexto) =>
      this.formulariosApi.aplicarModeloDeFormulario(processoSeletivoId, corpo, contexto),
    );
    return resultado.ok ? { ok: true, relato: resultado.dados } : resultado;
  }
}
