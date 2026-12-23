import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ChaveDeSubstituicao, comChave } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  type FinalidadeDoDocumentoCodigo,
} from '@uniplus/shared-data/selecao';

import type { ArquivoDeclarado, PedidosDoArquivo, RotasDoEnvio } from '../rotas-do-envio';

/**
 * Os pedidos à API do envio de UM documento a publicar, escondendo de quem envia quando a
 * `Idempotency-Key` pode ser reaproveitada.
 *
 * Cada arquivo tem o seu: a chave segue o corpo, e dois arquivos em envio ao mesmo tempo não podem
 * dividir a chave de iniciação nem a de confirmação. Repetir a mesma iniciação ou a mesma
 * confirmação depois de uma resposta inconclusiva recebe o replay em vez de criar outro documento
 * imutável.
 */
export class PedidosDoDocumentoAPublicar implements PedidosDoArquivo {
  private readonly chaveIniciacao = new ChaveDeSubstituicao();
  private readonly chaveConfirmacao = new ChaveDeSubstituicao();

  constructor(
    private readonly api: DocumentosEAtosDoProcessoApi,
    private readonly processoSeletivoId: string,
    private readonly finalidade: FinalidadeDoDocumentoCodigo,
  ) {}

  iniciar({ nomeArquivo, tipoDeMidia }: ArquivoDeclarado) {
    const request = { finalidade: this.finalidade, nomeArquivo, tipoDeMidia };
    return comChave(this.chaveIniciacao, request, (contexto) =>
      this.api.iniciarEnvioDocumentoAPublicar(this.processoSeletivoId, request, contexto),
    );
  }

  /** A API valida o conteúdo, calcula o hash e sela o documento. */
  confirmar(documentoAPublicarId: string, etag: string) {
    return comChave(this.chaveConfirmacao, { documentoAPublicarId, etag }, (contexto) =>
      this.api.confirmarEnvioDocumentoAPublicar(
        this.processoSeletivoId,
        documentoAPublicarId,
        etag,
        contexto,
      ),
    );
  }
}

/** As rotas de documentos a publicar de um processo, para os arquivos de uma finalidade. */
export class RotasDosDocumentosAPublicar implements RotasDoEnvio {
  constructor(
    private readonly api: DocumentosEAtosDoProcessoApi,
    private readonly processoSeletivoId: string,
    private readonly finalidade: FinalidadeDoDocumentoCodigo,
  ) {}

  pedidosDe(): PedidosDoArquivo {
    return new PedidosDoDocumentoAPublicar(this.api, this.processoSeletivoId, this.finalidade);
  }

  /** A API lista por finalidade: quem consulta procura na lista os documentos que espera. */
  consultarSituacao() {
    return firstValueFrom(
      this.api.listarDocumentosAPublicar(this.processoSeletivoId, this.finalidade),
    );
  }
}

/** Dá as rotas dos envios e lê o que o processo publicou. Provido por componente. */
@Injectable()
export class AnexosDoEdital {
  private readonly api = inject(DocumentosEAtosDoProcessoApi);

  rotasDoEnvio(processoSeletivoId: string, finalidade: FinalidadeDoDocumentoCodigo): RotasDoEnvio {
    return new RotasDosDocumentosAPublicar(this.api, processoSeletivoId, finalidade);
  }

  /** O acesso de leitura a um anexo confirmado, emitido no pedido e com validade curta. */
  obterAcesso(processoSeletivoId: string, documentoAPublicarId: string) {
    return firstValueFrom(
      this.api.obterAcessoDocumentoAPublicar(processoSeletivoId, documentoAPublicarId),
    );
  }

  /** Os atos do processo, de onde se lê o que a versão vigente publicou como anexo. */
  listarAtos(processoSeletivoId: string) {
    return firstValueFrom(this.api.listarAtosDoProcesso(processoSeletivoId));
  }
}
