import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import {
  ConsequenciaDoDescumprimentoCodigo,
  OperadorCodigo,
  type DadoDoCatalogoDto,
  type ModeloFormularioView,
} from '@uniplus/shared-data/configuracao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ModeloFormularioEdicaoPage } from './modelo-formulario-edicao.page';
import {
  AcoesDaTela,
  consequenciaGravada,
  type DocumentoDoModelo,
  esperarIndeferimento,
  idDoDocumento,
  laudoComIndeferimento,
  LAUDO,
  modeloComDocumentos,
  PREFIXO,
} from './modelo-formulario-edicao.page.documentos-exigidos.testing';
import {
  FASES,
  dado,
  modelo,
  montarTelaDeEdicao,
  responderCarga,
} from './modelo-formulario-edicao.page.testing';
import {
  CONSEQUENCIAS_DO_DESCUMPRIMENTO,
  DADO_OPCAO,
  FONTE_MUNICIPIOS,
} from './vocabulario-do-modelo.testing';
import { valorDeTeste } from '../../shared/contrato/valor-de-teste.testing';

const { ELIMINA_DO_PROCESSO, RETIRA_A_MODALIDADE, RETIRA_O_ACRESCIMO } =
  ConsequenciaDoDescumprimentoCodigo;
const SEM_CONSEQUENCIA = { codigo: '', rotulo: 'Sem consequência definida' };
const GESTANTE = [
  [{ dado: 'GESTANTE', operador: valorDeTeste(OperadorCodigo.IGUAL), valor: true }],
];

describe('ModeloFormularioEdicaoPage', () => {
  let fixture: ComponentFixture<ModeloFormularioEdicaoPage>;
  let controller: HttpTestingController;

  beforeEach(() => {
    ({ fixture, controller } = montarTelaDeEdicao());
  });

  afterEach(() => controller.verify());

  const acoes = (): AcoesDaTela => new AcoesDaTela(fixture, controller);

  async function carregar(
    doModelo: ModeloFormularioView = modelo,
    dadosExtras: readonly DadoDoCatalogoDto[] = [],
  ): Promise<HTMLElement> {
    responderCarga(controller, { modelo: doModelo, dadosExtras, fases: FASES, falhando: [] });
    return acoes().propagar();
  }

  it('mostra o conjunto padrão e grava a troca do tipo, o documento incluído e sem o removido', async () => {
    const tela = await carregar();
    expect(tela.textContent).toContain('Documentos exigidos (padrão)');
    expect(tela.textContent).toContain('só para processos aos quais o modelo for aplicado depois');
    await acoes().escolher(idDoDocumento(0, 'tipo'), 'ATESTADO');
    await acoes().clicar(idDoDocumento(1, 'remover'));
    await acoes().clicar(`${PREFIXO}-acrescentar`);

    const { documentosExigidos } = await acoes().gravar();

    expect(documentosExigidos).toHaveLength(2);
    const [atestado, novo] = documentosExigidos;
    expect(atestado).toMatchObject({
      tipoDocumentoCodigo: 'ATESTADO',
      quando: [[{ dado: 'ESCOLA_PUBLICA', operador: OperadorCodigo.IGUAL, valor: true }]],
    });
    expect(novo).toMatchObject({ faseCodigo: 'INSCRICAO', quando: null });
  });

  it('declara formatos próprios na exigência do modelo', async () => {
    await carregar();
    await acoes().clicar(idDoDocumento(0, 'formato-PDF'));

    const { documentosExigidos } = await acoes().gravar();

    expect(documentosExigidos[0].requisitos?.formatosPermitidos).toEqual(['PDF']);
  });

  it('marca junto da condição o dado do candidato que o modelo não coleta, antes de enviar', async () => {
    const tela = await carregar(modeloComDocumentos([{ ...LAUDO, quando: GESTANTE }]));

    const documento = tela.querySelector(`[aria-labelledby="${idDoDocumento(0, 'titulo')}"]`);
    expect(documento?.textContent).toContain('o modelo não coleta este dado do candidato');
  });

  it('mantém o mesmo campo ao editar o documento, para o foco do teclado não se perder', async () => {
    const tela = await carregar();
    const antes = tela.querySelector(`#${idDoDocumento(0, 'base-0-ref')}`) as HTMLInputElement;

    antes.value = 'Lei 14.723/2023';
    antes.dispatchEvent(new Event('change'));
    await acoes().propagar();

    expect(tela.querySelector(`#${idDoDocumento(0, 'base-0-ref')}`)).toBe(antes);
  });

  it('oferece o dado de município que a condição do documento cita', async () => {
    const municipio = [
      [{ dado: 'MUNICIPIO', operador: valorDeTeste(OperadorCodigo.ALGUM_DE), valor: ['1500000'] }],
    ];
    const extra = {
      dado: { ...dado('MUNICIPIO').dado, dominio: DADO_OPCAO, fonteValores: FONTE_MUNICIPIOS },
      operadoresAdmitidos: [{ codigo: OperadorCodigo.ALGUM_DE, rotulo: 'é um de' }],
    };

    const tela = await carregar(modeloComDocumentos([{ ...LAUDO, quando: municipio }]), [extra]);

    const documento = tela.querySelector(`[aria-labelledby="${idDoDocumento(0, 'titulo')}"]`);
    expect(documento?.textContent).not.toContain('fora do catálogo');
  });

  it('oferece as consequências da API com o rótulo dela, sem o reenvio, e a opção de nenhuma', async () => {
    await carregar();

    const opcoes = acoes().opcoesDe(idDoDocumento(0, 'consequencia'));

    expect(opcoes).toEqual([
      SEM_CONSEQUENCIA,
      ...CONSEQUENCIAS_DO_DESCUMPRIMENTO.map(({ codigo, rotulo }) => ({ codigo, rotulo })),
    ]);
  });

  it('mostra e associa a descrição da opção escolhida e a troca ao mudar a escolha', async () => {
    const tela = await carregar();
    const id = idDoDocumento(0, 'consequencia');
    await acoes().escolher(id, ConsequenciaDoDescumprimentoCodigo.SEM_EFEITO_NO_RESULTADO);
    const select = tela.querySelector<HTMLSelectElement>(`#${id}`);
    const ajuda = tela.querySelector(`#${id}-ajuda`);
    expect(ajuda?.textContent).toContain('O documento continua avaliado e validado pela banca.');
    expect(select?.getAttribute('aria-describedby')).toBe(ajuda?.id);
    await acoes().escolher(id, ELIMINA_DO_PROCESSO);
    expect(tela.querySelector(`#${id}-ajuda`)?.textContent).toContain(
      'A pessoa é retirada do processo.',
    );
    expect(select?.getAttribute('aria-describedby')).toBe(`${id}-ajuda`);
  });

  it('mostra a consequência que o modelo gravado traz', async () => {
    await carregar();

    expect(acoes().consequenciaMostrada(0)).toBe(`${ELIMINA_DO_PROCESSO}|Eliminação do processo`);
    expect(acoes().consequenciaMostrada(1)).toBe('|Sem consequência definida');
  });

  it('grava a consequência escolhida na chave do contrato', async () => {
    await carregar();
    await acoes().escolher(idDoDocumento(0, 'consequencia'), RETIRA_O_ACRESCIMO);

    const { documentosExigidos } = await acoes().gravar();

    esperarIndeferimento(documentosExigidos[0], {
      obrigatorio: true,
      consequenciaDoDescumprimento: RETIRA_O_ACRESCIMO,
    });
    expect(documentosExigidos[0].indeferimento).not.toHaveProperty('consequencia');
    expect(acoes().consequenciaMostrada(0)).toBe(`${RETIRA_O_ACRESCIMO}|Retirada do acréscimo`);
  });

  it('lê a consequência nula como "Sem consequência definida" e a grava nula', async () => {
    await carregar(modeloComDocumentos([laudoComIndeferimento(consequenciaGravada(null))]));

    expect(acoes().consequenciaMostrada(0)).toBe('|Sem consequência definida');
    const { documentosExigidos } = await acoes().gravar();

    esperarIndeferimento(documentosExigidos[0], { consequenciaDoDescumprimento: null });
  });

  it('volta a nenhuma consequência quando a pessoa escolhe "Sem consequência definida"', async () => {
    await carregar();
    await acoes().escolher(idDoDocumento(0, 'consequencia'), '');

    const { documentosExigidos } = await acoes().gravar();

    esperarIndeferimento(documentosExigidos[0], { consequenciaDoDescumprimento: null });
  });

  it('não oferece opção de reenvio de documento e grava o indeferimento só com os campos do contrato', async () => {
    const tela = await carregar();
    await acoes().clicar(`${PREFIXO}-acrescentar`);

    expect(tela.textContent).not.toContain('reenvio');
    const { documentosExigidos } = await acoes().gravar();

    expect((documentosExigidos[2] as DocumentoDoModelo).indeferimento).toEqual({
      obrigatorio: true,
      consequenciaDoDescumprimento: null,
      basesLegais: [
        { referencia: '', abrangencia: 'INTERNA_EDITAL', situacao: 'RESOLVIDO', observacao: null },
      ],
    });
  });

  it('leva ao grupo de documentos a consequência que ele trazia', async () => {
    const indeferimento = {
      consequenciaDoDescumprimento: RETIRA_A_MODALIDADE,
      basesLegais: [],
    };
    await carregar(
      modeloComDocumentos([LAUDO], [{ quantidadeMinima: 1, indeferimento, documentos: [LAUDO] }]),
    );

    const { gruposDeDocumentos } = await acoes().gravar();
    const { gruposDeDocumentos: relido } = await acoes().gravar();

    expect(gruposDeDocumentos[0].indeferimento).toEqual(indeferimento);
    expect(relido[0].indeferimento).toEqual(indeferimento);
  });
});
