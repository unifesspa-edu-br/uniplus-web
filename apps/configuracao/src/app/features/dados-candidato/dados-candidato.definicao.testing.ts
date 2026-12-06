import { seletorDoCampo } from './seletor-do-campo.testing';
import { codigoComRotulo } from './dados-candidato.fixtures';
import {
  ClassificacaoDeProtecaoCodigo,
  HipoteseLegalTratamentoCodigo,
} from '@uniplus/shared-data/configuracao';
import { type DadoCandidatoDto } from '@uniplus/shared-data/configuracao';
import { type Pagina, problema, sucesso, urlDoDado } from './dados-candidato.testing';
import {
  comDefinicao,
  comResolucao,
  corRaca,
  origemCalculada,
  tipoSimOuNao,
} from './dados-candidato.fixtures';

export const DEFINICAO = '#cfg-dado-definicao';
export const campo = (nome: string): string => seletorDoCampo(nome, DEFINICAO);
export const derivadoBooleano: DadoCandidatoDto = {
  ...comResolucao(
    comDefinicao(corRaca, {
      dominio: tipoSimOuNao,
      valores: { fonte: null, declarados: [] },
      protecao: {
        ...corRaca.definicao.protecao,
        classificacao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.PESSOAL, 'Pessoal'),
        hipoteseLegal: codigoComRotulo(
          HipoteseLegalTratamentoCodigo.CUMPRIMENTO_OBRIGACAO_LEGAL,
          'Cumprimento de obrigação legal',
        ),
      },
    }),
    { origem: origemCalculada, binding: 'REGRA_DE_CALCULO:PERFIL' },
  ),
  codigo: 'PERFIL',
};
export const agregadoDeRenda: DadoCandidatoDto = {
  ...comResolucao(derivadoBooleano, { binding: 'RESUMO_DE_GRUPO:RENDA' }),
  codigo: 'PERFIL_FAMILIAR',
};

export const recusa = (status: number, corpo: object) =>
  problema(status, { title: 'Problema', ...corpo });

/** Conduz o envio da definição como a pessoa faz, sobre a página que o teste montou. */
export class ConducaoDaDefinicao {
  constructor(private readonly pagina: () => Pagina) {}

  readonly enviar = async (): Promise<void> => {
    const p = this.pagina();
    p.submeter(DEFINICAO);
    await p.propagar();
  };

  readonly definir = (dado: DadoCandidatoDto) =>
    this.pagina().http.expectOne(
      (r) => r.method === 'PUT' && r.url === `${urlDoDado(dado)}/definicao`,
    );

  readonly entregar = async (
    dado: DadoCandidatoDto,
    pedido = this.definir(dado),
  ): Promise<void> => {
    pedido.flush(...sucesso());
    await this.pagina().recarregarODado(dado);
  };
}
