import { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DistribuicaoDeVagas } from '../../processo-seletivo.models';
import { distribuicao as institucional, federal } from './distribuicao-de-vagas.testing';
import { abrirPasso, criarPassoDeVagas, PassoDeVagas } from './passo-de-vagas.testing';
import { regrasDoPreenchimento } from './regras-do-preenchimento.testing';
import { quantidadeSimulada, simulada } from './simulacao.testing';
import {
  ACEITA_AS_OPCOES,
  MODALIDADES,
  OFERTA,
  OFERTAS,
  OUTRA_OFERTA,
  PROCESSO_ID,
  ServicosDasVagas,
  declararUmaOpcaoJaGravada,
} from './vagas.testing';

const RESERVA = 'm-reserva';
const RESERVA_NO_CATALOGO = {
  ...MODALIDADES[0],
  id: RESERVA,
  codigo: 'LI_PPI',
  nome: 'Baixa renda PPI',
  composicaoVagas: { codigo: 'DENTRO_DA_RESERVA_LEGAL', rotulo: 'Dentro da reserva legal' },
};

describe('VagasPassoComponent — modalidade que uma oferta declara e outra calcula', () => {
  let passo: PassoDeVagas;
  let controller: HttpTestingController;
  let servicos: ServicosDasVagas;

  beforeEach(async () => {
    passo = await criarPassoDeVagas([ACEITA_AS_OPCOES]);
    declararUmaOpcaoJaGravada(passo.store);
    abrirPasso(passo, {
      ofertas: OFERTAS,
      modalidades: [RESERVA_NO_CATALOGO],
      regras: (tipo) =>
        regrasDoPreenchimento([ofertaInstitucional(), ofertaFederal()]).filter(
          (r) => r.tipo.codigo === tipo,
        ),
    });
    passo.store.processoSeletivoId.set(PROCESSO_ID);
    passo.store.patchObjectSection('vagas', { ofertas: [ofertaInstitucional(), ofertaFederal()] });
    passo.fixture.detectChanges();

    ({ controller, servicos } = passo);
  });

  afterEach(() => controller.verify());

  function ofertaInstitucional(): DistribuicaoDeVagas {
    return institucional({
      ofertaCursoId: OFERTA,
      propria: true,
      modalidades: [{ id: RESERVA, codigo: 'LI_PPI', nome: '' }],
      quadro: [{ modalidadeId: RESERVA, quantidade: '5' }],
    });
  }

  function ofertaFederal(): DistribuicaoDeVagas {
    return federal({
      ofertaCursoId: OUTRA_OFERTA,
      propria: true,
      modalidades: [{ id: RESERVA, codigo: 'LI_PPI', nome: '' }],
    });
  }

  function simularAsDuasOfertas(): void {
    servicos.estado.simulacao.set(
      new Map([
        [OFERTA, simulada(OFERTA, { quadro: [quantidadeSimulada(RESERVA, 'LI_PPI', 5)] })],
        [
          OUTRA_OFERTA,
          simulada(OUTRA_OFERTA, { quadro: [quantidadeSimulada(RESERVA, 'LI_PPI', 7)] }),
        ],
      ]),
    );
    passo.fixture.detectChanges();
  }

  function celulasCalculadas(): string[] {
    const tabela = passo.fixture.nativeElement as HTMLElement;
    return Array.from(
      tabela.querySelectorAll('tbody td.vagas-table__calculado[data-label*="LI_PPI"]'),
    ).map((celula) => celula.textContent?.trim() ?? '');
  }

  it('lista a modalidade entre as que o edital declara e entre as que a regra calcula', () => {
    const declaradas = servicos.estado.colunasDeQuantidade().map((modalidade) => modalidade.id);
    const calculadas = servicos.estado.modalidadesCalculadas().map((modalidade) => modalidade.id);

    expect(declaradas).toEqual([RESERVA]);
    expect(calculadas).toEqual([RESERVA]);
  });

  it('mostra o traço na oferta que declara e a quantidade na oferta que calcula', () => {
    simularAsDuasOfertas();

    expect(celulasCalculadas()).toEqual(['—', '7']);
  });

  it('soma na coluna calculada só a oferta que calcula', () => {
    simularAsDuasOfertas();

    expect(servicos.simulacao.totalCalculadoDe(RESERVA)).toBe(7);
    expect(servicos.simulacao.totalDeclaradoDe(RESERVA)).toBe(5);
  });

  it('confirma a quantidade calculada só da oferta que calcula', () => {
    simularAsDuasOfertas();

    const itens = passo.fixture.componentInstance.confirmacaoDeGravacao()?.itens ?? [];

    expect(itens.find((item) => item.rotulo.includes('vagas calculadas pela regra'))?.valor).toBe(
      '7',
    );
    expect(itens.find((item) => item.rotulo.includes('vagas declaradas'))?.valor).toBe('5');
  });
});
