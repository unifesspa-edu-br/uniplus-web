import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_COM_GRUPO_DA_FAMILIA,
  FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS,
  FORMULARIO_COM_TERMO_DE_VERACIDADE,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  itemDasRegras,
  grupoDasRegras,
} from './formularios-de-exemplo.testing';

function formulario(tipo: string, obrigatorio: boolean) {
  const campo = campoApresentado('CAMPO', 'Campo', tipo, {
    valoresSelecionaveis: [{ codigo: 'A', descricao: 'Alternativa', ordem: 0 }],
  });
  const regra = itemDasRegras('CAMPO', {
    obrigatoriedade: { tipo: obrigatorio ? 'SEMPRE' : 'NUNCA' },
  });
  return {
    ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
    coleta: { itens: [campo], grupos: [] },
    regras: { paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [regra] }] },
  };
}

function conferirLegenda(grupo: Element, obrigatorio: boolean, rotulo = 'Campo'): void {
  const legenda = grupo.querySelector('legend') as HTMLElement;
  const anuncio = legenda.querySelector('.sr-only');
  expect(anuncio?.textContent ?? null).toBe(obrigatorio ? ' (obrigatório)' : null);
  expect(legenda.classList.contains('is-required')).toBe(obrigatorio);
  const visivel = legenda.cloneNode(true) as HTMLElement;
  visivel.querySelector('.sr-only')?.remove();
  expect(visivel.textContent?.trim()).toBe(rotulo);
}

function formularioComGrupo(minimo: number) {
  const base = FORMULARIO_COM_GRUPO_DA_FAMILIA;
  const grupo = base.coleta.grupos[0];
  const ocorrencias = { ...grupo.ocorrencias, minimo };
  const regra = grupoDasRegras('FAMILIA', [itemDasRegras('RENDA')], {
    ocorrencias,
    regras: { obrigatoriedade: { tipo: minimo ? 'SEMPRE' : 'NUNCA' } },
  });
  return {
    ...base,
    regras: { paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, grupos: [regra] }] },
    coleta: { ...base.coleta, grupos: [{ ...grupo, ocorrencias }] },
  };
}

function formularioComCamposDaFamilia() {
  const base = FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS;
  const itens = [
    itemDasRegras('RENDA', { obrigatoriedade: { tipo: 'SEMPRE' } }),
    itemDasRegras('PROFISSAO', { obrigatoriedade: { tipo: 'NUNCA' } }),
  ];
  const regras = {
    paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, grupos: [grupoDasRegras('FAMILIA', itens)] }],
  };
  return { ...base, regras };
}

function conferirCampoDaPessoa(pessoa: HTMLElement, codigo: string, obrigatorio: boolean): void {
  const campo = pessoa.querySelector(`[data-campo$=".${codigo}"] input`) as HTMLInputElement;
  expect(campo.hasAttribute('required')).toBe(obrigatorio);
  expect(campo.getAttribute('aria-required')).toBe(obrigatorio ? 'true' : null);
}

describe('Obrigatoriedade anunciada nos grupos', () => {
  let cenario: CenarioDoFormularioDoCandidato;
  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  it.each(['ESCOLHA_UNICA', 'SIM_OU_NAO', 'ESCOLHA_MULTIPLA'])(
    'anuncia %s apenas quando obrigatório',
    (tipo) => {
      for (const obrigatorio of [true, false]) {
        const tela = cenario.montar(formulario(tipo, obrigatorio));
        const grupo = tela.querySelector('[data-campo="CAMPO"] fieldset') as HTMLElement;
        conferirLegenda(grupo, obrigatorio);
        expect(grupo.getAttribute('role')).toBe(tipo === 'ESCOLHA_MULTIPLA' ? null : 'radiogroup');
        expect(grupo.getAttribute('aria-required')).toBe(
          tipo !== 'ESCOLHA_MULTIPLA' && obrigatorio ? 'true' : null,
        );
        cenario.fixture.destroy();
      }
    },
  );

  it('anuncia a legenda e o CEP apenas no endereço obrigatório', () => {
    for (const obrigatorio of [true, false]) {
      const tela = cenario.montar(formulario('ENDERECO', obrigatorio));
      const grupo = tela.querySelector('ui-endereco-geo fieldset') as HTMLElement;
      const cep = grupo.querySelector('input[autocomplete="postal-code"]') as HTMLInputElement;
      conferirLegenda(grupo, obrigatorio);
      expect(cep.hasAttribute('required')).toBe(obrigatorio);
      expect(cep.getAttribute('aria-required')).toBe(obrigatorio ? 'true' : null);
      cenario.fixture.destroy();
    }
  });

  it('anuncia o mínimo de ocorrências na legenda somente quando exigido', () => {
    for (const minimo of [1, 0]) {
      const tela = cenario.montar(formularioComGrupo(minimo));
      const grupo = tela.querySelector('insc-grupo-do-candidato') as HTMLElement;
      conferirLegenda(grupo, minimo > 0, 'Integrante');
      cenario.fixture.destroy();
    }
  });

  it('anuncia apenas o campo obrigatório de uma pessoa da família', () => {
    const tela = cenario.montar(formularioComCamposDaFamilia());
    cenario.clicar(cenario.botao('Acrescentar'));
    const pessoa = tela.querySelector('.formulario-candidato__ocorrencia') as HTMLElement;
    conferirCampoDaPessoa(pessoa, 'RENDA', true);
    conferirCampoDaPessoa(pessoa, 'PROFISSAO', false);
  });

  it('mantém a obrigatoriedade no nome acessível do aceite', () => {
    const tela = cenario.montar(FORMULARIO_COM_TERMO_DE_VERACIDADE);
    const caixa = tela.querySelector(
      '[data-campo="Inscricao:VERACIDADE"] input',
    ) as HTMLInputElement;
    expect(caixa.closest('label')?.textContent?.trim()).toBe('Li e aceito (obrigatório)');
  });
});
