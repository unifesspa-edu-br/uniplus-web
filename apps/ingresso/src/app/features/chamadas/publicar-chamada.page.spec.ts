import { afterEach, describe, expect, it } from 'vitest';
import {
  CHAMADA,
  FASE_ID,
  PROCESSO_ID,
  ROTA_DAS_CHAMADAS,
  ROTA_DA_VERSAO_PUBLICADA,
  faseDoCronograma,
  montar,
  versaoPublicada,
  type Tela,
} from './chamadas.testing';
import { PublicarChamadaPage } from './publicar-chamada.page';

const ROTA_DA_PROPOSTA = `${ROTA_DAS_CHAMADAS}/proposta`;

const curso = (codigo: string, convocados: number) => ({
  curso: {
    ofertaCursoId: codigo,
    codigo,
    nome: `Curso ${codigo}`,
    grau: 'Bacharelado',
    unidadeOfertante: 'Faculdade',
    cidade: 'Marabá',
    regimeDeTurno: 'Integral',
  },
  vagasOfertadas: 40,
  vagasSemCandidato: 40 - convocados,
  convocados:
    convocados === 0
      ? []
      : [{ modalidadeCodigo: 'AC', modalidadeNome: 'Ampla concorrência', quantidade: convocados }],
});

const proposta = (numero: number) => ({
  numero,
  atoDaClassificacaoId: 'ato',
  versaoConfiguracaoId: 'versao',
  resumoDaProposta: 'resumo',
  totalDeConvocados: 30,
  cursos: [curso('MED', 30), curso('DIR', 0)],
});

const CHAMADA_CODIGO = 'uniplus.ingresso.chamada';

const recusa = (status: number, codigos: readonly string[]) => ({
  type: `https://erros.uniplus.unifesspa.edu.br/${CHAMADA_CODIGO}.${codigos[0]}`,
  title: 'Recusado',
  status,
  code: `${CHAMADA_CODIGO}.${codigos[0]}`,
  detail: `Motivo ${codigos[0]}.`,
  errors: codigos.map((codigo) => ({
    field: 'numero',
    code: `${CHAMADA_CODIGO}.${codigo}`,
    message: `Motivo ${codigo}.`,
  })),
  traceId: 't1',
});

describe('PublicarChamadaPage', () => {
  let tela: Tela<PublicarChamadaPage>;

  afterEach(() => tela.api.verify());

  const consultada = (numero: string) =>
    tela.api.expectOne(
      (pedido) => pedido.url === ROTA_DA_PROPOSTA && pedido.params.get('numero') === numero,
    );

  async function abrir(chamadas = [CHAMADA]): Promise<void> {
    tela = await montar(PublicarChamadaPage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DAS_CHAMADAS, chamadas);
  }

  async function recusar(status: number, ...codigos: string[]): Promise<void> {
    consultada('2').flush(recusa(status, codigos), {
      status,
      statusText: 'erro',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await tela.propagar();
  }

  async function pedirNumero(valor: string): Promise<void> {
    const campo = tela.host.querySelector('input');
    if (campo === null) throw new Error('não há campo do número na tela');
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    tela.host.querySelector('form')?.dispatchEvent(new Event('submit'));
    await tela.propagar();
  }

  it('sugere o número seguinte ao maior publicado e mostra os totais por curso', async () => {
    await abrir();
    consultada('2').flush(proposta(2));
    await tela.propagar();

    expect(tela.host.querySelector('input')?.value).toBe('2');
    expect(tela.texto()).toContain('Total de convocados: 30. Cursos: 2.');
    expect(tela.texto()).toContain('MED — Curso MED');
    expect(tela.texto()).toContain('AC — Ampla concorrência: 30');
    expect(tela.texto()).toContain('Nenhum convocado');
  });

  it('sem chamada publicada, sugere a primeira', async () => {
    await abrir([]);

    consultada('1').flush(proposta(1));
  });

  it('consulta outro número só quando a pessoa pede, e recusa número que não é inteiro', async () => {
    await abrir();
    consultada('2').flush(proposta(2));
    await tela.propagar();

    await pedirNumero('1.5');
    expect(tela.texto()).toContain('Informe um número inteiro a partir de 1.');
    tela.api.expectNone((pedido) => pedido.url === ROTA_DA_PROPOSTA);

    await pedirNumero('3');
    consultada('3').flush(proposta(3));
  });

  it('em outra fase, sugere o número pelas chamadas dela', async () => {
    const outraFase = '01960000-0000-7000-0000-0000000005f2';
    const fases = [
      faseDoCronograma('MATRICULA', true),
      faseDoCronograma('CONVOCACAO', true, outraFase),
    ];
    tela = await montar(PublicarChamadaPage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada(fases));
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    await tela.responder(ROTA_DA_PROPOSTA, proposta(2));

    tela.fixture.componentRef.setInput('faseChave', 'CONVOCACAO');
    await tela.propagar();
    await tela.responder(ROTA_DAS_CHAMADAS.replace(FASE_ID, outraFase), []);

    tela.api.expectOne(
      (pedido) => pedido.url.includes(outraFase) && pedido.params.get('numero') === '1',
    );
  });

  const campo = () => tela.host.querySelector('input');
  const causasNoAviso = () =>
    [...tela.host.querySelectorAll('ui-alert .field__error > span:first-child')].map((causa) =>
      causa.textContent?.trim(),
    );

  it('mostra todas as causas que impedem a chamada, na ordem da API', async () => {
    await abrir();
    await recusar(422, 'classificacao_nao_publicada', 'numero_invalido', 'formulario_sem_prazo');

    expect(causasNoAviso()).toEqual([
      'Motivo classificacao_nao_publicada.',
      'Motivo formulario_sem_prazo.',
    ]);
    expect(tela.host.querySelector('#ing-numero-erro')?.textContent).toContain(
      'Motivo numero_invalido.',
    );
    expect(tela.host.querySelector('table')).toBeNull();
  });

  it('no número já usado, marca e foca o campo e relê a lista sem trocar o número', async () => {
    await abrir();
    await recusar(409, 'numero_ja_usado');
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA, { ...CHAMADA, id: 'c2', numero: 2 }]);

    expect(campo()?.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(campo());
    expect(campo()?.value).toBe('2');
    expect(tela.texto()).toContain('A próxima chamada desta fase é a 3ª.');
    expect(tela.texto()).toContain(`${CHAMADA_CODIGO}.numero_ja_usado`);
    expect(tela.texto()).not.toContain('Não é possível preparar esta chamada');
  });

  it('mantém o formulário e a recusa quando a releitura da lista falha', async () => {
    await abrir();
    await recusar(409, 'numero_ja_usado');
    await tela.responder(ROTA_DAS_CHAMADAS, { title: 'Falhou', status: 503 }, 503);

    expect(tela.texto()).toContain('Não foi possível carregar');
    expect(tela.texto()).toContain('Motivo numero_ja_usado.');
    expect(campo()?.value).toBe('2');
  });

  it.each([403, 404])('tira o formulário quando a releitura responde %i', async (status) => {
    await abrir();
    await recusar(409, 'numero_ja_usado');
    await tela.responder(ROTA_DAS_CHAMADAS, { title: 'Recusado', status }, status);

    expect(campo()).toBeNull();
    expect(tela.host.querySelector('table')).toBeNull();
  });

  it('não marca o número que a pessoa já está digitando com a recusa do anterior', async () => {
    await abrir();
    const entrada = campo();
    if (entrada === null) throw new Error('não há campo do número na tela');
    entrada.value = '3';
    entrada.dispatchEvent(new Event('input'));

    await recusar(409, 'numero_ja_usado');
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);

    expect(entrada.getAttribute('aria-invalid')).toBeNull();
    expect(tela.texto()).not.toContain('Motivo numero_ja_usado.');
  });

  it('anuncia de novo quando o mesmo número é consultado outra vez', async () => {
    await abrir();
    consultada('2').flush(proposta(2));
    await tela.propagar();
    const regiao = tela.host.querySelector('[role="status"].sr-only');

    await pedirNumero('2');
    expect(regiao?.textContent).toBe('');
    consultada('2').flush(proposta(2));
    await tela.propagar();

    expect(regiao?.textContent).toContain('Totais da 2ª chamada');
  });

  it('anuncia os totais quando chegam, numa região que já estava na tela', async () => {
    await abrir();
    const regiao = tela.host.querySelector('[role="status"].sr-only');
    expect(regiao?.textContent).toBe('');

    consultada('2').flush(proposta(2));
    await tela.propagar();

    expect(regiao?.textContent).toBe('Totais da 2ª chamada: convocados 30, cursos 2.');
  });

  it.each([
    [503, 'Não foi possível carregar'],
    [403, 'Você não tem acesso a esta consulta'],
  ])('com %i na lista de chamadas, explica e não pede a proposta', async (status, texto) => {
    tela = await montar(PublicarChamadaPage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DAS_CHAMADAS, { title: 'Falhou', status }, status);

    expect(tela.texto()).toContain(texto);
    expect(tela.texto()).not.toContain('Carregando');
    expect(campo()).toBeNull();
  });
  it('mostra na própria tela a recusa de permissão, sem levar ao acesso negado', async () => {
    await abrir();
    consultada('2').flush({}, { status: 403, statusText: 'erro' });
    await tela.propagar();

    expect(tela.navegar).not.toHaveBeenCalled();
    expect(tela.texto()).toContain('Você não tem acesso a esta consulta');
  });
  it.each(['', '0', '1.5'])('não consulta o número %j e diz o que informar', async (valor) => {
    await abrir();
    consultada('2').flush(proposta(2));
    await tela.propagar();
    const campo = tela.host.querySelector('input');
    if (campo === null) throw new Error('não há o campo do número');
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    tela.host.querySelector('form')?.dispatchEvent(new Event('submit'));
    await tela.propagar();

    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(tela.texto()).toContain('Informe um número inteiro a partir de 1.');
    tela.api.expectNone((pedido) => pedido.url === ROTA_DA_PROPOSTA);
  });
});
