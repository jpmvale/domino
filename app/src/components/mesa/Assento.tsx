import type { CSSProperties } from 'react';
import type { PublicPlayer } from '@domino/protocol';
import { Avatar } from '../Avatar';
import { IconePessoaFora, IconePessoas, IconeRobo, IconeSemConexao } from '../Icones';
import { CostasDaPedra } from '../Pedra';

export type Lugar = 'topo' | 'direita' | 'esquerda' | 'baixo';

/**
 * Um jogador sentado à mesa: avatar, apelido, quantas pedras tem e em que
 * estado está. Fica sobre a borda do feltro, no lugar que a ordem da rodada
 * lhe dá.
 *
 * Quem está na vez ganha o anel pulsando e, em volta do avatar, um arco que
 * se esvazia com o prazo (`fracao`, de 1 a 0). A dupla aparece na listra de
 * baixo, na cor dela — e o parceiro também num ícone, porque cor sozinha não
 * conta como informação.
 */
export function Assento({
  jogador, lugar, pedras, naVez, fracao, corDaEquipe, parceiro, emColuna,
}: {
  jogador: PublicPlayer | undefined;
  lugar: Lugar;
  pedras: number;
  naVez: boolean;
  /** Quanto do prazo ainda resta (1 = todo). `null` quando não há prazo correndo. */
  fracao: number | null;
  /** `null` no cada-um-por-si. */
  corDaEquipe: string | null;
  parceiro: boolean;
  /** Empilhado (avatar em cima), para as bordas laterais de um feltro largo. */
  emColuna: boolean;
}) {
  const marcas: { chave: string; texto: string; icone: React.ReactNode; tom?: string }[] = [];
  if (jogador?.connection === 'DESCONECTADO') marcas.push({ chave: 'caiu', texto: 'caiu', icone: <IconeSemConexao tamanho={13} />, tom: 'perigo' });
  if (jogador?.bot) marcas.push({ chave: 'bot', texto: 'bot', icone: <IconeRobo tamanho={13} /> });
  if (jogador?.emSegundoPlano) marcas.push({ chave: 'fora', texto: 'fora da tela', icone: <IconePessoaFora tamanho={13} />, tom: 'alerta' });
  if (parceiro) marcas.push({ chave: 'parceiro', texto: 'parceiro', icone: <IconePessoas tamanho={13} />, tom: 'equipe' });

  const estilo = {
    ...(corDaEquipe ? { '--equipe': corDaEquipe } : null),
    ...(naVez && fracao !== null ? { '--fracao': fracao.toFixed(3) } : null),
  } as CSSProperties;

  const classes = [
    'assento',
    `assento--${lugar}`,
    emColuna && 'assento--coluna',
    corDaEquipe && 'assento--equipe',
    naVez && 'assento--na-vez',
    jogador?.connection === 'DESCONECTADO' && 'assento--caiu',
  ].filter(Boolean).join(' ');

  return (
    <div className={classes} style={estilo}>
      <span className="assento-avatar">
        {jogador
          ? <Avatar avatar={jogador.avatar} tamanho={emColuna ? 36 : 28} />
          : <span className="assento-vago" aria-hidden />}
      </span>
      <span className="assento-texto">
        <span className="assento-nome truncar">{jogador?.nickname ?? 'saiu'}</span>
        <span className="assento-linha">
          <span className={`assento-pedras${pedras === 1 ? ' assento-pedras--uma' : ''}`} aria-label={`${pedras} pedras`}>
            <span className="assento-leque" aria-hidden>
              {Array.from({ length: Math.min(pedras, 7) }, (_, i) => <CostasDaPedra key={i} largura={8} />)}
            </span>
            <span className="num" aria-hidden>{pedras}</span>
          </span>
          {marcas.map((m) => (
            <span key={m.chave} className={`assento-marca${m.tom ? ` assento-marca--${m.tom}` : ''}`} title={m.texto}>
              {m.icone}
              <span className="assento-marca-texto">{m.texto}</span>
            </span>
          ))}
          {naVez && <span className="sr-only">jogando…</span>}
        </span>
      </span>
    </div>
  );
}
