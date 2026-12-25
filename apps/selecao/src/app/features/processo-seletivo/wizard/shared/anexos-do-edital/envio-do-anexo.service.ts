import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DocumentosEAtosDoProcessoApi,
  type FinalidadeDoDocumentoCodigo,
} from '@uniplus/shared-data/selecao';

import { PedidosComChave, type ComandosDoArquivo } from '../pedidos-com-chave';
import type { PedidosDoArquivo, RotasDoEnvio } from '../rotas-do-envio';

/** As rotas de documentos a publicar de um processo, para os arquivos de uma finalidade. */
export class RotasDosDocumentosAPublicar implements RotasDoEnvio {
  constructor(
    private readonly api: DocumentosEAtosDoProcessoApi,
    private readonly processoSeletivoId: string,
    private readonly finalidade: FinalidadeDoDocumentoCodigo,
  ) {}

  pedidosDe(): PedidosDoArquivo {
    return new PedidosComChave(this.comandos());
  }

  private comandos(): ComandosDoArquivo {
    const { api, processoSeletivoId: processo, finalidade } = this;
    return {
      iniciar: (arquivo, contexto) =>
        api.iniciarEnvioDocumentoAPublicar(processo, { finalidade, ...arquivo }, contexto),
      confirmar: (id, etag, contexto) =>
        api.confirmarEnvioDocumentoAPublicar(processo, id, etag, contexto),
    };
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
