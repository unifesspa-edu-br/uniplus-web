import { codigoComRotulo } from './dados-candidato.fixtures';
import {
  ClassificacaoDeProtecaoCodigo,
  HipoteseLegalTratamentoCodigo,
} from '@uniplus/shared-data/configuracao';
import { afterEach, describe, expect, it, beforeAll } from 'vitest';
import {
  Pagina,
  montarPagina,
  sucesso,
  urlDoDado,
  compilarPaginaUmaVez,
} from './dados-candidato.testing';
import {
  comAprovacao,
  comDefinicao,
  comProtecao,
  comValoresDeclarados,
  corRaca,
  emManutencao,
  tipoTexto,
  tipoSimOuNao,
  tipoOpcao,
  fonteCatalogo,
} from './dados-candidato.fixtures';
import { OperadorCodigo, type DadoCandidatoDto } from '@uniplus/shared-data/configuracao';
import {
  campo,
  derivadoBooleano,
  recusa,
  ConducaoDaDefinicao,
} from './dados-candidato.definicao.testing';
import { valorDeTeste } from '../../shared/contrato/valor-de-teste.testing';

const SISTEMA_COM_PROTECAO = comProtecao(
  comDefinicao({ ...corRaca, semeadoPeloSistema: true }, { dominio: tipoTexto }),
  {
    classificacao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.INTERNO, 'Interno'),
    hipoteseLegal: codigoComRotulo(
      HipoteseLegalTratamentoCodigo.INTERESSE_LEGITIMO,
      'Interesse legítimo',
    ),
  },
);
const CAUSA_DA_FASE = { field: 'pontoResolucao', code: 'fase', message: 'Fase não aceita.' };
const RECUSA_DA_FASE = recusa(422, {
  code: 'uniplus.validation_failed',
  traceId: 't',
  errors: [CAUSA_DA_FASE],
});

describe('DadosCandidatoPage — proteção de dados e tipo de dado na definição do dado', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });

  const abrir = async (dado: DadoCandidatoDto): Promise<void> => {
    p = await montarPagina([dado]);
    await p.abrirEdicao(dado);
  };
  const { enviar, definir } = new ConducaoDaDefinicao(() => p);

  describe('a aprovação da proteção de dados', () => {
    it('ao abrir, não apaga a proteção que o servidor tem, ainda que a regra do domínio hoje não a admita', async () => {
      const sistema = comProtecao(
        comDefinicao({ ...corRaca, semeadoPeloSistema: true }, { dominio: tipoTexto }),
        {
          classificacao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.INTERNO, 'Interno'),
          hipoteseLegal: codigoComRotulo(
            HipoteseLegalTratamentoCodigo.INTERESSE_LEGITIMO,
            'Interesse legítimo',
          ),
        },
      );
      await abrir(sistema);

      expect(p.editor.definicao.controls.classificacaoProtecao.value).toBe('INTERNO');
      expect(p.editor.definicao.controls.hipoteseLegal.value).toBe('INTERESSE_LEGITIMO');
    });

    it('no dado de sistema, a recusa da fase, que não está na tela, vai ao alerta', async () => {
      await abrir(SISTEMA_COM_PROTECAO);
      await enviar();

      definir(SISTEMA_COM_PROTECAO).flush(...RECUSA_DA_FASE);
      await p.propagar();

      expect(p.texto('#cfg-dado-def-recusa')).toContain(CAUSA_DA_FASE.message);
      expect(p.texto('#cfg-dado-def-recusa')).not.toContain('pontoResolucao');
    });

    it('esvazia a hipótese que a pessoa tornou incompatível ao trocar a classificação', async () => {
      const sistema = comProtecao(
        comDefinicao({ ...corRaca, semeadoPeloSistema: true }, { dominio: tipoSimOuNao }),
        {
          classificacao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.PESSOAL, 'Pessoal'),
          hipoteseLegal: codigoComRotulo(
            HipoteseLegalTratamentoCodigo.INTERESSE_LEGITIMO,
            'Interesse legítimo',
          ),
        },
      );
      await abrir(sistema);

      p.digitar(campo('classificacaoProtecao'), 'SENSIVEL');
      await p.propagar();

      expect(p.elemento<HTMLSelectElement>(campo('hipoteseLegal')).value).toBe('');
    });

    it('avisa que o dado aprovado volta a pendente ao mudar a classificação, e não ao mudar o nome', async () => {
      await abrir(comAprovacao(corRaca, 'APROVADA'));

      p.digitar('#cfg-dado-descritivo [formcontrolname="nome"]', 'Cor ou raça declarada');
      await p.propagar();
      expect(p.texto()).not.toContain('O item volta a pendente');

      p.digitar(campo('classificacaoProtecao'), 'PESSOAL');
      p.digitar(campo('hipoteseLegal'), 'EXECUCAO_POLITICAS_PUBLICAS');
      await p.propagar();
      expect(p.texto()).toContain('O item volta a pendente');
    });

    it('não avisa quando o dado já está pendente', async () => {
      await abrir(comAprovacao({ ...corRaca, semeadoPeloSistema: true }, 'PENDENTE'));

      p.digitar(campo('classificacaoProtecao'), 'PESSOAL');
      await p.propagar();

      expect(p.texto()).not.toContain('O item volta a pendente');
    });

    it('mostra a situação como texto e a classificação que a proteção de dados recomendou', async () => {
      await abrir(
        comAprovacao(
          { ...corRaca, semeadoPeloSistema: true },
          'AJUSTE_RECOMENDADO',
          'IDENTIFICADOR',
        ),
      );

      expect(p.texto()).toContain('Ajuste recomendado');
      expect(p.texto()).toContain('Classificação recomendada: Identificador');
    });
  });

  describe('trocar o tipo de dado do derivado', () => {
    const categorico: DadoCandidatoDto = {
      ...comValoresDeclarados(
        comDefinicao(derivadoBooleano, { dominio: tipoOpcao }),
        [{ codigo: 'A', descricao: null, ordem: 0, ativo: true, orientacao: null }],
        fonteCatalogo,
      ),
      regrasPadrao: [
        {
          contribui: 'A',
          quando: [
            [{ dado: 'QUILOMBOLA', operador: valorDeTeste(OperadorCodigo.IGUAL), valor: true }],
          ],
        },
      ],
    };

    it('trocar o tipo de dado limpa as marcas das contribuições e das condições', async () => {
      const comRegraIncompleta = {
        ...categorico,
        regrasPadrao: [{ contribui: 'A', quando: [] }],
      };
      await abrir(comRegraIncompleta);
      const select = p.elemento<HTMLSelectElement>('cfg-dado-regras select');
      select.value = '';
      select.dispatchEvent(new Event('change'));
      await p.acionar(p.botaoPeloTexto('Acrescentar regra', p.drawerDoDado()) as HTMLButtonElement);
      await p.acionar(p.botaoPeloTexto('Salvar regras', p.drawerDoDado()) as HTMLButtonElement);
      expect(p.texto('#cfg-dado-regra-0-erro')).not.toBe('');

      p.digitar(campo('dominio'), 'SIM_OU_NAO');
      await enviar();
      definir(categorico).flush(...sucesso());
      await p.propagar();
      p.http.expectOne(urlDoDado(categorico)).flush(
        emManutencao({
          ...comValoresDeclarados(comDefinicao(categorico, { dominio: tipoSimOuNao }), [], null),
          regrasPadrao: [{ contribui: null, quando: categorico.regrasPadrao[0].quando }],
        }),
      );
      p.pedidoDaLista().flush([categorico].map(emManutencao));
      await p.propagar();
      p.atenderPendencias();
      await p.propagar();

      expect(p.existe('#cfg-dado-regra-0-erro')).toBe(false);
      expect(p.drawerDoDado().querySelector('cfg-dado-regras [aria-invalid="true"]')).toBeNull();
    });

    it('as regras em tela só voltam a salvar quando chegam as do servidor', async () => {
      await abrir(categorico);
      p.digitar(campo('dominio'), 'SIM_OU_NAO');
      await enviar();
      definir(categorico).flush(...sucesso());
      await p.propagar();

      const salvar = p.botaoPeloTexto('Salvar regras', p.drawerDoDado()) as HTMLButtonElement;
      expect(salvar.getAttribute('aria-disabled')).toBe('true');
      salvar.click();
      p.http.expectNone(`${urlDoDado(categorico)}/regras-padrao`);

      p.http.expectOne(urlDoDado(categorico)).flush(
        emManutencao({
          ...comValoresDeclarados(comDefinicao(categorico, { dominio: tipoSimOuNao }), [], null),
          regrasPadrao: [{ contribui: null, quando: categorico.regrasPadrao[0].quando }],
        }),
      );
      p.pedidoDaLista().flush([categorico].map(emManutencao));
      await p.propagar();
      p.atenderPendencias();
      await p.propagar();

      expect(p.drawerDoDado().querySelectorAll('insc-editor-de-condicoes')).toHaveLength(1);
    });
  });
});
