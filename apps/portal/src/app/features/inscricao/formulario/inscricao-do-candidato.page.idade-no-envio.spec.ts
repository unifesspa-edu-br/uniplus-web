import { FORMULARIO_ACADEMICO, RESPONDIDA_NOS_DOIS } from './formularios-da-inscricao.testing';
import { SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import { passarOTempo } from '@uniplus/shared-testing';
import {
  CenarioDaInscricao,
  campoDe,
  inscricao,
  RESPONDIDA,
  botao,
  botaoDeEnvio,
  indisponivel,
  CPF_DA_CONTA,
} from './inscricao-do-candidato.page.testing';
import { FORMULARIO_DE_INSCRICAO_MOCK } from './inscricao-do-candidato.testing';
import { FORMULARIO_COM_CIN } from './idade-no-envio.testing';

describe('Inscrição: idade no dia do envio', () => {
  let c: CenarioDaInscricao;
  beforeEach(() => {
    c = CenarioDaInscricao.preparar();
    c.agora = new Date('2026-12-11T02:50:00Z');
    c.servico.formularios = [FORMULARIO_COM_CIN];
  });
  afterEach(() => c.encerrar());

  /** Abre a tela com a inscrição do cenário. Na enviada, o dia gravado no envio é o que vale para a idade. */
  async function abrir(
    nascimento?: string,
    enviada = false,
    diaGravado = '2026-12-10',
  ): Promise<HTMLElement> {
    c.servico.inscricao = inscricao({
      respostas: { DOCUMENTO: 'CIN', ...(nascimento ? { DATA_NASCIMENTO: nascimento } : {}) },
      ...(enviada
        ? {
            situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
            // a idade gravada não vale: a tela só lê o dia do envio
            derivados: { IDADE_NA_DATA_DO_ENVIO: 59 },
            datasDeReferenciaDosDerivados: { IDADE_NA_DATA_DO_ENVIO: diaGravado },
          }
        : {}),
    });
    return c.abrir();
  }
  const pergunta = (t: HTMLElement) => t.querySelector('[data-campo="CIN_TEM_VALIDADE"]');
  const validade = (t: HTMLElement) => t.querySelector('[data-campo="VALIDADE_CIN"]');
  const obrigatoria = (t: HTMLElement) =>
    expect(validade(t)?.querySelector('label')?.classList).toContain('is-required');
  const anuncio = (t: HTMLElement) =>
    t.querySelector('insc-formulario-do-candidato [aria-live="polite"]')?.textContent ?? '';
  async function responder(t: HTMLElement, texto: string): Promise<void> {
    const opcao = [...(pergunta(t)?.querySelectorAll('label') ?? [])].find((e) =>
      e.textContent?.includes(texto),
    );
    await c.clicar(opcao?.querySelector('input') as HTMLElement);
  }

  async function preencherValidade(t: HTMLElement): Promise<void> {
    const data = campoDe(t, 'VALIDADE_CIN');
    data.value = '2030-12-10';
    data.dispatchEvent(new Event('input'));
    await c.atenderOFormulario();
  }

  function corpoEsperado(respostas: NonNullable<typeof RESPONDIDA.respostas>) {
    const termo = FORMULARIO_DE_INSCRICAO_MOCK.formulario.termos[0];
    return {
      respostas: { ...respostas, CPF: CPF_DA_CONTA },
      grupos: {},
      aceites: [
        {
          formularioCodigo: 'INSCRICAO',
          codigo: 'VERACIDADE',
          versaoId: termo.versaoId,
          hashVersao: termo.conteudo.hashVersao,
        },
      ],
      ofertaCursoId: 'oferta-1',
      ofertaCursoSegundaOpcaoId: null,
      ofertaCursoListaDeEsperaId: null,
    };
  }

  it('com 59 anos esconde a pergunta e exige a validade', async () => {
    const t = await abrir('1966-12-11');
    expect(pergunta(t)).toBeNull();
    obrigatoria(t);
  });
  it('com 60 anos e resposta não esconde a validade', async () => {
    const t = await abrir('1966-12-10');
    expect(pergunta(t)).not.toBeNull();
    await responder(t, 'Não');
    expect(validade(t)).toBeNull();
  });
  it('com 60 anos e resposta sim exige a validade', async () => {
    const t = await abrir('1966-12-09');
    expect(pergunta(t)).not.toBeNull();
    await responder(t, 'Sim');
    obrigatoria(t);
  });
  it.each([
    ['1966-12-11', false],
    ['1966-12-10', true],
  ])('exige a validade para envio com nascimento em %s', async (nascimento, responderSim) => {
    c.servico.inscricao = inscricao({
      ...RESPONDIDA,
      respostas: { ...RESPONDIDA.respostas, DATA_NASCIMENTO: nascimento, DOCUMENTO: 'CIN' },
    });
    const t = await c.abrir();
    if (responderSim) await responder(t, 'Sim');
    await c.irAoUltimoPasso(t);
    expect(botao(t, 'Enviar inscrição')).toBeUndefined();
    expect(c.servico.enviados).toEqual([]);
    await preencherValidade(t);
    await c.irAoUltimoPasso(t);
    expect(indisponivel(botaoDeEnvio(t))).toBe(false);
    await c.clicar(botao(t, 'Enviar inscrição'));
    expect(c.servico.enviados).toHaveLength(1);
  });

  it('ao enviar com validade pendente em outro formulário, foca o campo sem enviar', async () => {
    c.servico.formularios = [FORMULARIO_COM_CIN, FORMULARIO_ACADEMICO];
    c.servico.inscricao = inscricao({
      ...RESPONDIDA_NOS_DOIS,
      respostas: {
        ...RESPONDIDA_NOS_DOIS.respostas,
        DATA_NASCIMENTO: '1966-12-11',
        DOCUMENTO: 'CIN',
      },
    });
    const t = await c.abrir();
    await c.irAoUltimoPasso(t);
    await c.clicar(botaoDeEnvio(t));
    expect(c.servico.enviados).toEqual([]);
    expect(document.activeElement).toBe(campoDe(t, 'VALIDADE_CIN'));
    expect(t.querySelector('#inscricao-pendencias-titulo')).not.toBeNull();
  });

  it('salva e envia somente as respostas e dados esperados', async () => {
    const respostas = {
      ...RESPONDIDA.respostas,
      DATA_NASCIMENTO: '1966-12-11',
      DOCUMENTO: 'CIN',
      VALIDADE_CIN: '2030-12-10',
    };
    c.servico.inscricao = inscricao({ ...RESPONDIDA, respostas });
    const t = await c.abrir();
    await c.clicar(botao(t, 'Salvar rascunho'));
    await c.irAoUltimoPasso(t);
    await c.clicar(botao(t, 'Enviar inscrição'));
    const esperado = corpoEsperado(respostas);
    expect(c.servico.salvos).toEqual([esperado]);
    expect(c.servico.enviados).toEqual([esperado]);
  });
  it('ajusta as perguntas ao trocar o nascimento, anuncia a mudança e mantém o foco', async () => {
    const t = await abrir('1966-12-11');
    obrigatoria(t);
    const nascimento = campoDe(t, 'DATA_NASCIMENTO');
    nascimento.focus();
    nascimento.value = '1966-12-10';
    nascimento.dispatchEvent(new Event('input'));
    await c.atenderOFormulario();
    expect(pergunta(t)).not.toBeNull();
    expect(t.querySelector('.inscricao-derivados')).toBeNull();
    expect(t.textContent).not.toContain('Calculado a partir das suas respostas');
    expect(anuncio(t)).toContain('Apareceu: A sua CIN tem data de validade?');
    expect(document.activeElement).toBe(nascimento);
    nascimento.value = '1966-12-11';
    nascimento.dispatchEvent(new Event('input'));
    await c.atenderOFormulario();
    expect(pergunta(t)).toBeNull();
    obrigatoria(t);
    expect(anuncio(t)).toContain('Saiu: A sua CIN tem data de validade?');
    expect(document.activeElement).toBe(nascimento);
  });
  it('recalcula na virada do dia em Belém', async () => {
    const t = await abrir('1966-12-11');
    obrigatoria(t);
    campoDe(t, 'VALIDADE_CIN').focus();
    expect(document.activeElement).toBe(campoDe(t, 'VALIDADE_CIN'));
    c.agora = new Date('2026-12-11T03:00:00Z');
    await passarOTempo(600000);
    c.fixture.detectChanges();
    expect(pergunta(t)).not.toBeNull();
    expect(validade(t)).toBeNull();
    expect(document.activeElement).toBe(campoDe(t, 'DOCUMENTO'));
  });
  it('mostra a pergunta ao chegar ao aniversário de 29 de fevereiro', async () => {
    c.agora = new Date('2024-02-29T02:50:00Z');
    const t = await abrir('1964-02-29');
    expect(pergunta(t)).toBeNull();
    obrigatoria(t);
    c.agora = new Date('2024-02-29T03:00:00Z');
    await passarOTempo(600000);
    c.fixture.detectChanges();
    expect(pergunta(t)).not.toBeNull();
  });
  it('na correção, a idade fica no dia do envio original mesmo após o aniversário e a virada', async () => {
    // o dia gravado é 2026-12-10, antes do aniversário de 11/12: a idade é a do dia gravado, não a de hoje
    c.agora = new Date('2026-12-15T15:00:00Z');
    const t = await abrir('1966-12-11', true);
    expect(pergunta(t)).toBeNull();
    obrigatoria(t);
    c.agora = new Date('2026-12-16T15:00:00Z');
    window.dispatchEvent(new Event('focus'));
    await c.atenderOFormulario();
    expect(pergunta(t)).toBeNull();
    obrigatoria(t);
  });
  it('na correção, a idade sobe de 59 para 60 no dia do envio original', async () => {
    const t = await abrir('1966-12-11', true); // gravado em 2026-12-10: 59 anos
    obrigatoria(t);
    const nascimento = campoDe(t, 'DATA_NASCIMENTO');
    nascimento.value = '1966-12-10';
    nascimento.dispatchEvent(new Event('input'));
    await c.atenderOFormulario();
    expect(pergunta(t)).not.toBeNull(); // 60 no dia gravado: a pergunta aparece
    expect(validade(t)).toBeNull(); // sem a resposta «sim», a validade sai da tela
    expect(campoDe(t, 'DOCUMENTO').value).toBe('CIN'); // as outras respostas ficam
  });
  it('na correção, a idade cai de 60 para 59 e a validade volta a ser exigida', async () => {
    const t = await abrir('1966-12-11', true, '2026-12-11'); // aniversário no próprio dia do envio: 60
    expect(pergunta(t)).not.toBeNull();
    const nascimento = campoDe(t, 'DATA_NASCIMENTO');
    nascimento.value = '1966-12-12';
    nascimento.dispatchEvent(new Event('input'));
    await c.atenderOFormulario();
    expect(pergunta(t)).toBeNull(); // 59 no dia gravado: a pergunta sai
    obrigatoria(t); // a validade volta a ser exigida
    expect(campoDe(t, 'DOCUMENTO').value).toBe('CIN');
  });
  it('conta o aniversário no próprio dia do envio', async () => {
    const t = await abrir('1966-12-11', true, '2026-12-11');
    expect(pergunta(t)).not.toBeNull();
    expect(validade(t)).toBeNull();
  });
  it('a correção de uma enviada sem o dia gravado fica sem idade', async () => {
    c.servico.inscricao = inscricao({
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      // a idade gravada não vale sem o dia: a tela fica sem idade, como a API
      derivados: { IDADE_NA_DATA_DO_ENVIO: 59 },
      respostas: { DOCUMENTO: 'CIN', DATA_NASCIMENTO: '1966-12-11' },
    });
    const t = await c.abrir();
    expect(pergunta(t)).toBeNull();
    expect(validade(t)).toBeNull();
  });
  it('sem nascimento mantém as duas perguntas ocultas', async () => {
    const t = await abrir('1966-12-11');
    obrigatoria(t);
    const nascimento = campoDe(t, 'DATA_NASCIMENTO');
    nascimento.value = '';
    nascimento.dispatchEvent(new Event('input'));
    await c.atenderOFormulario();
    expect(pergunta(t)).toBeNull();
    expect(validade(t)).toBeNull();
  });
});
