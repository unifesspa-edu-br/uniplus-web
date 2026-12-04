import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  TipoRestricaoValorCodigo,
  type FormularioApresentadoDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { passarOTempo } from '@uniplus/shared-testing';
import { FORMULARIO_DE_INSCRICAO_MOCK, comFormulario } from './inscricao-do-candidato.testing';
import {
  inscricao,
  RESPONDIDA,
  botao,
  indisponivel,
  campoDe,
  CenarioDaInscricao,
} from './inscricao-do-candidato.page.testing';

type RegrasDoItem =
  FormularioApresentadoDoProcessoDto['formulario']['regras']['paginas'][number]['itens'][number]['regras'];
type RestricaoDoItem = NonNullable<RegrasDoItem['restricoes']>[number];

/** De 23h50 à meia-noite no fuso do envio. */
const ATE_O_ENVIO: RestricaoDoItem = {
  tipo: TipoRestricaoValorCodigo.FAIXA_DE_DATA,
  minimo: null,
  maximo: null,
  entradas: null,
  dados: null,
  dataMinima: null,
  dataMaxima: { ancora: 'ENVIO', data: null, anos: 0, dias: 0 },
};

const ATE_A_MEIA_NOITE_MS = 10 * 60 * 1_000;

describe('InscricaoDoCandidatoPage', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });

  afterEach(() => {
    cenario.encerrar();
  });

  /** A data de nascimento até o dia do envio, como o conjunto básico a declara. */
  const comNascimentoAteOEnvio = (): FormularioApresentadoDoProcessoDto => {
    const { regras } = FORMULARIO_DE_INSCRICAO_MOCK.formulario;
    return comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
      regras: {
        ...regras,
        paginas: regras.paginas.map((pagina) => ({
          ...pagina,
          itens: pagina.itens.map((item) =>
            item.dadoCodigo === 'DATA_NASCIMENTO'
              ? { ...item, regras: { ...item.regras, restricoes: [ATE_O_ENVIO] } }
              : item,
          ),
        })),
      },
    });
  };

  it('o limite contado do envio anda um dia quando a meia-noite do fuso do envio passa', async () => {
    cenario.agora = new Date('2026-12-12T02:50:00Z'); // 23h50 de 11/12 em Belém
    cenario.servico.formularios = [comNascimentoAteOEnvio()];
    const tela = await cenario.abrir();
    expect(campoDe(tela, 'DATA_NASCIMENTO').getAttribute('max')).toBe('2026-12-11');

    cenario.agora = new Date('2026-12-12T03:00:01Z'); // 00h00 de 12/12 em Belém
    await passarOTempo(ATE_A_MEIA_NOITE_MS);
    cenario.fixture.detectChanges();

    expect(campoDe(tela, 'DATA_NASCIMENTO').getAttribute('max')).toBe('2026-12-12');
  });

  it('a aba que volta ao primeiro plano confere o dia, mesmo com o timer atrasado', async () => {
    cenario.agora = new Date('2026-12-12T02:50:00Z');
    cenario.servico.formularios = [comNascimentoAteOEnvio()];
    const tela = await cenario.abrir();

    cenario.agora = new Date('2026-12-12T09:00:00Z');
    document.dispatchEvent(new Event('visibilitychange'));
    cenario.fixture.detectChanges();

    expect(campoDe(tela, 'DATA_NASCIMENTO').getAttribute('max')).toBe('2026-12-12');
  });

  it('a última seção não oferece concluir: a ação final é enviar a inscrição', async () => {
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    const secoes = tela.querySelectorAll<HTMLButtonElement>(
      'nav[aria-label="Seções do formulário"] button',
    );

    await cenario.clicar(secoes[secoes.length - 1]);

    expect(botao(tela, 'Concluir a seção')).toBeUndefined();
    expect(botao(tela, 'Voltar para')).toBeDefined();
    expect(botao(tela, 'Enviar inscrição')).toBeDefined();
  });

  it('mantém as ações e bloqueia o envio sem listar seções quando falta campo obrigatório', async () => {
    cenario.servico.inscricao = inscricao({ ...RESPONDIDA, respostas: {} });
    const tela = await cenario.abrir();
    const motivo = tela.querySelector('#inscricao-motivo-envio');

    expect(motivo?.textContent).toContain('Falta');
    expect(motivo?.querySelector('ul')).toBeNull();
    expect(botao(tela, 'Salvar rascunho')).toBeDefined();
    expect(indisponivel(botao(tela, 'Enviar inscrição'))).toBe(true);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(cenario.servico.enviados).toEqual([]);
  });
});
