import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

import {
  CHAMADA,
  PROCESSO_ID,
  ROTA_DAS_CHAMADAS,
  ROTA_DA_VERSAO_PUBLICADA,
  conceder,
  montar,
  versaoPublicada,
  type Tela,
} from './chamadas.testing';
import { CONVOCADO } from './convocados-da-proposta.testing';
import { PublicarChamadaPage } from './publicar-chamada.page';

const ROTA_DA_PROPOSTA = `${ROTA_DAS_CHAMADAS}/proposta`;
const ROTA_DOS_CONVOCADOS = `${ROTA_DA_PROPOSTA}/convocados`;

const PROPOSTA = {
  numero: 2,
  atoDaClassificacaoId: 'ato',
  versaoConfiguracaoId: 'versao',
  resumoDaProposta: 'resumo-1',
  totalDeConvocados: 1,
  cursos: [
    {
      curso: {
        ofertaCursoId: 'MED',
        codigo: 'MED',
        nome: 'Medicina',
        grau: 'Bacharelado',
        unidadeOfertante: 'Faculdade',
        cidade: 'Marabá',
        regimeDeTurno: 'Integral',
      },
      vagasOfertadas: 40,
      vagasSemCandidato: 39,
      convocados: [{ modalidadeCodigo: 'AC', modalidadeNome: 'Ampla', quantidade: 1 }],
    },
  ],
};

describe('a conferência dos convocados antes de publicar', () => {
  let tela: Tela<PublicarChamadaPage>;

  afterEach(() => tela.api.verify());

  async function abrir(
    permissoes = ['ingresso:convocacoes:consultar'],
    proposta: object = PROPOSTA,
  ): Promise<void> {
    conceder(...permissoes);
    tela = await montar(PublicarChamadaPage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    await tela.responder(ROTA_DA_PROPOSTA, proposta);
  }

  const botaoDeConferir = () => tela.host.querySelector<HTMLButtonElement>('#ing-conferir-MED');

  async function abrirOCurso(): Promise<void> {
    botaoDeConferir()?.click();
    await tela.propagar();
  }

  const lista = (resumoDaProposta: string, convocado = CONVOCADO) => ({
    resumoDaProposta,
    convocados: [convocado],
  });

  async function responderVinculos(resumoDaProposta = 'resumo-1'): Promise<void> {
    await tela.responder(`${ROTA_DOS_CONVOCADOS}/vinculo-ativo`, {
      resumoDaProposta,
      convocados: [
        {
          numeroInscricao: '2027-000101',
          vinculoAtivo: { codigo: 'SEM_VINCULO', rotulo: 'Sem vínculo' },
        },
      ],
    });
  }

  it('avisa a análise sem banca, com o nome da etapa publicada, e nada quando a API não avisa', async () => {
    await abrir(undefined, {
      ...PROPOSTA,
      avisosSobreAsBancas: {
        analisesSemBancaPrevista: [],
        analisesSemBancaPronta: [{ etapaId: 'e1', rotulo: 'Heteroidentificação' }],
      },
    });

    expect(tela.texto()).toContain('Heteroidentificação, na etapa Entrevista');
    expect(tela.texto()).toContain('Este aviso não impede publicar a chamada.');
  });

  it('sem o campo dos avisos, não diz nada sobre as bancas', async () => {
    await abrir();

    expect(tela.texto()).not.toContain('banca');
  });

  it('só lê as pessoas quando alguém abre o curso, e mostra os dados para conferir', async () => {
    await abrir();
    tela.api.expectNone((pedido) => pedido.url === ROTA_DOS_CONVOCADOS);

    await abrirOCurso();
    await tela.responder(ROTA_DOS_CONVOCADOS, lista('resumo-1'));
    await tela.propagar();
    expect(tela.texto()).toContain('Carregando situações de vínculo.');
    await responderVinculos();

    for (const texto of [
      '2027-000101',
      '***.999.999-**',
      'Helena de Teste',
      '800,50',
      'Solicitou',
      'LB_PPI — Pretos, pardos e indígenas',
      'Sem vínculo',
    ]) {
      expect(tela.texto()).toContain(texto);
    }
    const fragmento = { region: { enabled: false }, 'page-has-heading-one': { enabled: false } };
    expect((await axe.run(tela.host, { rules: fragmento })).violations).toEqual([]);
  });

  it('sem nome e CPF na resposta, tira as colunas e diz por quê', async () => {
    await abrir();
    await abrirOCurso();
    const semIdentificacao = { ...CONVOCADO, nome: undefined, cpfMascarado: undefined };
    await tela.responder(ROTA_DOS_CONVOCADOS, lista('resumo-1', semIdentificacao));
    await responderVinculos();

    expect(tela.texto()).toContain('Sua conta não vê o nome nem o CPF dos convocados.');
    expect(tela.host.querySelector('td[data-label="Nome"]')).toBeNull();
  });

  it('mantém dados e foco durante nova verificação e informa a falha', async () => {
    await abrir();
    document.body.append(tela.host);
    await abrirOCurso();
    await tela.responder(ROTA_DOS_CONVOCADOS, lista('resumo-1'));
    await tela.responder(`${ROTA_DOS_CONVOCADOS}/vinculo-ativo`, {
      resumoDaProposta: 'resumo-1',
      convocados: [
        {
          numeroInscricao: '2027-000101',
          vinculoAtivo: { codigo: 'PENDENTE', rotulo: 'Ainda não verificado' },
        },
      ],
    });
    const botao = [...tela.host.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Consultar vínculos novamente'),
    );
    botao?.focus();
    botao?.click();
    await tela.propagar();
    expect(document.activeElement).toBe(botao);
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(tela.texto()).toContain('Ainda não verificado');
    await tela.responder(`${ROTA_DOS_CONVOCADOS}/vinculo-ativo`, {}, 500);
    expect(tela.texto()).toContain('Ainda não verificado');
    expect(tela.texto()).toContain('Não foi possível carregar as situações de vínculo.');
    tela.host.remove();
  });

  it('com a lista diferente dos totais, lê os totais de novo e não a mostra', async () => {
    await abrir();
    await abrirOCurso();
    await tela.responder(ROTA_DOS_CONVOCADOS, lista('resumo-2'));

    expect(tela.texto()).not.toContain('2027-000101');
    expect(tela.texto()).toContain('A lista de convocados mudou.');

    await tela.responder(ROTA_DA_PROPOSTA, { ...PROPOSTA, resumoDaProposta: 'resumo-2' });
    await tela.responder(ROTA_DOS_CONVOCADOS, lista('resumo-2'));
    await responderVinculos('resumo-2');

    expect(tela.texto()).toContain('2027-000101');
  });

  it('com os totais sendo lidos quando a lista diverge, pede os totais outra vez', async () => {
    await abrir();
    await abrirOCurso();
    tela.host.querySelector('form')?.dispatchEvent(new Event('submit'));
    await tela.propagar();
    const emAndamento = tela.api.expectOne((pedido) => pedido.url === ROTA_DA_PROPOSTA);

    await tela.responder(ROTA_DOS_CONVOCADOS, lista('resumo-2'));

    expect(emAndamento.cancelled).toBe(true);
    await tela.responder(ROTA_DA_PROPOSTA, { ...PROPOSTA, resumoDaProposta: 'resumo-2' });
    await tela.responder(ROTA_DOS_CONVOCADOS, lista('resumo-2'));
    await responderVinculos('resumo-2');
    expect(tela.texto()).toContain('2027-000101');
  });

  it('fechar a lista tira as pessoas da tela e devolve o foco ao curso', async () => {
    await abrir();
    document.body.append(tela.host);
    await abrirOCurso();
    await tela.responder(ROTA_DOS_CONVOCADOS, lista('resumo-1'));
    await responderVinculos();

    const fechar = [...tela.host.querySelectorAll('button')].find(
      (botao) => botao.textContent?.trim() === 'Fechar a lista',
    );
    fechar?.click();
    await tela.propagar();

    expect(document.activeElement).toBe(botaoDeConferir());
    tela.host.remove();
    expect(tela.texto()).not.toContain('Helena de Teste');
    expect(botaoDeConferir()?.getAttribute('aria-expanded')).toBe('false');
  });

  it('sem a permissão de consultar convocações, não oferece a lista', async () => {
    await abrir([]);

    expect(botaoDeConferir()).toBeNull();
    expect(tela.texto()).toContain('Sua conta não vê a lista de convocados.');
  });
  it('mostra na própria tela a recusa de permissão, sem levar ao acesso negado', async () => {
    await abrir();
    await abrirOCurso();
    await tela.responder(ROTA_DOS_CONVOCADOS, {}, 403);

    expect(tela.navegar).not.toHaveBeenCalled();
    expect(tela.texto()).toContain('Você não tem acesso a esta consulta');
  });
});
