/** Six guitar strings in their real order and relative thickness. They shake while `ringing`. */
const WIDTHS = [7, 5.5, 4.5, 3.5, 2.5, 2];

export const Strings = ({ ringing = false }: { ringing?: boolean }) => (
  <div className="strings" aria-hidden="true">
    {WIDTHS.map((width, i) => (
      <i
        key={width}
        className={`${i < 4 ? 'wound' : 'plain'}${ringing ? ' ring' : ''}`}
        style={{ top: `${i * 20}%`, height: width, animationDelay: `${i * 45}ms` }}
      />
    ))}
  </div>
);
