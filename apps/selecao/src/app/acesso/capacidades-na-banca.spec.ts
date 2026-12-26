import {
  ModoDeDeliberacao,
  PapelDaBancaCodigo,
  type BancaDeAvaliacaoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import {
  CapacidadesNaBanca,
  SEM_CAPACIDADES,
  bancaComSessoes,
  bancaDeAvaliacao,
  bancaDeRecurso,
  podeAbrirSessoes,
  podeAgirNasNotasDoEnem,
  podeAnalisarDocumentos,
  podeDecidirAHomologacao,
  podeEmitirParecerDaClassificacao,
  podeEntrarNasNotasDoEnem,
  podeResolverConflitoDoInep,
  podeVotarNaBanca,
  rotaDosRecursos,
} from './capacidades-na-banca';

const BANCA_DE_AVALIACAO: BancaDeAvaliacaoDto = {
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  nome: 'Banca',
  podeConduzir: false,
  papel: PapelDaBancaCodigo.AVALIA_O_MERITO,
  modoDeDeliberacao: ModoDeDeliberacao.ATO_INDIVIDUAL,
};

const com = (campos: Partial<CapacidadesNaBanca>): CapacidadesNaBanca => ({
  ...SEM_CAPACIDADES,
  ...campos,
});

describe('regras das capacidades na banca', () => {
  it('monta o endereço dos recursos da banca', () => {
    const banca = {
      faseId: 'f',
      bancaId: 'b',
      nome: 'Banca',
      podePresidir: false,
      decididoPorUmaPessoa: false,
    };
    expect(rotaDosRecursos('p', banca)).toEqual([
      '/processo-seletivo',
      'p',
      'fases',
      'f',
      'bancas',
      'b',
      'recursos',
    ]);
  });
  it('reconhece a banca de recurso da fase, inclusive quando uma pessoa decide', () => {
    const banca = {
      faseId: 'f',
      bancaId: 'b',
      nome: 'Banca',
      podePresidir: false,
      decididoPorUmaPessoa: false,
    };
    const capacidades = com({ bancasDeRecurso: [banca] });
    expect(bancaDeRecurso(capacidades, 'f', 'b')).toEqual(banca);
    expect(bancaDeRecurso(capacidades, 'outra', 'b')).toBeNull();
    expect(bancaDeRecurso(capacidades, 'f', 'outra')).toBeNull();
    const individual = com({ bancasDeRecurso: [{ ...banca, decididoPorUmaPessoa: true }] });
    expect(bancaDeRecurso(individual, 'f', 'b')).toEqual(individual.bancasDeRecurso?.[0]);
    expect(bancaDeRecurso(com({ bancasDeRecurso: undefined }), 'f', 'b')).toBeNull();
  });
  it('só permite emitir o parecer da classificação com a capacidade concedida', () => {
    expect(podeEmitirParecerDaClassificacao(SEM_CAPACIDADES)).toBe(false);
    expect(podeEmitirParecerDaClassificacao(com({ emitirParecerDaClassificacao: true }))).toBe(
      true,
    );
  });
  it('sem nenhuma capacidade, não age nem entra nas notas do ENEM', () => {
    expect(podeAgirNasNotasDoEnem(SEM_CAPACIDADES)).toBe(false);
    expect(podeEntrarNasNotasDoEnem(SEM_CAPACIDADES)).toBe(false);
  });

  it.each(['gerarEnvioAoInep', 'importarRetornoDoInep'] as const)(
    'quem tem %s age e entra nas notas do ENEM',
    (campo) => {
      expect(podeAgirNasNotasDoEnem(com({ [campo]: true }))).toBe(true);
      expect(podeEntrarNasNotasDoEnem(com({ [campo]: true }))).toBe(true);
    },
  );

  it.each(['consultarRetornoDoInep', 'consultarEnviosDoInep'] as const)(
    'quem só tem %s entra, mas não recebe a entrada de quem age',
    (campo) => {
      expect(podeAgirNasNotasDoEnem(com({ [campo]: true }))).toBe(false);
      expect(podeEntrarNasNotasDoEnem(com({ [campo]: true }))).toBe(true);
    },
  );

  it('permite entrar somente com capacidade de resolver e falha fechada', () => {
    const capacidades = com({ resolverConflitoDoInep: true });
    expect(podeResolverConflitoDoInep(capacidades)).toBe(true);
    expect(podeResolverConflitoDoInep(SEM_CAPACIDADES)).toBe(false);
    expect(podeResolverConflitoDoInep({} as CapacidadesNaBanca)).toBe(false);
    expect(podeAgirNasNotasDoEnem(capacidades)).toBe(false);
    expect(podeEntrarNasNotasDoEnem(capacidades)).toBe(true);
  });

  it('representa a ausência de bancas e decide pela capacidade', () => {
    expect(SEM_CAPACIDADES.bancasDeHomologacao).toEqual([]);
    expect(podeDecidirAHomologacao(SEM_CAPACIDADES)).toBe(false);
    expect(podeDecidirAHomologacao(com({ decidirHomologacao: true }))).toBe(true);
  });

  it('decidir a homologação não abre as notas do ENEM', () => {
    expect(podeEntrarNasNotasDoEnem(com({ decidirHomologacao: true }))).toBe(false);
  });

  it('a análise documental exige ao menos uma banca de avaliação', () => {
    const banca = BANCA_DE_AVALIACAO;

    expect(podeAnalisarDocumentos(SEM_CAPACIDADES)).toBe(false);
    expect(podeAnalisarDocumentos(com({ bancasDeAvaliacao: [banca] }))).toBe(true);
    const queVota = { ...banca, modoDeDeliberacao: ModoDeDeliberacao.COLEGIADA_COM_VOTACAO };
    expect(podeAnalisarDocumentos(com({ bancasDeAvaliacao: [queVota] }))).toBe(false);
  });

  it('a votação exige uma banca que decide por votação', () => {
    const modoDeDeliberacao = ModoDeDeliberacao.COLEGIADA_COM_VOTACAO;
    const queVota = { ...BANCA_DE_AVALIACAO, modoDeDeliberacao };

    expect(podeVotarNaBanca(com({ bancasDeAvaliacao: [queVota] }))).toBe(true);
    expect(podeVotarNaBanca(com({ bancasDeAvaliacao: [BANCA_DE_AVALIACAO] }))).toBe(false);
  });

  it.each(['faseId', 'etapaId', 'bancaId'] as const)(
    'só reconhece a banca de avaliação quando confere %s da rota',
    (campo) => {
      const local = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
      const banca = BANCA_DE_AVALIACAO;
      const capacidades = com({ bancasDeAvaliacao: [banca] });

      expect(bancaDeAvaliacao(capacidades, local)).toEqual(banca);
      expect(bancaDeAvaliacao(capacidades, { ...local, [campo]: 'outro' })).toBeNull();
    },
  );

  it('a agenda exige ao menos uma banca com sessões, a que vota inclusive', () => {
    const banca = { faseId: 'f', etapaId: 'e', bancaId: 'b', nome: 'Banca' };
    const comSessoes = { ...banca, podeAgendar: false, podeAbrirLinks: false, encerrada: false };

    expect(podeAbrirSessoes(SEM_CAPACIDADES)).toBe(false);
    expect(podeAbrirSessoes(com({ bancasComSessoes: [comSessoes] }))).toBe(true);
  });

  it.each(['faseId', 'etapaId', 'bancaId'] as const)(
    'só reconhece a banca com sessões quando confere %s da rota',
    (campo) => {
      const local = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
      const banca = { faseId: 'f', etapaId: 'e', bancaId: 'b', nome: 'Banca' };
      const comSessoes = { ...banca, podeAgendar: true, podeAbrirLinks: false, encerrada: false };
      const capacidades = com({ bancasComSessoes: [comSessoes] });

      expect(bancaComSessoes(capacidades, local)).toEqual(comSessoes);
      expect(bancaComSessoes(capacidades, { ...local, [campo]: 'outro' })).toBeNull();
    },
  );
});
