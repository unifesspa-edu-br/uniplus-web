import {
  esquemasDoDocumentoJaCarregados,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import { BLOCOS } from './blocos-da-configuracao';
import { comOutroValor, type CampoDoContrato } from './documento-de-exemplo.testing';
import {
  daConfiguracao,
  DO_LEIAUTE,
  gruposDeCampos,
  montarOsResumos,
  publicados,
  temOCampo,
} from './todos-os-resumos.testing';

/** A parte que a tela cita quando muda um campo do bloco. Os outros blocos saem pelo próprio nome. */
const PARTE_CITADA: Readonly<Record<string, string>> = {
  cronograma: 'Fases',
  motivosDeDecisao: 'Motivos de decisão',
  ordemDeRemanejamento: 'Regra do remanejamento das vagas',
};

describe('Nenhuma mudança do arquivo fica sem uma linha na tela', () => {
  let textoDaTela: ReturnType<typeof montarOsResumos>;

  beforeEach(() => {
    textoDaTela = montarOsResumos();
  });

  it.each(
    gruposDeCampos.flatMap((grupo) => [
      { ...grupo, mudanca: 'muda ou sai', inverte: false },
      { ...grupo, mudanca: 'muda ou entra', inverte: true },
    ]),
  )('mostra cada campo de $bloco que $mudanca (grupo $grupo)', ({ campos, inverte }) => {
    const semMudanca = publicados.map((documento) => textoDaTela(documento, documento));
    const mostra = (documento: DocumentoDaConfiguracao, campo: CampoDoContrato) => {
      const outro = comOutroValor(documento, campo);
      const texto = inverte ? textoDaTela(outro, documento) : textoDaTela(documento, outro);
      return !semMudanca.includes(texto);
    };
    const semLinha = campos.filter(
      (campo) => !publicados.filter(temOCampo(campo)).some((item) => mostra(item, campo)),
    );
    expect(semLinha.map(({ caminho }) => caminho.join('.'))).toEqual([]);
  });

  it('confere todos os campos editáveis do contrato', () => {
    expect(daConfiguracao.length).toBeGreaterThan(300);
    expect(gruposDeCampos.flatMap(({ campos }) => campos)).toEqual(daConfiguracao);
  });

  it.each(BLOCOS)('cita a parte quando muda um campo de %s', (bloco, nome) => {
    const campo = daConfiguracao.find(({ caminho }) => caminho[0] === bloco) as CampoDoContrato;
    const publicado = publicados.find(temOCampo(campo)) as DocumentoDaConfiguracao;
    const parte = PARTE_CITADA[bloco] ?? nome;
    expect(textoDaTela(publicado, publicado)).not.toContain(parte);
    expect(textoDaTela(publicado, comOutroValor(publicado, campo))).toContain(parte);
  });

  it('dá nome a todos os blocos do contrato', () => {
    const propriedades =
      esquemasDoDocumentoJaCarregados['DocumentoDaConfiguracao'].properties ?? {};
    const editaveis = Object.keys(propriedades).filter(
      (bloco) => !propriedades[bloco].readOnly && !DO_LEIAUTE.includes(bloco),
    );
    expect(BLOCOS.map(([bloco]) => bloco as string).sort()).toEqual(editaveis.sort());
  });
});
