import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConvocadosDaChamadaComponent } from './convocados-da-chamada.component';
import {
  CHAMADA_ID,
  FASE_ID,
  PROCESSO_ID,
  ROTA_DAS_CONVOCACOES,
  conceder,
  montar,
  type Tela,
} from './chamadas.testing';

const chamada = { processoSeletivoId: PROCESSO_ID, faseId: FASE_ID, chamadaId: CHAMADA_ID };
const convocacao = {
  id: '1',
  numeroInscricao: '001',
  curso: { codigo: 'CUR', nome: 'Curso' },
  posicao: 1,
  tipo: { rotulo: 'Convocado' },
  situacao: { rotulo: 'Pendente' },
};

describe('vínculos dos convocados da chamada', () => {
  let tela: Tela<ConvocadosDaChamadaComponent>;

  beforeEach(() => conceder('ingresso:convocacoes:consultar'));
  afterEach(() => tela.api.verify());

  async function abrir(itens: object[], encerrado = false): Promise<void> {
    tela = await montar(ConvocadosDaChamadaComponent, { chamada, envioEncerrado: encerrado });
    await tela.responder(ROTA_DAS_CONVOCACOES, itens);
  }

  it('mostra os quatro rótulos recebidos na coluna de vínculo', async () => {
    const rotulos = ['Sem vínculo', 'Com vínculo', 'Ainda não verificado', 'Consulta indisponível'];
    await abrir(
      rotulos.map((rotulo, i) => ({
        ...convocacao,
        id: String(i),
        vinculoAtivo: { codigo: String(i), rotulo },
      })),
    );
    const celulas = [...tela.host.querySelectorAll('td[data-label="Vínculo ativo de graduação"]')];
    expect(celulas.map((celula) => celula.textContent?.trim())).toEqual(rotulos);
  });

  it('sem o campo em todas as linhas oculta a coluna e mantém o comando', async () => {
    await abrir([convocacao]);
    expect(tela.texto()).not.toContain('Vínculo ativo de graduação');
    expect(tela.texto()).toContain('Verificar vínculos pendentes');
  });

  it('mostra não informado para campo ausente ou nulo em coluna visível', async () => {
    await abrir([
      { ...convocacao, vinculoAtivo: { codigo: 'SEM_VINCULO', rotulo: 'Sem vínculo' } },
      { ...convocacao, id: '2' },
      { ...convocacao, id: '3', vinculoAtivo: null },
    ]);
    const celulas = [...tela.host.querySelectorAll('td[data-label="Vínculo ativo de graduação"]')];
    expect(celulas.map((celula) => celula.textContent?.trim())).toEqual([
      'Sem vínculo',
      'Não informado',
      'Não informado',
    ]);
  });

  it('oculta a coluna e o comando quando a verificação não se aplica', async () => {
    await abrir([
      { ...convocacao, vinculoAtivo: { codigo: 'NAO_SE_APLICA', rotulo: 'Não se aplica' } },
    ]);
    expect(tela.texto()).not.toContain('Vínculo ativo de graduação');
    expect(tela.texto()).not.toContain('Verificar vínculos pendentes');
  });

  it('explica o prazo encerrado e não oferece o comando', async () => {
    await abrir([convocacao], true);
    expect(tela.texto()).toContain('O prazo de envio desta chamada terminou');
    expect(tela.texto()).not.toContain('Verificar vínculos pendentes');
  });

  it('não oferece o comando sem permissão de consulta', async () => {
    conceder();
    tela = await montar(ConvocadosDaChamadaComponent, { chamada });
    expect(tela.texto()).not.toContain('Verificar vínculos pendentes');
    tela.api.expectNone(ROTA_DAS_CONVOCACOES);
  });

  it('volta a oferecer o comando ao trocar de chamada após não se aplica', async () => {
    await abrir([
      { ...convocacao, vinculoAtivo: { codigo: 'NAO_SE_APLICA', rotulo: 'Não se aplica' } },
    ]);
    tela.fixture.componentRef.setInput('chamada', { ...chamada, chamadaId: 'outra' });
    await tela.propagar();
    await tela.responder(ROTA_DAS_CONVOCACOES.replace(CHAMADA_ID, 'outra'), [convocacao]);
    expect(tela.texto()).toContain('Verificar vínculos pendentes');
  });

  function botaoDeVerificar(): HTMLButtonElement | null {
    return tela.host.querySelector('#ing-verificar-vinculos');
  }

  it('passa o foco ao título quando o prazo termina com o botão focado', async () => {
    await abrir([convocacao]);
    botaoDeVerificar()?.focus();
    tela.fixture.componentRef.setInput('envioEncerrado', true);
    await tela.propagar();
    expect(botaoDeVerificar()).toBeNull();
    expect(document.activeElement).toBe(tela.host.querySelector('h2'));
  });

  it('retira a verificação quando a releitura da lista é recusada', async () => {
    await abrir([convocacao]);
    botaoDeVerificar()?.focus();
    botaoDeVerificar()?.click();
    await tela.propagar();
    tela.api
      .expectOne((requisicao) => requisicao.url.endsWith('/consulta-de-vinculo'))
      .flush({ verificadas: 1, pendentes: 0 });
    await tela.propagar();
    await tela.responder(ROTA_DAS_CONVOCACOES, {}, 403);
    expect(botaoDeVerificar()).toBeNull();
    expect(document.activeElement).toBe(tela.host.querySelector('h2'));
  });

  it('oferece verificar de novo após falha da verificação', async () => {
    await abrir([convocacao]);
    [...tela.host.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Verificar vínculos pendentes'))
      ?.click();
    await tela.propagar();
    const pedido = tela.api.expectOne((requisicao) =>
      requisicao.url.endsWith('/consulta-de-vinculo'),
    );
    pedido.flush({}, { status: 500, statusText: 'Falha' });
    await tela.propagar();
    await tela.responder(ROTA_DAS_CONVOCACOES, [convocacao]);
    expect(tela.texto()).toContain('Verificar de novo');
  });

  it('mantém a situação pendente e oferece nova tentativa quando o sistema não responde', async () => {
    const pendente = {
      ...convocacao,
      vinculoAtivo: { codigo: 'PENDENTE', rotulo: 'Ainda não verificado' },
    };
    await abrir([pendente]);
    const botao = [...tela.host.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('Verificar vínculos pendentes'),
    );
    botao?.click();
    await tela.propagar();
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    botao?.click();
    const pedido = tela.api.expectOne((requisicao) =>
      requisicao.url.endsWith('/consulta-de-vinculo'),
    );
    pedido.flush({ verificadas: 0, pendentes: 1 });
    await tela.propagar();
    await tela.responder(ROTA_DAS_CONVOCACOES, [pendente]);
    expect(tela.host.querySelector('[role="status"]')?.textContent).toContain(
      'O sistema acadêmico não respondeu. 0 pessoas verificadas, 1 pendente.',
    );
    expect(botao?.textContent).toContain('Verificar de novo');
    expect(tela.texto()).toContain('Ainda não verificado');
  });
});
