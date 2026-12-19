/** A recusa do servidor que a tela prende a um controle pelo código de erro, com o título público. */
export interface RecusaPorCodigo {
  readonly controle: 'nome' | 'descricao' | 'baseLegal';
  readonly mensagem: string;
}

const RECUSAS_POR_CODIGO: ReadonlyMap<string, RecusaPorCodigo> = new Map([
  [
    'uniplus.configuracao.modalidade.nome_obrigatorio',
    { controle: 'nome', mensagem: 'Nome da modalidade é obrigatório' },
  ],
  [
    'uniplus.configuracao.modalidade.nome_tamanho',
    { controle: 'nome', mensagem: 'Tamanho do nome da modalidade inválido' },
  ],
  [
    'uniplus.configuracao.modalidade.nome_ja_existe',
    { controle: 'nome', mensagem: 'Já existe uma modalidade ativa com este nome' },
  ],
  [
    'uniplus.configuracao.modalidade.descricao_tamanho',
    { controle: 'descricao', mensagem: 'Tamanho da descrição da modalidade inválido' },
  ],
  [
    'uniplus.configuracao.modalidade.base_legal_tamanho',
    { controle: 'baseLegal', mensagem: 'Tamanho da base legal da modalidade inválido' },
  ],
]);

/** O código comparado é o do wire (`uniplus.<modulo>.<razao>`); o de domínio é chave de busca do servidor. */
export function recusaPorCodigo(codigo: string): RecusaPorCodigo | null {
  return RECUSAS_POR_CODIGO.get(codigo) ?? null;
}
