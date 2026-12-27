import { Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';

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
import {
  ATO_DO_PEDIDO,
  ROTA_DOS_ARQUIVOS,
  escolherOPdf,
  preencherOAto,
  simularOArmazenamento,
} from './ato-da-chamada.testing';
import { AvisosDaPublicacao } from './avisos-da-publicacao';
import { PublicarChamadaPage } from './publicar-chamada.page';

const ROTA_DA_PROPOSTA = `${ROTA_DAS_CHAMADAS}/proposta`;

const PROPOSTA = {
  numero: 2,
  atoDaClassificacaoId: 'ato',
  versaoConfiguracaoId: 'versao',
  resumoDaProposta: 'resumo-1',
  totalDeConvocados: 30,
  cursos: [],
};

const PUBLICADA = { ...CHAMADA, id: 'chamada-2', numero: 2, versaoConfiguracaoId: 'versao' };

const recusa = (status: number, codigo: string, detail: string) => ({
  type: `https://erros.uniplus.unifesspa.edu.br/uniplus.ingresso.chamada.${codigo}`,
  title: 'Recusado',
  status,
  code: `uniplus.ingresso.chamada.${codigo}`,
  detail,
  traceId: 't1',
});

/** O que publicar exige, na ordem em que a API confere, com o nome que a tela mostra. */
const EXIGIDAS = [
  { codigo: 'ingresso:chamadas:publicar', nome: 'Publicar chamadas' },
  { codigo: 'ingresso:chamadas:consultar', nome: 'Consultar chamadas' },
  { codigo: 'selecao:documentos-da-fase:publicar', nome: 'Publicar documentos da fase' },
  { codigo: 'ingresso:convocacoes:consultar', nome: 'Consultar convocados' },
  {
    codigo: 'ingresso:dados-identificadores:consultar',
    nome: 'Consultar nome e CPF mascarado dos convocados',
  },
  { codigo: 'ingresso:dados-sensiveis:consultar', nome: 'Consultar pedido do FADA dos convocados' },
];
const AS_DE_QUEM_PUBLICA = EXIGIDAS.map(({ codigo }) => codigo);

describe('a publicação da chamada', () => {
  let tela: Tela<PublicarChamadaPage>;
  let navegar: MockInstance<Router['navigate']>;

  afterEach(() => tela.api.verify());

  async function abrir(permissoes = AS_DE_QUEM_PUBLICA): Promise<void> {
    conceder(...permissoes);
    simularOArmazenamento();
    tela = await montar(PublicarChamadaPage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    await tela.responder(ROTA_DA_PROPOSTA, PROPOSTA);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  }

  const campos = () => tela.host.querySelectorAll<HTMLInputElement>('input[type=datetime-local]');

  async function preencherOPeriodo(): Promise<void> {
    ['2027-01-29T08:00', '2027-02-02T18:00'].forEach((valor, indice) => {
      campos()[indice].value = valor;
      campos()[indice].dispatchEvent(new Event('input'));
    });
    await tela.propagar();
  }

  async function preencherTudo(): Promise<void> {
    await preencherOPeriodo();
    await preencherOAto(tela);
  }

  const botao = (texto: string) =>
    [...tela.host.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);

  const nomesQueFaltam = () =>
    [...tela.host.querySelectorAll('ui-alert')]
      .filter((aviso) => aviso.textContent?.includes('Falta acesso para publicar'))
      .flatMap((aviso) => [...aviso.querySelectorAll('li')])
      .map((item) => item.textContent?.trim());

  async function clicar(texto: string): Promise<void> {
    const alvo = botao(texto);
    if (!alvo) throw new Error(`não há o botão ${texto}`);
    if (alvo.type === 'submit') {
      alvo.closest('form')?.dispatchEvent(new Event('submit'));
    } else alvo.click();
    await tela.propagar();
  }

  const publicacaoEnviada = () =>
    tela.api.expectOne((r) => r.url === ROTA_DAS_CHAMADAS && r.method === 'POST');

  async function conferirEConfirmar(): Promise<void> {
    await clicar('Publicar chamada');
    await clicar('Confirmar a publicação');
  }

  it('confirma quantidade e período em Belém antes de publicar, e abre a chamada', async () => {
    await abrir();
    await preencherTudo();
    await clicar('Publicar chamada');

    expect(tela.texto()).toContain('2ª chamada, com 30 convocados.');
    expect(tela.texto()).toContain('29/01/2027');
    expect(tela.texto()).toContain('horário de Belém');
    expect(tela.texto()).toContain('assinado por Marina Teste');
    expect(tela.texto()).toContain('Documento principal: edital.pdf');
    tela.api.expectNone((r) => r.method === 'POST');

    await clicar('Confirmar a publicação');
    const envio = publicacaoEnviada();
    expect(envio.request.body).toEqual({
      numero: 2,
      inicioDoEnvio: '2027-01-29T08:00:00-03:00',
      fimDoEnvio: '2027-02-02T18:00:00-03:00',
      resumoDaProposta: 'resumo-1',
      ato: ATO_DO_PEDIDO,
    });
    expect(envio.request.headers.get('Idempotency-Key')).toBeTruthy();
    const analise = { etapaId: null, rotulo: 'Análise documental' };
    const avisos = { analisesSemBancaPrevista: [analise], analisesSemBancaPronta: [] };
    const gravada = { ...PUBLICADA, avisosSobreAsBancas: avisos };
    envio.flush(gravada, { status: 201, statusText: 'Created' });
    await tela.propagar();

    expect(navegar).toHaveBeenCalledWith(['..', 'chamada-2'], expect.anything());
    expect(TestBed.inject(AvisosDaPublicacao).daChamada('chamada-2')).toEqual(avisos);
  });

  it('faltando outra permissão, mostra a frase da API e mantém o período', async () => {
    const frase = 'Para publicar a chamada falta a permissão «Consultar dados sensíveis».';
    await abrir();
    await preencherTudo();
    await conferirEConfirmar();
    publicacaoEnviada().flush(recusa(403, 'sem_permissao_para_publicar', frase), {
      status: 403,
      statusText: 'Forbidden',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await tela.propagar();

    expect(tela.texto()).toContain(frase);
    expect(
      [...tela.host.querySelectorAll('ui-alert')].filter((aviso) =>
        aviso.textContent?.includes('A chamada não foi publicada'),
      ),
    ).toHaveLength(1);
    expect(campos()[0].value).toBe('2027-01-29T08:00');
    expect(campos()[0].disabled).toBe(false);
    expect(tela.navegar).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('com a lista mudada, não publica, lê os totais de novo e usa outra chave', async () => {
    await abrir();
    await preencherTudo();
    await conferirEConfirmar();
    const primeiro = publicacaoEnviada();
    primeiro.flush(recusa(409, 'proposta_mudou', 'A lista mudou desde a conferência.'), {
      status: 409,
      statusText: 'Conflict',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await tela.propagar();

    expect(tela.texto()).toContain('A chamada não foi publicada');
    expect(tela.texto()).toContain('A lista mudou desde a conferência.');
    expect(tela.texto()).not.toContain('com 30 convocados');
    await tela.responder(ROTA_DA_PROPOSTA, { ...PROPOSTA, resumoDaProposta: 'resumo-2' });

    await conferirEConfirmar();
    const segundo = publicacaoEnviada();
    expect(segundo.request.body.resumoDaProposta).toBe('resumo-2');
    expect(segundo.request.headers.get('Idempotency-Key')).not.toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    segundo.flush(PUBLICADA, { status: 201, statusText: 'Created' });
  });

  it('sem resposta, repete o mesmo pedido com a mesma chave', async () => {
    await abrir();
    await preencherTudo();
    await conferirEConfirmar();
    const primeiro = publicacaoEnviada();
    primeiro.error(new ProgressEvent('error'));
    await tela.propagar();

    expect(campos()[0].disabled).toBe(true);
    await clicar('Repetir envio');
    const segundo = publicacaoEnviada();
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    segundo.flush(PUBLICADA, { status: 201, statusText: 'Created' });
  });

  it('repete o pedido sem resposta mesmo quando a consulta recusa o número usado', async () => {
    await abrir();
    await preencherTudo();
    await conferirEConfirmar();
    const primeiro = publicacaoEnviada();
    primeiro.error(new ProgressEvent('error'));
    await tela.propagar();
    await clicar('Cancelar');
    const repeticoes = [...tela.host.querySelectorAll('button')].filter(
      (botao) => botao.textContent?.trim() === 'Repetir a publicação',
    );
    expect(repeticoes).toHaveLength(1);
    expect(botao('Publicar chamada')).toBeUndefined();
    await clicar('Ver os totais');
    const usado = recusa(409, 'numero_ja_usado', 'O número 2 já foi usado nesta fase.');
    tela.api
      .expectOne((r) => r.url === ROTA_DA_PROPOSTA)
      .flush(usado, {
        status: 409,
        statusText: 'Conflict',
        headers: { 'Content-Type': 'application/problem+json' },
      });
    await tela.propagar();
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    expect(tela.host.querySelector('ing-periodo-do-envio')).toBeNull();
    expect(botao('Repetir a publicação')).toBeDefined();
    await clicar('Repetir a publicação');
    await clicar('Repetir envio');
    const segundo = publicacaoEnviada();
    expect(segundo.request.url).toBe(primeiro.request.url);
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    segundo.flush(PUBLICADA, { status: 201, statusText: 'Created' });
    await tela.propagar();
    expect(botao('Repetir a publicação')).toBeUndefined();
    expect(navegar).toHaveBeenCalledWith(['..', 'chamada-2'], expect.anything());
  });

  it('devolve o foco à consulta quando a repetição recebe recusa definitiva', async () => {
    await abrir();
    await preencherTudo();
    await conferirEConfirmar();
    publicacaoEnviada().error(new ProgressEvent('error'));
    await tela.propagar();
    await clicar('Cancelar');
    botao('Repetir a publicação')?.focus();
    await clicar('Repetir a publicação');
    await clicar('Repetir envio');
    publicacaoEnviada().flush(recusa(403, 'sem_permissao_para_publicar', 'Acesso recusado.'), {
      status: 403,
      statusText: 'Forbidden',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await tela.propagar();
    expect(botao('Repetir a publicação')).toBeUndefined();
    expect(document.activeElement).toBe(tela.host.querySelector('#ing-numero'));
  });

  it('com o número já usado, fecha a confirmação e marca o campo do número', async () => {
    await abrir();
    await preencherTudo();
    await conferirEConfirmar();
    const usado = recusa(409, 'numero_ja_usado', 'O número 2 já foi usado nesta fase.');
    const resposta = {
      status: 409,
      statusText: 'Conflict',
      headers: { 'Content-Type': 'application/problem+json' },
    };
    publicacaoEnviada().flush(usado, resposta);
    await tela.propagar();

    tela.api.expectOne((r) => r.url === ROTA_DA_PROPOSTA).flush(usado, resposta);
    await tela.propagar();
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    expect(tela.host.querySelector('#ing-numero-erro')?.textContent).toContain('já foi usado');
  });

  it('sem os dados e o arquivo do ato, avisa o que falta e não abre a confirmação', async () => {
    await abrir();
    await preencherOPeriodo();
    await clicar('Publicar chamada');

    expect(tela.texto()).toContain('Informe a data do ato.');
    expect(tela.texto()).toContain('Informe quem assina');
    expect(tela.texto()).toContain('Envie o documento principal, em PDF.');
    expect(tela.texto()).not.toContain('com 30 convocados');
  });

  it('marca o campo do ato que a API recusou', async () => {
    const frase = 'O nome de quem assina não pode ficar em branco.';
    await abrir();
    await preencherTudo();
    await conferirEConfirmar();
    const corpo = {
      ...recusa(422, 'ato_recusado', frase),
      errors: [{ field: 'ato.assinante', code: 'uniplus.selecao.ato.assinante', message: frase }],
    };
    publicacaoEnviada().flush(corpo, {
      status: 422,
      statusText: 'Unprocessable Content',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await tela.propagar();

    expect(tela.host.querySelector('#ing-ato-assinante-erro')?.textContent).toContain(frase);
    expect(
      [...tela.host.querySelectorAll('ui-alert')].some((aviso) =>
        aviso.textContent?.includes(frase),
      ),
    ).toBe(true);
  });

  it('com o envio recusado na unidade da fase, diz o que conferir e fica na tela', async () => {
    await abrir();
    await escolherOPdf(tela);
    tela.api
      .expectOne((r) => r.url === ROTA_DOS_ARQUIVOS)
      .flush(recusa(404, 'nao_encontrado', 'Processo seletivo não encontrado.'), {
        status: 404,
        statusText: 'Not Found',
        headers: { 'Content-Type': 'application/problem+json' },
      });
    await tela.propagar();

    expect(tela.texto()).toContain('Confira se a sua conta tem a permissão');
    expect(tela.texto()).not.toContain('não encontrado');
    expect(tela.navegar).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });

  it.each(EXIGIDAS)('sem «$nome», diz o que falta e não oferece a publicação', async (falta) => {
    await abrir(AS_DE_QUEM_PUBLICA.filter((codigo) => codigo !== falta.codigo));

    expect(nomesQueFaltam()).toEqual([falta.nome]);
    expect(tela.host.querySelector('input[type=file]')).toBeNull();
    expect(tela.host.querySelector('ing-confirmar-publicacao-dialog')).toBeNull();
    expect(botao('Publicar chamada')).toBeUndefined();
  });

  it('faltando várias, diz todas no mesmo aviso e mantém os totais', async () => {
    await abrir(['ingresso:chamadas:consultar']);

    const semAConsulta = EXIGIDAS.filter(({ nome }) => nome !== 'Consultar chamadas');
    expect(nomesQueFaltam()).toEqual(semAConsulta.map(({ nome }) => nome));
    expect(tela.host.querySelector('ing-totais-da-proposta')).not.toBeNull();
  });
});
