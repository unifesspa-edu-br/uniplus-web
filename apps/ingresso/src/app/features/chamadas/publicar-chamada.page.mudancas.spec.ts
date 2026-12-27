import { afterEach, describe, expect, it } from 'vitest';
import {
  CHAMADA,
  PROCESSO_ID,
  ROTA_DAS_CHAMADAS,
  ROTA_DA_VERSAO_PUBLICADA,
  conceder,
  faseDoCronograma,
  montar,
  versaoPublicada,
  type Tela,
} from './chamadas.testing';
import { preencherOAto, simularOArmazenamento } from './ato-da-chamada.testing';
import { PublicarChamadaPage } from './publicar-chamada.page';

const permissoes = [
  'ingresso:chamadas:publicar',
  'ingresso:chamadas:consultar',
  'selecao:documentos-da-fase:publicar',
  'ingresso:convocacoes:consultar',
  'ingresso:dados-identificadores:consultar',
  'ingresso:dados-sensiveis:consultar',
];
const proposta = {
  numero: 2,
  atoDaClassificacaoId: 'ato',
  versaoConfiguracaoId: 'versao',
  resumoDaProposta: 'resumo',
  totalDeConvocados: 30,
  cursos: [],
};
const rotaProposta = `${ROTA_DAS_CHAMADAS}/proposta`;

describe('mudanças durante a publicação da chamada', () => {
  let tela: Tela<PublicarChamadaPage>;
  afterEach(() => tela.api.verify());

  async function abrir(): Promise<void> {
    conceder(...permissoes);
    simularOArmazenamento();
    tela = await montar(PublicarChamadaPage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(
      ROTA_DA_VERSAO_PUBLICADA,
      versaoPublicada([
        faseDoCronograma('MATRICULA', true),
        faseDoCronograma('OUTRA', true, 'outra-fase'),
      ]),
    );
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    await tela.responder(rotaProposta, proposta);
  }

  function botao(texto: string): HTMLButtonElement {
    const encontrado = [...tela.host.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === texto,
    );
    if (!encontrado) throw new Error(`Não há o botão ${texto}`);
    return encontrado;
  }

  async function clicar(texto: string): Promise<void> {
    const alvo = botao(texto);
    if (alvo.type === 'submit') alvo.closest('form')?.dispatchEvent(new Event('submit'));
    else alvo.click();
    await tela.propagar();
  }

  async function preencher(): Promise<void> {
    const campos = tela.host.querySelectorAll<HTMLInputElement>('input[type=datetime-local]');
    ['2027-01-29T08:00', '2027-02-02T18:00'].forEach((valor, indice) => {
      campos[indice].value = valor;
      campos[indice].dispatchEvent(new Event('input'));
    });
    await tela.propagar();
    await preencherOAto(tela);
  }

  it('limpa a publicação ao trocar de fase e ignora a resposta anterior', async () => {
    await abrir();
    await preencher();
    await clicar('Publicar chamada');
    await clicar('Confirmar a publicação');
    const anterior = tela.api.expectOne((r) => r.url === ROTA_DAS_CHAMADAS && r.method === 'POST');
    tela.fixture.componentRef.setInput('faseChave', 'OUTRA');
    await tela.propagar();
    const outra = ROTA_DAS_CHAMADAS.replace(/fases\/[^/]+/, 'fases/outra-fase');
    await tela.responder(outra, []);
    await tela.responder(`${outra}/proposta`, { ...proposta, numero: 1 });
    const inicio = tela.host.querySelector<HTMLInputElement>('input[type=datetime-local]');
    expect(inicio?.value).toBe('');
    if (!inicio) throw new Error('Não há o campo de início');
    inicio.value = '2027-03-01T08:00';
    inicio.dispatchEvent(new Event('input'));
    await tela.propagar();
    anterior.flush({ ...CHAMADA, id: 'publicada' }, { status: 201, statusText: 'Created' });
    await tela.propagar();
    expect(inicio.value).toBe('2027-03-01T08:00');
    expect(inicio.disabled).toBe(false);
    expect(tela.navegar).not.toHaveBeenCalled();
    expect(tela.texto()).not.toContain('Repetir a publicação');
  });

  it('impede confirmação enquanto relê os totais e conserva o período', async () => {
    await abrir();
    await preencher();
    await clicar('Ver os totais');
    const aviso = tela.texto();
    await clicar('Publicar chamada');
    const durante = tela.texto();
    const inicio = tela.host.querySelector<HTMLInputElement>('input[type=datetime-local]')?.value;
    await tela.responder(rotaProposta, proposta);
    expect(aviso).toContain('Aguarde: os totais estão sendo lidos de novo.');
    expect(durante).not.toContain('com 30 convocados');
    expect(inicio).toBe('2027-01-29T08:00');
  });

  it('acompanha a perda e a concessão de acesso enquanto a tela está aberta', async () => {
    await abrir();
    conceder(...permissoes.filter((p) => p !== 'ingresso:chamadas:publicar'));
    await tela.propagar();
    expect(tela.texto()).toContain('Falta acesso para publicar');
    expect(tela.host.querySelector('input[type=file]')).toBeNull();
    conceder(...permissoes);
    await tela.propagar();
    expect(tela.host.querySelector('input[type=file]')).not.toBeNull();
  });

  it('descarta o pedido sem resposta e sua confirmação ao trocar de fase', async () => {
    await abrir();
    await preencher();
    await clicar('Publicar chamada');
    await clicar('Confirmar a publicação');
    const envio = tela.api.expectOne((r) => r.url === ROTA_DAS_CHAMADAS && r.method === 'POST');
    envio.error(new ProgressEvent('error'));
    await tela.propagar();
    tela.fixture.componentRef.setInput('faseChave', 'OUTRA');
    await tela.propagar();
    const outra = ROTA_DAS_CHAMADAS.replace(/fases\/[^/]+/, 'fases/outra-fase');
    await tela.responder(outra, []);
    await tela.responder(`${outra}/proposta`, { ...proposta, numero: 1 });
    expect(tela.texto()).not.toContain('Repetir a publicação');
    expect(tela.texto()).not.toContain('sem confirmação');
    expect(tela.host.querySelector<HTMLInputElement>('input[type=datetime-local]')?.value).toBe('');
    expect(tela.host.querySelector<HTMLInputElement>('#ing-ato-assinante')?.value).toBe('');
  });

  it('permite repetir o pedido sem resposta durante a releitura dos totais', async () => {
    await abrir();
    await preencher();
    await clicar('Publicar chamada');
    await clicar('Confirmar a publicação');
    const primeiro = tela.api.expectOne((r) => r.url === ROTA_DAS_CHAMADAS && r.method === 'POST');
    primeiro.error(new ProgressEvent('error'));
    await tela.propagar();
    await clicar('Cancelar');
    await clicar('Ver os totais');
    await clicar('Repetir a publicação');
    await clicar('Repetir envio');
    const repetido = tela.api.expectOne((r) => r.url === ROTA_DAS_CHAMADAS && r.method === 'POST');
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    expect(repetido.request.body).toEqual(primeiro.request.body);
    repetido.flush({ ...CHAMADA, id: 'publicada' }, { status: 201, statusText: 'Created' });
    await tela.responder(rotaProposta, proposta);
  });

  it('mostra a recusa definitiva da repetição quando a proposta foi recusada', async () => {
    await abrir();
    await preencher();
    await clicar('Publicar chamada');
    await clicar('Confirmar a publicação');
    tela.api
      .expectOne((r) => r.url === ROTA_DAS_CHAMADAS && r.method === 'POST')
      .error(new ProgressEvent('error'));
    await tela.propagar();
    await clicar('Cancelar');
    await clicar('Ver os totais');
    const tipo = 'https://erros.uniplus.unifesspa.edu.br/uniplus.ingresso.chamada';
    tela.api
      .expectOne((r) => r.url === rotaProposta)
      .flush(
        {
          type: `${tipo}.numero_ja_usado`,
          title: 'Recusado',
          status: 409,
          code: 'uniplus.ingresso.chamada.numero_ja_usado',
          detail: 'O número 2 já foi usado nesta fase.',
          traceId: 't1',
        },
        {
          status: 409,
          statusText: 'Conflict',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await tela.propagar();
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    await clicar('Repetir a publicação');
    await clicar('Repetir envio');
    tela.api
      .expectOne((r) => r.url === ROTA_DAS_CHAMADAS && r.method === 'POST')
      .flush(
        {
          type: `${tipo}.sem_permissao_para_publicar`,
          title: 'Recusado',
          status: 403,
          code: 'uniplus.ingresso.chamada.sem_permissao_para_publicar',
          detail: 'Acesso recusado na unidade.',
          traceId: 't1',
          errors: [
            {
              code: 'uniplus.ingresso.chamada.sem_permissao_para_publicar',
              message: 'Acesso recusado na unidade.',
            },
            {
              field: 'ato.assinante',
              code: 'uniplus.selecao.ato.assinante',
              message: 'Confira quem assina.',
            },
          ],
        },
        {
          status: 403,
          statusText: 'Forbidden',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await tela.propagar();
    const avisos = [...tela.host.querySelectorAll('ui-alert')].filter((aviso) =>
      aviso.textContent?.includes('A chamada não foi publicada'),
    );
    expect(avisos).toHaveLength(1);
    expect(avisos[0].textContent).toContain('Acesso recusado na unidade.');
    expect(avisos[0].textContent).toContain('Confira quem assina.');
    expect(avisos[0].querySelector('[role="alert"]')?.getAttribute('aria-live')).toBe('assertive');
    expect(document.activeElement).toBe(tela.host.querySelector('#ing-numero'));
  });
});
