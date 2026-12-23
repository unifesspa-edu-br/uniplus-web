import { Injectable, InjectionToken, computed, inject } from '@angular/core';
import {
  type ProblemDetails,
  ProblemI18nService,
  SignedUploadClient,
  textoDaRecusaOuTitulo,
} from '@uniplus/shared-core/http';
import {
  ConvocacoesApi,
  type IdentificacaoDoFormularioDaConvocacao,
  InscricoesApi,
} from '@uniplus/shared-data/selecao';

import { EnvioComDescarte } from '../formulario/envio-com-descarte';
import type { MeiosDoEnvio } from '../formulario/envio-de-arquivos';
import type { RotasDoEnvio } from '../formulario/rotas-do-envio';
import { LeituraDaConvocacao } from './leitura-da-convocacao';

const ARQUIVO_DE_TODAS_AS_CONVOCACOES =
  'Este arquivo vale para todas as suas convocações. Se você o remover aqui, ele também deixa de aparecer nas outras.';

/** O que a pessoa manda de novo para a mudança num arquivo valer, com o artigo; a tela completa a frase. */
export const O_QUE_SE_ENVIA = new InjectionToken<string>('o que se envia', {
  factory: () => 'o formulário',
});

/** O envio dos documentos do formulário aberto, um por convocação. Provido pela página. */
@Injectable()
export class EnvioDaConvocacao {
  private readonly api = inject(ConvocacoesApi);
  private readonly inscricoes = inject(InscricoesApi);
  private readonly upload = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly oQueSeEnvia = inject(O_QUE_SE_ENVIA);

  private readonly formulario = computed(() => this.leitura.carregada()?.identificacao ?? null);
  private readonly temOutraConvocacao = computed(
    () => this.leitura.carregada()?.temOutraConvocacao ?? false,
  );

  readonly envio = computed(() => {
    const formulario = this.formulario();
    return formulario ? this.envioDo(formulario, this.temOutraConvocacao()) : null;
  });

  private envioDo(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    temOutraConvocacao: boolean,
  ): EnvioComDescarte {
    const meios = this.meiosDo(formulario, temOutraConvocacao);
    return new EnvioComDescarte(meios, () => this.api.descartarAlteracoesDeArquivos(formulario));
  }

  /** Com o que o envio desta convocação fala com a API, com o armazenamento e com a pessoa. */
  private meiosDo(
    formulario: IdentificacaoDoFormularioDaConvocacao,
    temOutraConvocacao: boolean,
  ): MeiosDoEnvio {
    return {
      rotas: rotasDaConvocacao(this.api, formulario),
      upload: this.upload,
      // Baixar é a única rota comum: o acesso ao arquivo é o mesmo em toda a inscrição.
      obterAcesso: (arquivoId) =>
        this.inscricoes.obterAcessoDoArquivo(formulario.processoSeletivoId, arquivoId),
      explicar: (problema) => this.mensagemDe(problema),
      avisoAntesDeRemover: temOutraConvocacao ? ARQUIVO_DE_TODAS_AS_CONVOCACOES : null,
      oQueSeEnvia: this.oQueSeEnvia,
    };
  }

  /** A API pode recusar o prazo e o arquivo no mesmo pedido: a pessoa lê todas as causas juntas. */
  private mensagemDe(problema?: ProblemDetails): string {
    if (!problema) return this.problemas.semResposta().title;
    return textoDaRecusaOuTitulo(problema, this.problemas.resolve(problema).title);
  }
}

function rotasDaConvocacao(
  api: ConvocacoesApi,
  formulario: IdentificacaoDoFormularioDaConvocacao,
): RotasDoEnvio {
  return {
    iniciar: (pedido, contexto) => api.iniciarEnvioDeDocumento(formulario, pedido, contexto),
    confirmar: (arquivoId, pedido, contexto) =>
      api.confirmarEnvioDeDocumento(formulario, arquivoId, pedido, contexto),
    remover: (arquivoId, contexto) =>
      api.removerArquivoDeDocumento(formulario, arquivoId, contexto),
  };
}
