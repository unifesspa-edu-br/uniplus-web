import {
  ChaveDeSubstituicao,
  comChave,
  isApiOk,
  type RespostaDoComando,
} from '@uniplus/shared-core/http';
import type { PedidosDoArquivo, SituacaoDoEnvio } from '@uniplus/shared-data/envio-de-documentos';
import type {
  ArquivoAssinadoApi,
  ArquivoAssinadoDto,
  ArquivoGeradoDoResultado,
} from '@uniplus/shared-data/selecao';

function traduzir<De, Para>(
  resposta: RespostaDoComando<De>,
  converter: (dados: De) => Para,
): RespostaDoComando<Para> {
  if (!isApiOk(resposta.resultado))
    return { resultado: resposta.resultado, inconclusiva: resposta.inconclusiva };
  return {
    ...resposta,
    resultado: { ...resposta.resultado, data: converter(resposta.resultado.data) },
  };
}

function situacao(assinado: ArquivoAssinadoDto): SituacaoDoEnvio {
  return { id: assinado.id, status: assinado.situacao, mensagem: assinado.mensagem };
}

export class PedidosDoAssinado implements PedidosDoArquivo {
  private readonly inicio = new ChaveDeSubstituicao();
  private readonly confirmacao = new ChaveDeSubstituicao();

  constructor(
    private readonly api: ArquivoAssinadoApi,
    private readonly gerado: ArquivoGeradoDoResultado,
  ) {}

  async iniciar() {
    const resposta = await comChave(this.inicio, this.gerado, (contexto) =>
      this.api.iniciar(this.gerado, contexto),
    );
    return traduzir(resposta, ({ id, ...destino }) => ({ ...destino, documentoAPublicarId: id }));
  }

  async confirmar(id: string, etag: string) {
    const resposta = await comChave(this.confirmacao, { id, etag }, (contexto) =>
      this.api.confirmar(this.gerado, id, etag, contexto),
    );
    return traduzir(resposta, situacao);
  }
}
