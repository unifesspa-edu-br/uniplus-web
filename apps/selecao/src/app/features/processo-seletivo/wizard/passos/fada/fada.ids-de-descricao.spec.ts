import { OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import { apresentacaoDoCampo, conteudoInicial } from '@uniplus/shared-inscricao/formulario';
import { describe, expect, it } from 'vitest';

import { comInscricao, item } from '../formulario/formulario-de-inscricao.testing';
import { FASE_INSCRICAO } from '../formulario/formulario-gravado.testing';
import { BASE_LEGAL_ID, ROTA_FADA, montarPasso } from './fada.component.testing';

type Passo = ReturnType<typeof montarPasso>;

function recusaCom(errors: readonly object[]) {
  return {
    type: 'about:blank',
    title: 'A configuração do Fator de Atenuação foi recusada.',
    status: 422,
    code: 'uniplus.selecao.validacao',
    traceId: '0af7651916cd43dd8448eb211c80319c',
    errors,
  };
}

function montarPassoPreenchido(): Passo {
  const passo = montarPasso();
  passo.store.patchObjectSection('identificacao', {
    origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
  });
  passo.store.patchObjectSection('cronograma', { fases: [FASE_INSCRICAO] });
  passo.store.patchObjectSection(
    'formulario',
    comInscricao(passo.store.draft().formulario, {
      ...conteudoInicial(),
      itens: [
        item('PEDE_O_ACRESCIMO', 1, 'DADOS_BASICOS', {
          apresentacao: apresentacaoDoCampo('Deseja solicitar o acréscimo?', 'SIM_OU_NAO'),
        }),
      ],
    }),
  );
  passo.componente.escolherAplicacao(true);
  passo.componente.escolherRegra('BONUS-MULTIPLICATIVO|1.0');
  passo.componente.alterarFator('1.2');
  passo.componente.escolherBaseLegal(BASE_LEGAL_ID);
  passo.componente.escolherDadoDeElegibilidade('PEDE_O_ACRESCIMO');
  passo.fixture.detectChanges();
  return passo;
}

async function recusarCampos(passo: Passo, campos: readonly string[]): Promise<void> {
  const gravacao = passo.componente.persistir();
  passo.controller
    .expectOne(ROTA_FADA)
    .flush(
      recusaCom(campos.map((field) => ({ field, code: 'invalido', message: 'Valor recusado.' }))),
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
  await gravacao;
  passo.fixture.detectChanges();
  passo.controller.verify();
}

function descritoPor(passo: Passo, id: string): string | null {
  const campo = (passo.fixture.nativeElement as HTMLElement).querySelector(`#${id}`);
  expect(campo).not.toBeNull();
  return campo?.getAttribute('aria-describedby') ?? null;
}

describe('FadaPassoComponent: ids que descrevem os campos', () => {
  it('não descreve a regra, o fator, o teto nem a base legal quando não há falta nem recusa', () => {
    const passo = montarPassoPreenchido();
    for (const id of ['f-fada-regra', 'f-fada-fator', 'f-fada-teto', 'f-fada-base-legal'])
      expect(descritoPor(passo, id)).toBeNull();
  });

  it('descreve cada campo recusado só pela recusa dele', async () => {
    const passo = montarPassoPreenchido();
    await recusarCampos(passo, ['regra', 'fator', 'teto', 'baseLegal']);
    expect(descritoPor(passo, 'f-fada-regra')).toBe('f-fada-regra-recusa');
    expect(descritoPor(passo, 'f-fada-fator')).toBe('f-fada-fator-recusa');
    expect(descritoPor(passo, 'f-fada-teto')).toBe('f-fada-teto-recusa');
    expect(descritoPor(passo, 'f-fada-base-legal')).toBe('f-fada-baseLegal-recusa');
  });

  it('descreve o campo da regra pela falta e depois pela recusa quando as duas existem', async () => {
    const passo = montarPassoPreenchido();
    await recusarCampos(passo, ['regra']);
    passo.store.patchObjectSection('fada', { regraCodigo: '', regraVersao: '' });
    passo.fixture.detectChanges();
    expect(descritoPor(passo, 'f-fada-regra')).toBe('f-fada-regra-falta f-fada-regra-recusa');
  });

  it('descreve quem recebe o acréscimo pela ajuda e depois pela recusa', async () => {
    const passo = montarPassoPreenchido();
    expect(descritoPor(passo, 'f-fada-elegibilidade')).toBe('f-fada-elegibilidade-ajuda');
    await recusarCampos(passo, ['dadoElegibilidadeCodigo']);
    expect(descritoPor(passo, 'f-fada-elegibilidade')).toBe(
      'f-fada-elegibilidade-ajuda f-fada-dadoElegibilidade-recusa',
    );
  });

  it('descreve quem recebe o acréscimo pela ajuda, pelo erro do dado ausente e pela recusa, nessa ordem', async () => {
    const passo = montarPassoPreenchido();
    await recusarCampos(passo, ['dadoElegibilidadeCodigo']);
    passo.store.patchObjectSection('fada', { dadoElegibilidadeCodigo: 'DADO_QUE_SAIU' });
    passo.fixture.detectChanges();
    expect(descritoPor(passo, 'f-fada-elegibilidade')).toBe(
      'f-fada-elegibilidade-ajuda f-fada-elegibilidade-erro f-fada-dadoElegibilidade-recusa',
    );
  });
});
