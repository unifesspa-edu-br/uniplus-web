import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CHAMADA,
  CHAMADA_ID,
  PROCESSO_ID,
  ROTA_DAS_CONVOCACOES,
  ROTA_DA_CHAMADA,
  ROTA_DO_PROCESSO,
  conceder,
  montar,
  processo,
  type Tela,
} from './chamadas.testing';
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

  async function abrir(adiamentos: (typeof ADIAMENTO)[] = []): Promise<void> {
    tela = await montar(ChamadaDetalhePage, {
      processoId: PROCESSO_ID,
      faseChave: 'MATRICULA',
      chamadaId: CHAMADA_ID,
    });
    await tela.responder(ROTA_DO_PROCESSO, processo());
    await tela.responder(ROTA_DA_CHAMADA, { ...CHAMADA, adiamentos });
  }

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
    await tela.responder(ROTA_DO_PROCESSO, processo());
    await tela.responder(ROTA_DA_CHAMADA, {}, 403);

    expect(tela.navegar).not.toHaveBeenCalled();
    expect(tela.texto()).toContain('Você não tem acesso a esta consulta');
  });
});
