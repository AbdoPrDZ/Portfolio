/** Width, height and lit windows of each building, from left to right. Drawn, not loaded: no 3D code here. */
// prettier-ignore
const BACK = [
  [70, 150], [54, 210], [84, 170], [60, 260], [76, 190], [50, 300], [92, 220], [58, 340],
  [80, 250], [52, 200], [88, 280], [64, 180], [74, 240], [56, 160], [90, 200], [66, 140],
] as const;
// prettier-ignore
const FRONT = [
  [96, 90], [72, 140], [110, 110], [64, 190], [98, 130], [80, 230], [120, 150], [70, 200],
  [104, 120], [76, 170], [112, 100], [84, 140], [100, 80],
] as const;

function place(buildings: readonly (readonly [number, number])[]) {
  const total = buildings.reduce((sum, [width]) => sum + width, 0);
  return buildings.map(([width, height], index) => ({
    width,
    height,
    x: buildings.slice(0, index).reduce((sum, [before]) => sum + before, 0) - total / 2 + 600,
  }));
}

/** Every window has its own place in the order in which they light up, from 0 to 1. */
const orderOf = (building: number, window: number) => ((window * 37 + building * 61) % 97) / 97;

/**
 * The city at night, behind the first page. With `light` its windows light up one after another: none with 0, and most
 * of them with 1.
 */
export function Skyline({ light }: { light?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 360"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-x-0 bottom-0 h-[45vh] w-full"
    >
      {place(BACK).map(({ x, width, height }) => (
        <rect key={x} x={x} y={360 - height} width={width - 6} height={height} fill="#12233d" />
      ))}
      {place(FRONT).map(({ x, width, height }, building) => (
        <g key={x}>
          <rect x={x} y={360 - height} width={width - 8} height={height} fill="#0d1a2e" />
          <rect x={x} y={360 - height} width={width - 8} height={2} fill="#35d6ff" opacity={0.7} />
          {Array.from({ length: Math.floor((height - 24) / 18) * 4 }, (_, window) => {
            const lit =
              light === undefined
                ? (window * 7 + building * 5) % 11 < 4
                : orderOf(building, window) < light * 0.8;
            const gap = (width - 8) / 4;
            return (
              <rect
                key={window}
                x={x + (window % 4) * gap + gap / 2 - 4}
                y={360 - height + 16 + Math.floor(window / 4) * 18}
                width={8}
                height={9}
                fill={lit ? "#ffd99a" : "#1b2c47"}
                opacity={lit ? 0.85 : 1}
                className={light === undefined ? undefined : "transition-[fill] duration-700"}
              />
            );
          })}
        </g>
      ))}
    </svg>
  );
}
