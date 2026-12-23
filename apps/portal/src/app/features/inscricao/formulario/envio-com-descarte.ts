import { type Observable, firstValueFrom } from 'rxjs';
import { type ApiFailure, type ApiResult, STATUS_HTTP } from '@uniplus/shared-core/http';
import type { EnvioDeDocumentos } from '@uniplus/shared-inscricao/formulario';

import {
  EnvioDeArquivos,
  type MeiosDoEnvio,
  semRespostaOuErroDoServidor,
} from './envio-de-arquivos';

const CORRECAO_PENDENTE_NAO_ENCONTRADA =
  'uniplus.selecao.inscricao.correcao_pendente_nao_encontrada';

export type DesfechoDoDescarte = { ok: true } | { ok: false; mensagem: string };
export type EnvioDeDocumentosDoProcesso = EnvioDeDocumentos & {
  descartarAlteracoes(): Promise<DesfechoDoDescarte>;
  esquecerOQueFoiEnviado(): void;
};

function correcaoJaEncerrada(resultado: ApiFailure): boolean {
  return (
    resultado.status === STATUS_HTTP.NAO_ENCONTRADO &&
    resultado.problem.code === CORRECAO_PENDENTE_NAO_ENCONTRADA
  );
}

/** O envio que também desfaz, de uma vez, as mudanças de arquivo ainda não enviadas. */
export class EnvioComDescarte extends EnvioDeArquivos implements EnvioDeDocumentosDoProcesso {
  constructor(
    meios: MeiosDoEnvio,
    private readonly descartar: () => Observable<ApiResult<void>>,
  ) {
    super(meios);
  }

  descartarAlteracoes(): Promise<DesfechoDoDescarte> {
    return this.contando(() => this.descartarArquivos());
  }

  private async descartarArquivos(): Promise<DesfechoDoDescarte> {
    const resultado = await this.comandos.naFila(() => firstValueFrom(this.descartar()));
    if (resultado.ok || correcaoJaEncerrada(resultado)) {
      this.esquecerOQueFoiEnviado();
      this.revisaoAvancou();
      return { ok: true };
    }
    if (
      resultado.status === STATUS_HTTP.CONFLITO ||
      semRespostaOuErroDoServidor(resultado.status)
    ) {
      this.revisaoAvancou();
    }
    return { ok: false, mensagem: this.explicar(resultado.problem) };
  }
}
