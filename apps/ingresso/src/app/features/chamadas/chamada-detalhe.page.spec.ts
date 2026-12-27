import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHAMADA,
  CHAMADA_ID,
  PROCESSO_ID,
  ROTA_DAS_CONVOCACOES,
  ROTA_DA_CHAMADA,
  ROTA_DA_VERSAO_PUBLICADA,
  conceder,
  montar,
  versaoPublicada,
  type Tela,
} from './chamadas.testing';
import { AvisosDaPublicacao } from './avisos-da-publicacao';
import { ChamadaDetalhePage } from './chamada-detalhe.page';

const ADIAMENTO = {
  fimAnterior: '2027-02-02T21:00:00Z',
  fimNovo: '2027-02-04T21:00:00Z',
  motivo: 'Falta de energia no campus',
  adiadoEm: '2027-02-01T12:00:00Z',
};

const CONVOCACAO = {
  id: 'v1',
  numeroInscricao: '2027-000101',
  curso: { ofertaCursoId: 'o1', codigo: 'MED', nome: 'Medicina' },
  modalidadeCodigo: 'AC',
  modalidadeNome: 'Ampla concorrência',
  posicao: 1,
  tipo: { codigo: 'CADASTRO_DE_RESERVA', rotulo: 'Cadastro de reserva' },
  situacao: { codigo: 'PENDENTE', rotulo: 'Pendente' },
};

describe('ChamadaDetalhePage', () => {
  let tela: Tela<ChamadaDetalhePage>;

  beforeEach(() => conceder('ingresso:convocacoes:consultar'));
  afterEach(() => tela.api.verify());

  async function abrir(
    adiamentos: (typeof ADIAMENTO)[] = [],
    fimDoEnvio = CHAMADA.fimDoEnvio,
  ): Promise<void> {
    tela = await montar(ChamadaDetalhePage, {
      processoId: PROCESSO_ID,
      faseChave: 'MATRICULA',
      chamadaId: CHAMADA_ID,
    });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DA_CHAMADA, { ...CHAMADA, fimDoEnvio, adiamentos });
  }

  const botaoDeAdiar = () =>
    [...tela.host.querySelectorAll('button')].find(
      (botao) => botao.textContent?.trim() === 'Adiar o fim do envio',
    );

  it('mostra o que a publicação avisou sobre as bancas, só até sair da tela', async () => {
    await abrir();
    await tela.responder(ROTA_DAS_CONVOCACOES, []);
    const avisos = TestBed.inject(AvisosDaPublicacao);
    const analise = { etapaId: null, rotulo: 'Análise documental' };
    avisos.guardar({
      ...CHAMADA,
      versaoConfiguracaoId: 'versao',
      avisosSobreAsBancas: { analisesSemBancaPrevista: [analise], analisesSemBancaPronta: [] },
    });
    await tela.propagar();
    expect(tela.texto()).toContain('Análise documental');

    tela.fixture.destroy();

    expect(avisos.daChamada(CHAMADA_ID)).toBeUndefined();
  });

  it('só oferece adiar a quem publica chamadas', async () => {
    await abrir();
    await tela.responder(ROTA_DAS_CONVOCACOES, []);

    expect(botaoDeAdiar()).toBeUndefined();
  });

  it('oferece adiar enquanto o envio não terminou', async () => {
    conceder('ingresso:convocacoes:consultar', 'ingresso:chamadas:publicar');
    await abrir([], '2999-01-01T12:00:00Z');
    await tela.responder(ROTA_DAS_CONVOCACOES, []);

    expect(botaoDeAdiar()).toBeDefined();
  });

  it('relê a chamada depois de adiar o fim do envio', async () => {
    conceder('ingresso:convocacoes:consultar', 'ingresso:chamadas:publicar');
    await abrir([], '2999-01-01T12:00:00Z');
    await tela.responder(ROTA_DAS_CONVOCACOES, []);
    botaoDeAdiar()?.click();
    await tela.propagar();
    for (const [seletor, valor] of [
      ['input[type=datetime-local]', '2999-01-02T18:00'],
      ['textarea', 'Falta de energia'],
    ]) {
      const campo = tela.host.querySelector<HTMLInputElement>(seletor);
      if (campo === null) throw new Error(`não há ${seletor} na tela`);
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
    }
    tela.host.querySelector('form')?.dispatchEvent(new Event('submit'));
    await tela.propagar();

    await tela.responder(`${ROTA_DA_CHAMADA}/prorrogacoes`, {}, 201);

    await tela.responder(ROTA_DA_CHAMADA, { ...CHAMADA, adiamentos: [ADIAMENTO] });
    expect(tela.texto()).toContain('Falta de energia no campus');
  });

  it('com o envio terminado, explica por que não se adia', async () => {
    conceder('ingresso:convocacoes:consultar', 'ingresso:chamadas:publicar');
    await abrir([], '2020-01-01T12:00:00Z');
    await tela.responder(ROTA_DAS_CONVOCACOES, []);

    expect(botaoDeAdiar()).toBeUndefined();
    expect(tela.texto()).toContain('o fim não pode mais ser adiado');
  });

  it('mostra o período, o histórico dos adiamentos e os convocados', async () => {
    await abrir([ADIAMENTO]);
    await tela.responder(ROTA_DAS_CONVOCACOES, [CONVOCACAO]);

    expect(tela.host.querySelector('h1')?.textContent).toContain('1ª chamada');
    expect(tela.texto()).toContain('Falta de energia no campus');
    expect(tela.texto()).toContain('04/02/2027');
    expect(tela.texto()).toContain('2027-000101');
    expect(tela.texto()).toContain('MED — Medicina');
    expect(tela.texto()).toContain('AC — Ampla concorrência');
    expect(tela.host.querySelector('td[data-label="Convocado para"]')?.textContent).toContain(
      'Cadastro de reserva',
    );
  });

  it('diz que o envio não foi adiado e que não há convocado', async () => {
    await abrir();
    await tela.responder(ROTA_DAS_CONVOCACOES, []);

    expect(tela.texto()).toContain('O fim do envio não foi adiado.');
    expect(tela.texto()).toContain('Nenhum convocado nesta chamada.');
  });

  it('avisa quando a lista não pôde ser atualizada depois da verificação', async () => {
    await abrir([], '2999-01-01T12:00:00Z');
    await tela.responder(ROTA_DAS_CONVOCACOES, [CONVOCACAO]);
    const botao = [...tela.host.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('Verificar vínculos pendentes'),
    );
    botao?.click();
    await tela.propagar();
    const comando = tela.api.expectOne((pedido) => pedido.url.endsWith('/consulta-de-vinculo'));
    comando.flush({ verificadas: 1, pendentes: 0 });
    await tela.propagar();
    await tela.responder(ROTA_DAS_CONVOCACOES, {}, 500);
    expect(tela.texto()).toContain(
      'Não foi possível atualizar a lista. Tente carregá-la novamente.',
    );
    expect(tela.texto()).toContain('Verificação concluída: 1 pessoa verificada, 0 pendentes.');
    expect(tela.texto()).not.toContain('2027-000101');
  });

  it('espera a lista antes de oferecer a verificação mesmo quando está vazia', async () => {
    await abrir([], '2999-01-01T12:00:00Z');
    expect(tela.texto()).not.toContain('Verificar vínculos pendentes');
    await tela.responder(ROTA_DAS_CONVOCACOES, []);
    expect(tela.texto()).toContain('Verificar vínculos pendentes');
  });

  it('trata normalmente falha de outra página após atualizar a lista', async () => {
    await abrir([], '2999-01-01T12:00:00Z');
    await tela.responder(ROTA_DAS_CONVOCACOES, [CONVOCACAO]);
    [...tela.host.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Verificar vínculos pendentes'))
      ?.click();
    await tela.propagar();
    tela.api
      .expectOne((p) => p.url.endsWith('/consulta-de-vinculo'))
      .flush({ verificadas: 1, pendentes: 0 });
    await tela.propagar();
    const link = `<${ROTA_DAS_CONVOCACOES}?cursor=p2&direction=next>; rel="next"`;
    await tela.responder(ROTA_DAS_CONVOCACOES, [CONVOCACAO], 200, link);
    tela.host.querySelector<HTMLButtonElement>('button[data-pager="next"]')?.click();
    await tela.propagar();
    await tela.responder(ROTA_DAS_CONVOCACOES, {}, 500);
    expect(tela.texto()).not.toContain('Não foi possível atualizar a lista.');
  });

  it('deixa a modalidade em branco quando a API não a manda', async () => {
    await abrir();
    const semModalidade = { ...CONVOCACAO, modalidadeCodigo: null, modalidadeNome: null };
    await tela.responder(ROTA_DAS_CONVOCACOES, [semModalidade]);

    expect(tela.host.querySelector('td[data-label="Modalidade"]')?.textContent?.trim()).toBe('');
  });

  it('sem a permissão de consultar convocações, não pede a lista', async () => {
    conceder('ingresso:chamadas:consultar');
    await abrir();

    expect(tela.texto()).toContain('Sua conta não vê a lista de convocados.');
  });

  it('pede a página seguinte dos convocados pelo cursor', async () => {
    await abrir();
    const link = `<${ROTA_DAS_CONVOCACOES}?cursor=p2&direction=next>; rel="next"`;
    await tela.responder(ROTA_DAS_CONVOCACOES, [CONVOCACAO], 200, link);

    const proxima = [...tela.host.querySelectorAll('button')].find((botao) =>
      botao.textContent?.includes('Próxim'),
    );
    proxima?.click();
    await tela.propagar();

    const pedido = tela.api.expectOne((requisicao) => requisicao.url === ROTA_DAS_CONVOCACOES);
    expect(pedido.request.params.get('cursor')).toBe('p2');
    expect(tela.texto()).toContain('2027-000101');
    pedido.flush(
      { title: 'Cursor expirado', status: 410, code: 'uniplus.cursor.expirado' },
      {
        status: 410,
        statusText: 'Gone',
      },
    );
    await tela.propagar();
    await tela.responder(ROTA_DAS_CONVOCACOES, [CONVOCACAO]);
    expect(tela.texto()).toContain('A lista mudou e voltou ao começo.');
  });

  it('tira os convocados da tela quando a API passa a negar o acesso', async () => {
    await abrir();
    const link = `<${ROTA_DAS_CONVOCACOES}?cursor=p2&direction=next>; rel="next"`;
    await tela.responder(ROTA_DAS_CONVOCACOES, [CONVOCACAO], 200, link);
    tela.host.querySelector<HTMLButtonElement>('button[data-pager="next"]')?.click();
    await tela.propagar();
    await tela.responder(ROTA_DAS_CONVOCACOES, {}, 403);

    expect(tela.navegar).not.toHaveBeenCalled();
    expect(tela.texto()).not.toContain('2027-000101');
    expect(tela.texto()).toContain('Você não tem acesso a esta consulta');
  });
  it('mostra na própria tela a recusa de permissão, sem levar ao acesso negado', async () => {
    tela = await montar(ChamadaDetalhePage, {
      processoId: PROCESSO_ID,
      faseChave: 'MATRICULA',
      chamadaId: CHAMADA_ID,
    });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DA_CHAMADA, {}, 403);

    expect(tela.navegar).not.toHaveBeenCalled();
    expect(tela.texto()).toContain('Você não tem acesso a esta consulta');
  });
  describe('com o fim do envio passando com a tela aberta', () => {
    const HORA_MS = 3_600_000;

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      conceder('ingresso:convocacoes:consultar', 'ingresso:chamadas:publicar');
    });
    afterEach(() => vi.useRealTimers());

    async function abrirAntesDoFim(agora: string, fimDoEnvio: string): Promise<void> {
      vi.setSystemTime(new Date(agora));
      await abrir([], fimDoEnvio);
      await tela.responder(ROTA_DAS_CONVOCACOES, []);
    }

    async function passar(horas: number): Promise<void> {
      await vi.advanceTimersByTimeAsync(horas * HORA_MS);
      await tela.propagar();
    }

    it('tira o botão de adiar e diz por quê', async () => {
      await abrirAntesDoFim('2027-02-02T20:00:00Z', CHAMADA.fimDoEnvio);
      expect(botaoDeAdiar()).toBeDefined();

      await passar(2);

      expect(botaoDeAdiar()).toBeUndefined();
      expect(tela.texto()).toContain('o fim não pode mais ser adiado');
    });

    it('espera o fim que está além da maior espera do navegador', async () => {
      await abrirAntesDoFim('2027-01-01T12:00:00Z', '2027-02-15T12:00:00Z');

      await passar(30 * 24);
      expect(botaoDeAdiar()).toBeDefined();

      await passar(16 * 24);
      expect(botaoDeAdiar()).toBeUndefined();
    });

    it('mantém a janela já aberta, com o que foi digitado', async () => {
      await abrirAntesDoFim('2027-02-02T20:00:00Z', CHAMADA.fimDoEnvio);
      botaoDeAdiar()?.click();
      await tela.propagar();
      const motivo = tela.host.querySelector('textarea');
      if (motivo === null) throw new Error('não há o campo do motivo');
      motivo.value = 'Falta de energia';
      motivo.dispatchEvent(new Event('input'));

      await passar(2);

      expect(tela.host.querySelector('textarea')?.value).toBe('Falta de energia');
    });
  });
});
