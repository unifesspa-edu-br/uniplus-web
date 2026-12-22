import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { acharNaListagem, chamarApi } from './backend-real';
import { garantirConcessao } from './concessoes-reais';
import { comTrava } from './trava-entre-processos';
import { garantirPerfil } from './versoes-de-perfil-reais';

vi.mock('./backend-real', () => ({
  GESTOR_DE_ACESSOS: 'gestor',
  SEGUNDO_GESTOR_DE_ACESSOS: 'segundo-gestor',
  REPRESENTANTE_DO_CONTROLADOR: 'representante',
  SUBSTITUTO_DO_REPRESENTANTE: 'substituto',
  PERFIL_DO_REPRESENTANTE: 'perfil-do-representante',
  SOLICITANTE_DE_PEDIDOS: 'solicitante',
  chaveDaBase: (...partes: readonly string[]) => partes.join('|'),
  tokenDaPersona: vi.fn(async (persona: string) => persona),
  identidadeDoToken: (token: string) => ({ sub: `conta-de-${token}`, email: `${token}@teste` }),
  acharNaListagem: vi.fn(),
  chamarApi: vi.fn(),
}));
vi.mock('./trava-entre-processos', () => ({ comTrava: vi.fn() }));

const NOME = 'Perfil da simulação';
const PEDIDAS = ['selecao:processos:configurar'];
const PERFIL = { id: 'perfil-1', nome: NOME };
const CONCESSAO = {
  ativa: true,
  beneficiario: { contaId: 'conta-de-representante' },
  escopo: { unidadeId: null },
};

const respondeu = (status: number, corpo: unknown) => ({
  status,
  corpo,
  cabecalhos: new Headers(),
});

/** O que outro processo já fez quando este consegue a trava. */
let feitoPorOutro = false;

function simularApi(
  recusaDaEscrita = respondeu(409, { code: 'recusa' }),
  termoVigente = respondeu(200, { id: 'termo-1' }),
): void {
  vi.mocked(acharNaListagem).mockImplementation(async (_quem, caminho) => {
    if (caminho.includes('perfis-para-pedido'))
      return { id: PERFIL.id, escopo: { codigo: 'GLOBAL' } };
    return caminho.includes('/perfis?') && feitoPorOutro ? PERFIL : undefined;
  });
  vi.mocked(chamarApi).mockImplementation(async (_quem, metodo, caminho) => {
    if (metodo === 'POST') return recusaDaEscrita as never;
    if (caminho.includes('/concessoes?'))
      return respondeu(200, feitoPorOutro ? [CONCESSAO] : []) as never;
    if (caminho.endsWith('/vigente')) return termoVigente as never;
    const permissoes = PEDIDAS.map((codigo) => ({ codigo }));
    return respondeu(200, {
      ...PERFIL,
      composicaoEmVigor: { permissoes },
      versaoPendente: null,
    }) as never;
  });
}

/** A trava simulada: enquanto este processo esperava, o outro pode ter concluído a preparação. */
function travaDepoisDoOutro(outroConclui: boolean): void {
  vi.mocked(comTrava).mockImplementation((_chave, acao) => {
    feitoPorOutro = outroConclui;
    return acao();
  });
}

const escritas = () => vi.mocked(chamarApi).mock.calls.filter(([, metodo]) => metodo === 'POST');
const chaves = () => vi.mocked(comTrava).mock.calls.map(([chave]) => chave);
const conceder = () => garantirConcessao('representante', 'perfil-do-representante', '');

describe('preparação feita por dois processos ao mesmo tempo', () => {
  beforeEach(() => simularApi());
  afterEach(() => {
    feitoPorOutro = false;
    vi.resetAllMocks();
  });

  it('aproveita o perfil que o outro criou durante a espera, sem criar de novo', async () => {
    travaDepoisDoOutro(true);

    await expect(garantirPerfil(NOME, 'Descrição.', PEDIDAS)).resolves.toBe(PERFIL.id);
    expect(escritas()).toHaveLength(0);
    expect(chaves()).toEqual([`perfil|${NOME}`]);
  });

  it('aproveita a concessão que o outro fez durante a espera, sem pedir de novo', async () => {
    travaDepoisDoOutro(true);

    await conceder();
    expect(escritas()).toHaveLength(0);
    expect(chaves()).toEqual(['concessao|conta-de-representante|perfil-do-representante']);
  });

  it('a recusa da criação do perfil derruba o teste, mesmo por nome repetido', async () => {
    travaDepoisDoOutro(false);

    await expect(garantirPerfil(NOME, 'Descrição.', PEDIDAS)).rejects.toThrow('propor a versão');
  });

  it('a recusa da leitura do termo derruba o teste, sem publicar outro', async () => {
    travaDepoisDoOutro(false);
    simularApi(respondeu(201, { id: 'termo-2' }), respondeu(403, { code: 'sem.permissao' }));

    await expect(conceder()).rejects.toThrow('ler o termo vigente');
    expect(escritas()).toHaveLength(0);
  });

  it('a recusa do pedido de concessão derruba o teste', async () => {
    travaDepoisDoOutro(false);

    await expect(conceder()).rejects.toThrow('solicitação do pedido');
    expect(chaves()).toContain('termo');
  });
});
