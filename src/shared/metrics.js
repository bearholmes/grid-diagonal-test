const DEFAULT_DPI = 96;

/**
 * 소수점 자리수를 고정해 반올림한다.
 * @param {number} value
 * @param {number} digits
 * @returns {number}
 */
function round(value, digits) {
  const unit = 10 ** digits;
  return Math.round(value * unit) / unit;
}

/**
 * 현재 디바이스 화면 정보를 표준 형태로 반환한다.
 * @returns {{width: number, height: number, pixelRatio: number, realWidth: number, realHeight: number}}
 */
export function getDeviceProfile() {
  const width = window.screen?.width || 1366;
  const height = window.screen?.height || 768;
  const pixelRatio = window.devicePixelRatio || 1;

  return {
    width,
    height,
    pixelRatio,
    realWidth: Math.round(width * pixelRatio),
    realHeight: Math.round(height * pixelRatio)
  };
}

/**
 * 해상도와 기준 DPI를 이용해 대각선 길이(inch)를 추정한다.
 * @param {number} width
 * @param {number} height
 * @param {number} [baseDpi]
 * @returns {number}
 */
export function estimateDiagonalInches(width, height, baseDpi = DEFAULT_DPI) {
  return round(Math.hypot(width, height) / baseDpi, 1);
}

/**
 * 해상도와 물리 대각선(inch)으로 PPI를 계산한다.
 * @param {number} width
 * @param {number} height
 * @param {number} diagonalInches
 * @returns {number}
 */
export function calculatePpi(width, height, diagonalInches) {
  const safeDiagonal = Math.max(diagonalInches, 0.1);
  return round(Math.hypot(width, height) / safeDiagonal, 3);
}

/**
 * PPI를 mm당 px 값으로 변환한다.
 * @param {number} ppi
 * @returns {number}
 */
export function pxPerMm(ppi) {
  return ppi / 25.4;
}

/**
 * PPI를 pt당 px 값으로 변환한다.
 * @param {number} ppi
 * @returns {number}
 */
export function pxPerPt(ppi) {
  return ppi / 72;
}

/**
 * px 값을 mm 값으로 변환한다.
 * @param {number} px
 * @param {number} ppi
 * @returns {number}
 */
export function mmFromPx(px, ppi) {
  return px / pxPerMm(ppi);
}

/**
 * pt 값을 px 값으로 변환한다.
 * @param {number} pt
 * @param {number} ppi
 * @returns {number}
 */
export function pxFromPt(pt, ppi) {
  return pt * pxPerPt(ppi);
}
