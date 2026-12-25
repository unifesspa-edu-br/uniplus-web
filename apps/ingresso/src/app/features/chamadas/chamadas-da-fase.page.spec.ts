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
import { ChamadasDaFasePage } from './chamadas-da-fase.page';

describe('ChamadasDaFasePage', () => {
  let tela: Tela<ChamadasDaFasePage>;

  afterEach(() => tela.api.verify());

  async function abrir(faseChave = 'MATRICULA'): Promise<void> {
    tela = await montar(ChamadasDaFasePage, { processoId: PROCESSO_ID, faseChave });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
  }

  it('lista as chamadas da fase achada pela chave, com o período em horário de Belém', async () => {
    await abrir();
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);

    expect(tela.host.querySelector('tbody a')?.textContent?.trim()).toBe('1ª chamada');
    expect(tela.texto()).toContain('PSR 2027');
    expect(tela.texto()).toContain('29/01/2027');
    expect(tela.texto()).toContain('horário de Belém');
    expect(tela.host.querySelector('td[data-label="Convocados"]')?.textContent?.trim()).toBe('40');
  });

  it.each([
    [['ingresso:chamadas:consultar'], false],
    [['ingresso:chamadas:consultar', 'ingresso:chamadas:publicar'], true],
  ])('com %j, oferece preparar a chamada: %s', async (codigos, oferece) => {
    conceder(...codigos);
    await abrir();
    await tela.responder(ROTA_DAS_CHAMADAS, []);

    expect(tela.texto().includes('Preparar chamada')).toBe(oferece);
  });

  it('diz que não há chamada publicada', async () => {
    await abrir();
    await tela.responder(ROTA_DAS_CHAMADAS, []);

    expect(tela.texto()).toContain('Nenhuma chamada publicada');
  });

  it('não pede as chamadas de uma fase que o processo não tem', async () => {
    await abrir('OUTRA');

    expect(tela.texto()).toContain('Este processo não tem esta fase organizada em chamadas');
  });

  it.each([
    [404, 'ou ela não está entre as que você acompanha'],
    [403, 'Você não tem acesso a esta consulta'],
  ])('trata o %i como resposta, sem oferecer nova tentativa', async (status, texto) => {
    await abrir();
    await tela.responder(ROTA_DAS_CHAMADAS, { title: 'Recusado', status }, status);

    expect(tela.texto()).toContain(texto);
    expect(tela.texto()).not.toContain('Tentar novamente');
  });
  it('mostra na própria tela a recusa de permissão, sem levar ao acesso negado', async () => {
    await abrir();
    await tela.responder(ROTA_DAS_CHAMADAS, {}, 403);

    expect(tela.navegar).not.toHaveBeenCalled();
    expect(tela.texto()).toContain('Você não tem acesso a esta consulta');
  });
});
