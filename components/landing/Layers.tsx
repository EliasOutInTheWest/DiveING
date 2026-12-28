import { Children, cloneElement, Fragment, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import '@/components/landing/layers.css';

// Shows a drawing as a small stack: what stands still becomes one picture, every moving part a picture of its own.
// The drawings are written like normal SVG. But a browser that moves something INSIDE an SVG has to paint the SVG again
// for every single frame, and it stutters as soon as a few of them are on screen. Pictures that lie on top of each
// other are only pushed around by the graphics chip.
//
// box: the viewBox (left, top, width, height). Moving parts have a class that starts with sc-, ac- or hs-.
// One unit of the drawing is var(--k) in the CSS: "translateX(calc(-56 * var(--k)))".

type Box = [number, number, number, number];
type Props = Record<string, unknown> & { className?: string; style?: Record<string, string | number>; transform?: string; children?: ReactNode };
type El = ReactElement<Props>;
type LayersProps = { box: Box; children: ReactNode; className?: string; style?: CSSProperties };

const MOVES = /(^|\s)(sc|ac|hs)-/;
const pct = (n: number) => `${Number((n * 100).toFixed(3))}%`;
const unit = (n: string | number) => `calc(${n} * var(--k))`;

// the single parts of a drawing: components are opened until a real SVG tag comes out
function parts(node: ReactNode): El[] {
  return Children.toArray(node).flatMap((n): El[] => {
    if (!isValidElement(n)) return [];
    const el = n as El;
    if (el.type === Fragment) return parts(el.props.children);
    if (typeof el.type === 'function' && el.type !== Layers) return parts((el.type as (p: Props) => ReactNode)(el.props));
    return [el];
  });
}
const moves = (el: El): boolean => el.type === Layers || MOVES.test(el.props.className ?? '') || parts(el.props.children).some(moves);

// "translate(3 4) scale(-1 1)" and "3px 4px" of the SVG in the language of CSS
const place = (t: string) =>
  t.replace(/(translate|scale)\(([^)]*)\)/g, (_, what: string, v: string) => {
    const n = v.trim().split(/[\s,]+/);
    return what === 'scale' ? `scale(${n.join(', ')})` : `translate(${n.map(unit).join(', ')})`;
  });
function look({ transformOrigin, ...style }: Record<string, string | number> = {}): CSSProperties {
  if (!transformOrigin) return style;
  const [x, y] = String(transformOrigin).replace(/px/g, '').split(' ');
  return { ...style, transformOrigin: `calc(var(--ox) + ${x} * var(--k)) calc(var(--oy) + ${y} * var(--k))` };
}

function stack(node: ReactNode, box: Box, paint: Props): ReactNode[] {
  const out: ReactNode[] = [];
  let still: El[] = [];
  const flush = () => {
    if (still.length === 0) return;
    out.push(
      <svg key={out.length} viewBox={box.join(' ')}>
        {Object.keys(paint).length > 0 ? <g {...paint}>{still}</g> : still}
      </svg>
    );
    still = [];
  };
  parts(node).forEach((el, i) => {
    if (!moves(el)) {
      still.push(cloneElement(el, { key: i }));
      return;
    }
    flush();
    const key = out.length;
    const { className, style, transform, children, ...rest } = el.props;
    if (el.type === Layers) {
      out.push(cloneElement(el, { key }));
    } else if (el.type === 'svg') {
      const at = { left: pct((Number(rest.x) - box[0]) / box[2]), top: pct((Number(rest.y) - box[1]) / box[3]), width: pct(Number(rest.width) / box[2]) };
      out.push(
        <span key={key} className="lay-in" style={at}>
          {parts(children).map((c, k) => cloneElement(c, { key: k }))}
        </span>
      );
    } else if (el.type === 'g') {
      const inner = stack(children, box, { ...paint, ...rest });
      const placed = transform ? <span key={key} className="lay" style={{ transform: place(transform) }}>{inner}</span> : inner;
      if (className) {
        out.push(
          <span key={key} className={`lay ${className}`} style={look(style)}>
            {placed}
          </span>
        );
      } else out.push(transform ? placed : <Fragment key={key}>{inner}</Fragment>);
    } else {
      out.push(
        <span key={key} className={`lay ${className ?? ''}`} style={look(style)}>
          {stack(cloneElement(el, { className: undefined, style: undefined }), box, paint)}
        </span>
      );
    }
  });
  flush();
  return out;
}

export default function Layers({ box, children, className = '', style }: LayersProps) {
  const [x, y, w, h] = box;
  return (
    <span
      className={`layers ${className}`}
      style={{ aspectRatio: `${w} / ${h}`, '--vw': w, '--ox': pct(-x / w), '--oy': pct(-y / h), ...style } as CSSProperties}
      aria-hidden="true"
    >
      {stack(children, box, {})}
    </span>
  );
}
