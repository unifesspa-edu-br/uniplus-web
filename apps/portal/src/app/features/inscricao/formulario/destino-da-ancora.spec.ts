import { destinoDaAncora } from './destino-da-ancora';

const formularios = [
  { formulario: 'A', passos: ['curso', 'secao-DADOS_PESSOAIS', 'outros-dados'] },
  { formulario: 'B', passos: ['secao-REVISAO_ACEITE'] },
];

describe('destino da âncora', () => {
  it('encontra a seção pelo código e também os blocos do sistema', () => {
    expect(destinoDaAncora('ancora-secao-dados-pessoais', formularios)).toEqual({
      formulario: 'A',
      passo: 'secao-DADOS_PESSOAIS',
      enviar: false,
    });
    expect(destinoDaAncora('ancora-secao-revisao-aceite', formularios)?.formulario).toBe('B');
  });
  it.each([
    null,
    'ancora-secao-inexistente',
    'secao-dados-pessoais',
    'DADOS_PESSOAIS',
    'ancora-secao-endereco',
  ])('ignora âncora ausente, inválida ou de seção escondida: %s', (ancora) => {
    expect(destinoDaAncora(ancora, formularios)).toBeNull();
  });
  it('escolhe o primeiro formulário quando seções têm o mesmo código', () => {
    const repetidas = formularios.map((formulario) => ({
      ...formulario,
      passos: ['secao-DADOS_PESSOAIS'],
    }));
    expect(destinoDaAncora('ancora-secao-dados-pessoais', repetidas)).toEqual({
      formulario: 'A',
      passo: 'secao-DADOS_PESSOAIS',
      enviar: false,
    });
  });
  it('abre o último passo para enviar', () => {
    expect(destinoDaAncora('enviar-inscricao', formularios)).toEqual({
      formulario: 'B',
      passo: 'secao-REVISAO_ACEITE',
      enviar: true,
    });
  });
});
