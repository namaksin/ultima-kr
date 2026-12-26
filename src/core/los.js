/**
 * Ultima V 스타일 Symmetric Shadowcasting (8옥턴트) 시야(LOS) 계산 모듈
 */

const OCTANT_TRANSFORMS = [
  [1, 0, 0, 1],
  [0, 1, 1, 0],
  [0, -1, 1, 0],
  [-1, 0, 0, 1],
  [-1, 0, 0, -1],
  [0, -1, -1, 0],
  [0, 1, -1, 0],
  [1, 0, 0, -1],
];

/**
 * 중심 좌표에서 반경 내 가시 타일 집합(Set<"x,y">)을 계산
 * @param {number} originX
 * @param {number} originY
 * @param {number} radius
 * @param {(x: number, y: number) => boolean} isOpaque
 * @returns {Set<string>}
 */
export function computeVisibility(originX, originY, radius, isOpaque) {
  const visible = new Set();
  visible.add(`${originX},${originY}`);
  const r2 = (radius + 0.4) * (radius + 0.4);

  function castLight(row, startSlope, endSlope, xx, xy, yx, yy) {
    if (startSlope < endSlope) return;
    let nextStartSlope = startSlope;

    for (let j = row; j <= radius; j++) {
      let blocked = false;
      const dy = -j;

      for (let dx = -j; dx <= 0; dx++) {
        const lSlope = (dx - 0.5) / (dy + 0.5);
        const rSlope = (dx + 0.5) / (dy - 0.5);

        if (startSlope < rSlope) continue;
        if (endSlope > lSlope) break;

        const mapX = originX + dx * xx + dy * xy;
        const mapY = originY + dx * yx + dy * yy;

        if (dx * dx + dy * dy <= r2) {
          visible.add(`${mapX},${mapY}`);
        }

        const opaque = isOpaque(mapX, mapY);
        if (blocked) {
          if (opaque) {
            nextStartSlope = rSlope;
          } else {
            blocked = false;
            startSlope = nextStartSlope;
          }
        } else if (opaque && j < radius) {
          blocked = true;
          castLight(j + 1, startSlope, lSlope, xx, xy, yx, yy);
          nextStartSlope = rSlope;
        }
      }

      if (blocked) break;
    }
  }

  for (const [xx, xy, yx, yy] of OCTANT_TRANSFORMS) {
    castLight(1, 1.0, 0.0, xx, xy, yx, yy);
  }

  return visible;
}
