import { Fragment, type CSSProperties } from 'react';
import type { PublicPlayer } from '@domino/protocol';
import type { MatchView } from '@domino/rules';
import { Avatar } from '../Avatar';
import { COR_EQUIPE, nomeDaEquipe } from './comum';

/**
 * O placar da barra do topo. Em duplas, "Nós × Eles" nas cores das duplas; no
 * cada-um-por-si, o avatar de cada jogador com os pontos. Quem lidera fica
 * mais aceso; o número dá um pulo curto quando muda (a `key` troca o elemento
 * e a animação recomeça).
 */
export function Placar({ view, porId, eu }: { view: MatchView; porId: Map<string, PublicPlayer>; eu: string }) {
  const comEquipes = view.equipes.some((e) => e.length > 1);
  const maior = Math.max(...view.placar);
  const lidera = (i: number) => maior > 0 && view.placar[i] === maior;
  const sentado = view.playerOrder.includes(eu);
  const rodape = (
    <span className="placar-meta">
      <span>mão {view.maoNumero}</span>
      <span>até {view.options.meta}</span>
    </span>
  );

  if (comEquipes) {
    // A minha dupla vem primeiro: "Nós × Eles" lê melhor do que na ordem do sorteio.
    const ordem = view.equipes.map((_, i) => i).sort((a, b) => Number(view.equipes[b]!.includes(eu)) - Number(view.equipes[a]!.includes(eu)));
    return (
      <div className="placar placar--duplas" role="group" aria-label="Placar">
        <div className="placar-linha">
          {ordem.map((i, pos) => {
            const rotulo = !sentado ? `Dupla ${i + 1}` : view.equipes[i]!.includes(eu) ? 'Nós' : 'Eles';
            return (
              <Fragment key={i}>
                {pos > 0 && <span className="placar-x" aria-hidden>×</span>}
                <span
                  className={`placar-lado${lidera(i) ? ' placar-lado--lider' : ''}${pos % 2 === 1 ? ' placar-lado--invertido' : ''}`}
                  style={{ '--equipe': COR_EQUIPE[i] } as CSSProperties}
                  title={nomeDaEquipe(view.equipes[i]!, porId, eu)}
                >
                  <span className="placar-rotulo">{rotulo}</span>
                  <strong key={view.placar[i]} className="placar-pontos num">{view.placar[i]}</strong>
                </span>
              </Fragment>
            );
          })}
        </div>
        {rodape}
      </div>
    );
  }

  return (
    <div className="placar placar--solo" role="group" aria-label="Placar">
      <div className="placar-linha">
        {view.equipes.map((e, i) => (
          <span
            key={i}
            className={`placar-lado${lidera(i) ? ' placar-lado--lider' : ''}${e.includes(eu) ? ' placar-lado--eu' : ''}`}
            title={nomeDaEquipe(e, porId, eu)}
          >
            <Avatar avatar={porId.get(e[0]!)?.avatar ?? { emoji: '🦊', color: 'amber' }} tamanho={22} />
            <strong key={view.placar[i]} className="placar-pontos num">{view.placar[i]}</strong>
            <span className="sr-only">{nomeDaEquipe(e, porId, eu)}</span>
          </span>
        ))}
      </div>
      {rodape}
    </div>
  );
}
