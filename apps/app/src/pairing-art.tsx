import Svg, { Rect } from "react-native-svg";

const CORNERS = [
  { x: 4, y: 4 },
  { x: 40, y: 4 },
  { x: 4, y: 40 },
];

/** x, y and size of each small square. */
const SQUARES = [
  [29, 6, 5],
  [29, 16, 5],
  [6, 29, 5],
  [16, 29, 5],
  [40, 29, 5],
  [52, 29, 6],
  [29, 40, 5],
  [40, 40, 7],
  [52, 40, 6],
  [29, 52, 6],
  [42, 52, 5],
  [52, 52, 6],
] as const;

/** A drawing, not a code that can be scanned. Replace it when a real pairing link exists. */
export function PairingArt() {
  return (
    <Svg width={84} height={84} viewBox="0 0 64 64" fill="none">
      {CORNERS.map(({ x, y }) => (
        <Rect key={`${x}-${y}`} x={x} y={y} width="20" height="20" rx="3" stroke="#111318" strokeWidth="4" />
      ))}
      {CORNERS.map(({ x, y }) => (
        <Rect key={`${x}-${y}`} x={x + 6} y={y + 6} width="8" height="8" rx="1" fill="#111318" />
      ))}
      {SQUARES.map(([x, y, size]) => (
        <Rect key={`${x}-${y}`} x={x} y={y} width={size} height={size} fill="#111318" />
      ))}
      <Rect x="29" y="29" width="6" height="6" rx="1" fill="#2F54EB" />
    </Svg>
  );
}
