import { TipoDeCampoCodigo } from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ModeloFormularioEdicaoPage } from './modelo-formulario-edicao.page';
import {
  modelo,
  montarTelaDeEdicao,
  propagarAlteracoes,
  responderCarga,
} from './modelo-formulario-edicao.page.testing';

const [nome, escola] = modelo.conteudo.itens;
const modeloComEscolha = {
  ...modelo,
  conteudo: {
    ...modelo.conteudo,
    itens: [
      nome,
      {
        ...escola,
        apresentacao: {
          ...escola.apresentacao,
          tipoDeCampo: codigoComRotulo(TipoDeCampoCodigo.ESCOLHA_UNICA, 'Escolha única'),
        },
      },
    ],
  },
};

const AVISO = 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.';

describe('ModeloFormularioEdicaoPage — tipos de restrição', () => {
  let fixture: ComponentFixture<ModeloFormularioEdicaoPage>;
  let controller: HttpTestingController;

  beforeEach(() => {
    ({ fixture, controller } = montarTelaDeEdicao());
  });

  afterEach(() => controller.verify());

  async function abrir(falhando: readonly string[] = []): Promise<HTMLElement> {
    responderCarga(controller, { falhando, modelo: modeloComEscolha });
    return propagarAlteracoes(fixture);
  }

  it('chama a restrição gravada pelo nome que a API deu ao tipo', async () => {
    const tela = await abrir();

    expect(tela.querySelector('.editor-formulario__restricao legend')?.textContent?.trim()).toBe(
      'Opções fixas (da API)',
    );
    expect(tela.querySelector('[role="alert"]')).toBeNull();
  });

  it('com a leitura recusada, avisa e chama a restrição gravada pela posição', async () => {
    const tela = await abrir(['tipos-de-restricao']);

    expect(tela.querySelector('[role="alert"]')?.textContent?.trim()).toBe(AVISO);
    expect(tela.querySelector('.editor-formulario__restricao legend')?.textContent?.trim()).toBe(
      'Restrição 1',
    );
  });
});
