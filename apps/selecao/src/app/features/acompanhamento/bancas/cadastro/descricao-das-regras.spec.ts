import { ConsequenciaDoDescumprimentoCodigo } from '@uniplus/shared-data/selecao';

import { bancaDaEtapaDoServidor } from '../../../processo-seletivo/wizard/shared/bancas-do-servidor.testing';
import {
  modalidadesPublicadas,
  regrasDoEdital,
  type BancaDoEdital,
  type ModalidadesPublicadas,
} from './descricao-das-regras';

const MODALIDADES: ModalidadesPublicadas = {
  codigos: ['AC', 'LB_PPI', 'LB_Q'],
  nomes: new Map([
    ['AC', 'Ampla concorrência'],
    ['LB_PPI', 'Renda, pretos, pardos e indígenas'],
    ['LB_Q', 'Renda, quilombolas'],
  ]),
};

type RegraDaBanca = NonNullable<BancaDoEdital['regraDeDeliberacao']>;

function regra(termo: string, parcial: Partial<BancaDoEdital> = {}) {
  const regras = regrasDoEdital(bancaDaEtapaDoServidor(parcial), MODALIDADES);
  return regras.find((candidata) => candidata.termo === termo);
}

describe('regrasDoEdital', () => {
  it('lista as modalidades atendidas quando a banca cita mais de uma', () => {
    expect(regra('Modalidades atendidas')).toEqual({
      termo: 'Modalidades atendidas',
      texto: 'Somente 2 modalidades',
      itens: ['AC — Ampla concorrência', 'LB_PPI — Renda, pretos, pardos e indígenas'],
    });
  });

  it('diz que todas passam quando a banca não cita modalidade', () => {
    const passa = regra('Modalidades atendidas', { modalidadesDaConvocacao: null });
    expect(passa).toEqual({ termo: 'Modalidades atendidas', texto: 'Todas' });
  });

  it('descreve a composição e a forma de decidir declaradas', () => {
    expect(regra('Composição e forma de decidir')?.texto).toBe(
      'De 3 a 7 titulares, 2 suplentes; Ato individual',
    );
  });

  it('diz que a banca não tem regra de deliberação quando o edital não declara', () => {
    const composicao = regra('Composição e forma de decidir', { regraDeDeliberacao: null });
    expect(composicao?.texto).toBe('Sem regra de deliberação declarada');
  });

  it.each([
    [true, 'Permite designar vice-presidente'],
    [false, 'Não permite designar vice-presidente'],
    [undefined, undefined],
  ])('diz o que o edital declara sobre a vice-presidência: %s', (temVicePresidente, texto) => {
    const { regraDeDeliberacao } = bancaDaEtapaDoServidor({});
    const declarada = { ...(regraDeDeliberacao as RegraDaBanca), temVicePresidente };

    expect(regra('Vice-presidência', { regraDeDeliberacao: declarada })?.texto).toBe(texto);
  });

  it('só fala de ausência e de recurso quando o edital declara', () => {
    const semNada = { impedeQuemAvaliouDeJulgarORecurso: null, consequenciaDaAusencia: null };
    expect(
      regra('Recurso', { ...semNada, encerraRecursoNaPrimeiraInstancia: false }),
    ).toBeUndefined();
    expect(regra('Consequência da ausência', semNada)).toBeUndefined();
  });

  it('diz o que o edital declara sobre o recurso e a ausência', () => {
    const declarada: Partial<BancaDoEdital> = {
      encerraRecursoNaPrimeiraInstancia: true,
      impedeQuemAvaliouDeJulgarORecurso: true,
      consequenciaDaAusencia: {
        codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
        rotulo: 'Elimina do processo',
      },
    };
    expect(regra('Recurso', declarada)?.texto).toBe(
      'O recurso se encerra na 1ª instância. Quem avaliou não julga o recurso.',
    );
    expect(regra('Consequência da ausência', declarada)?.texto).toBe('Elimina do processo');
  });
});

describe('modalidadesPublicadas', () => {
  it('junta as modalidades de todas as ofertas, sem repetir', () => {
    const oferta = (...codigos: string[]) => ({
      modalidades: codigos.map((codigo) => ({ codigo, nome: `Modalidade ${codigo}` })),
    });
    const distribuicaoVagas = [oferta('AC', 'LB_PPI'), oferta('AC')] as never;
    const { codigos, nomes } = modalidadesPublicadas({ distribuicaoVagas });
    expect(codigos).toEqual(['AC', 'LB_PPI']);
    expect(nomes.get('LB_PPI')).toBe('Modalidade LB_PPI');
  });
});
