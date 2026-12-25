import { cadastroAberto } from '../fixtures/cadastro-da-banca';
import {
  ServidorDaListaDaBanca,
  type OpcoesDaBanca,
  type PedidoRecebido,
  type Resposta,
} from './api-da-lista-da-banca';

export const ENDERECO_DOS_ARQUIVOS = 'https://arquivos.exemplo.invalid';

export interface OpcoesDoCadastro extends OpcoesDaBanca {
  /** O corpo que a leitura devolve, inclusive o de uma resposta incompleta. */
  readonly cadastro?: object;
}

/** A API do cadastro aberto e do acesso aos arquivos dele. */
export class ServidorDoCadastro extends ServidorDaListaDaBanca {
  /** O problema que a leitura do cadastro devolve enquanto estiver preenchido. */
  recusaDaLeitura: Resposta | null = null;
  /** A recusa que o acesso ao arquivo recebe enquanto estiver preenchida. */
  recusaDoArquivo: Resposta | null = null;
  private readonly aberto: object;

  constructor({ cadastro, ...opcoes }: OpcoesDoCadastro = {}) {
    super(opcoes);
    this.aberto = cadastro ?? cadastroAberto();
  }

  protected override daBanca(pedido: PedidoRecebido): Resposta {
    const [recurso, id, acao] = pedido.caminho.split(/\/bancas\/[^/]+\//)[1].split('/');
    if (recurso !== 'avaliacoes' || !id || id === 'busca') return super.daBanca(pedido);
    if (acao === 'arquivos') return this.recusaDoArquivo ?? this.acesso(pedido);
    return this.leitura();
  }

  private leitura(): Resposta {
    return this.recusaDaLeitura ?? { corpo: this.aberto, cabecalhos: { ETag: '"1"' } };
  }

  private acesso(pedido: PedidoRecebido): Resposta {
    const forma = pedido.consulta.get('forma');
    const url = `${ENDERECO_DOS_ARQUIVOS}/documento?forma=${forma}`;
    return { corpo: { url, expiraEm: '2027-02-04T14:00:00Z' } };
  }
}
