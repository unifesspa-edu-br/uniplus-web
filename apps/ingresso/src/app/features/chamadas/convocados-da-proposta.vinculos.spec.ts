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

const propostaUrl = `${ROTA_DAS_CHAMADAS}/proposta`;
const listaUrl = `${propostaUrl}/convocados`;
const vinculosUrl = `${listaUrl}/vinculo-ativo`;
const proposta = {
  numero: 2,
  atoDaClassificacaoId: 'ato',
  versaoConfiguracaoId: 'versao',
  resumoDaProposta: 'resumo',
  totalDeConvocados: 2,
  cursos: [
    {
      curso: {
        ofertaCursoId: 'curso',
        codigo: 'CUR',
        nome: 'Curso',
        grau: 'Bacharelado',
        unidadeOfertante: 'Faculdade',
        cidade: 'Marabá',
        regimeDeTurno: 'Integral',
      },
      vagasOfertadas: 2,
      vagasSemCandidato: 0,
      convocados: [{ modalidadeCodigo: 'AC', modalidadeNome: 'Ampla', quantidade: 2 }],
    },
  ],
};

describe('vínculos na conferência da proposta', () => {
  let tela: Tela<PublicarChamadaPage>;
  afterEach(() => tela.api.verify());

  async function abrir(): Promise<void> {
    conceder('ingresso:convocacoes:consultar');
    tela = await montar(PublicarChamadaPage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    await tela.responder(propostaUrl, proposta);
    tela.host.querySelector<HTMLButtonElement>('#ing-conferir-curso')?.click();
    await tela.propagar();
    await tela.responder(listaUrl, {
      resumoDaProposta: 'resumo',
      convocados: [CONVOCADO, { ...CONVOCADO, numeroInscricao: '002' }],
    });
  }

  async function responder(convocados: object[], resumo = 'resumo'): Promise<void> {
    await tela.responder(vinculosUrl, { resumoDaProposta: resumo, convocados });
  }

  it('mostra a recusa de acesso no lugar, sem o vínculo lido antes nem nova tentativa', async () => {
    await abrir();
    await responder([
      {
        numeroInscricao: CONVOCADO.numeroInscricao,
        vinculoAtivo: { codigo: 'SEM_VINCULO', rotulo: 'Sem vínculo' },
      },
    ]);
    const botao = tela.host.querySelector<HTMLButtonElement>('#ing-consultar-vinculos');
    botao?.focus();
    botao?.click();
    await tela.propagar();
    await tela.responder(
      vinculosUrl,
      { title: 'Sua conta não vê este dado.', code: 'uniplus.acesso.negado', status: 403 },
      403,
    );
    expect(tela.host.textContent).toContain('Sua conta não vê este dado.');
    expect(tela.host.textContent).not.toContain('Sem vínculo');
    expect(tela.host.textContent).not.toContain('Tentar novamente');
    expect(tela.host.querySelector('#ing-consultar-vinculos')).toBeNull();
    expect(document.activeElement).toBe(tela.host.querySelector('#ing-proposta-convocados-titulo'));
  });

  it('mostra o vínculo na inscrição correspondente e informa a ausência da outra', async () => {
    await abrir();
    await responder([
      {
        numeroInscricao: CONVOCADO.numeroInscricao,
        vinculoAtivo: { codigo: 'SEM_VINCULO', rotulo: 'Sem vínculo' },
      },
    ]);
    const linhas = [...tela.host.querySelectorAll('tbody tr')];
    expect(
      linhas.find((linha) => linha.textContent?.includes('2027-000101'))?.textContent,
    ).toContain('Sem vínculo');
    expect(linhas.find((linha) => linha.textContent?.includes('002'))?.textContent).toContain(
      'Não informado',
    );
  });

  it('avisa quando o resumo dos vínculos diverge da proposta', async () => {
    await abrir();
    await responder([], 'outro');
    expect(tela.texto()).toContain('A lista de convocados mudou.');
    await tela.responder(propostaUrl, proposta);
  });

  it('oculta a coluna quando não se aplica ou o campo está ausente', async () => {
    await abrir();
    await responder([
      { numeroInscricao: '002' },
      {
        numeroInscricao: CONVOCADO.numeroInscricao,
        vinculoAtivo: { codigo: 'NAO_SE_APLICA', rotulo: 'Não se aplica' },
      },
    ]);
    expect(tela.texto()).not.toContain('Vínculo ativo de graduação');
  });

  it('mostra a lista enquanto os vínculos carregam', async () => {
    await abrir();
    expect(tela.texto()).toContain(CONVOCADO.numeroInscricao);
    expect(tela.texto()).toContain('Carregando situações de vínculo.');
    await responder([]);
  });

  it('mostra falha na primeira leitura e permite tentar novamente', async () => {
    await abrir();
    await tela.responder(vinculosUrl, {}, 500);
    expect(tela.texto()).toContain('Não foi possível carregar as situações de vínculo.');
    [...tela.host.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Tentar novamente'))
      ?.click();
    await tela.propagar();
    await responder([]);
  });

  it('não repete a leitura dos vínculos ao fechar e reabrir o curso', async () => {
    await abrir();
    await responder([]);
    [...tela.host.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Fechar a lista'))
      ?.click();
    await tela.propagar();
    tela.host.querySelector<HTMLButtonElement>('#ing-conferir-curso')?.click();
    await tela.propagar();
    await tela.responder(listaUrl, { resumoDaProposta: 'resumo', convocados: [CONVOCADO] });
    tela.api.expectNone(vinculosUrl);
  });

  it('mantém o botão e o foco durante e após nova consulta', async () => {
    await abrir();
    await responder([
      {
        numeroInscricao: CONVOCADO.numeroInscricao,
        vinculoAtivo: { codigo: 'PENDENTE', rotulo: 'Ainda não verificado' },
      },
    ]);
    const botao = [...tela.host.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('Consultar vínculos novamente'),
    );
    expect(botao).toBeDefined();
    botao?.focus();
    botao?.click();
    await tela.propagar();
    expect(document.activeElement).toBe(botao);
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    await responder([
      {
        numeroInscricao: CONVOCADO.numeroInscricao,
        vinculoAtivo: { codigo: 'SEM_VINCULO', rotulo: 'Sem vínculo' },
      },
    ]);
    expect(tela.texto()).toContain('Consultar vínculos novamente');
    expect(document.activeElement).toBe(botao);
    expect(tela.texto()).toMatch(/Situações consultadas às \d{2}h\d{2}\./);
  });

  it('preserva a situação e a hora quando a nova consulta falha', async () => {
    await abrir();
    await responder([
      {
        numeroInscricao: CONVOCADO.numeroInscricao,
        vinculoAtivo: { codigo: 'SEM_VINCULO', rotulo: 'Sem vínculo' },
      },
    ]);
    const hora = tela.texto().match(/Situações consultadas às \d{2}h\d{2}\./)?.[0];
    const botao = tela.host.querySelector<HTMLButtonElement>('#ing-consultar-vinculos');
    botao?.click();
    await tela.propagar();
    await tela.responder(vinculosUrl, {}, 500);
    expect(tela.texto()).toContain('Sem vínculo');
    expect(tela.texto()).toContain(hora);
    expect(tela.texto()).toContain('Não foi possível carregar as situações de vínculo.');
  });

  it('leva o foco ao título quando o vínculo deixa de se aplicar', async () => {
    await abrir();
    await responder([
      {
        numeroInscricao: CONVOCADO.numeroInscricao,
        vinculoAtivo: { codigo: 'PENDENTE', rotulo: 'Ainda não verificado' },
      },
    ]);
    const botao = tela.host.querySelector<HTMLButtonElement>('#ing-consultar-vinculos');
    botao?.focus();
    botao?.click();
    await tela.propagar();
    await responder([
      {
        numeroInscricao: CONVOCADO.numeroInscricao,
        vinculoAtivo: { codigo: 'NAO_SE_APLICA', rotulo: 'Não se aplica' },
      },
    ]);
    expect(document.activeElement).toBe(tela.host.querySelector('#ing-proposta-convocados-titulo'));
    expect(tela.host.querySelector('#ing-consultar-vinculos')).toBeNull();
  });
});
