/**
 * 숫자 입력을 안전한 범위의 값으로 정규화한다.
 * @param {string|number} value
 * @param {number} fallback
 * @param {{min?: number, max?: number, precision?: number|null}} options
 * @returns {number}
 */
export function sanitizeNumber(value, fallback, options = {}) {
  const { min = -Infinity, max = Infinity, precision = null } = options;
  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  let safeValue = Math.min(max, Math.max(min, parsed));
  if (typeof precision === 'number') {
    const unit = 10 ** precision;
    safeValue = Math.round(safeValue * unit) / unit;
  }

  return safeValue;
}

/**
 * 라인 배열을 pre/text 영역에 줄바꿈 형태로 출력한다.
 * @param {HTMLElement} readoutElement
 * @param {string[]} lines
 */
export function setReadoutLines(readoutElement, lines) {
  readoutElement.textContent = lines.join('\n');
}

/**
 * 측정/인스펙터 공용 패널 DOM을 생성한다.
 * @param {{
 *   title: string,
 *   fields: Array<{name: string, label: string, value: number|string, min?: number, step?: number}>,
 *   toggleLabel: string,
 *   idPrefix?: string
 * }} options
 */
export function createControlPanel({ title, fields, toggleLabel, idPrefix = 'inspector' }) {
  const panel = document.createElement('aside');
  panel.className = 'inspector-panel';

  const panelTitle = document.createElement('h2');
  panelTitle.className = 'inspector-title';
  panelTitle.textContent = title;

  const form = document.createElement('form');
  form.className = 'inspector-form';

  const inputs = {};
  fields.forEach(field => {
    const fieldWrap = document.createElement('label');
    fieldWrap.className = 'inspector-field';

    const fieldLabel = document.createElement('span');
    fieldLabel.textContent = field.label;

    const input = document.createElement('input');
    input.type = 'number';
    input.value = String(field.value);
    if (typeof field.min === 'number') {
      input.min = String(field.min);
    }
    if (typeof field.step === 'number') {
      input.step = String(field.step);
    }
    input.name = field.name;
    input.id = `${idPrefix}-${field.name}`;

    fieldWrap.append(fieldLabel, input);
    form.appendChild(fieldWrap);
    inputs[field.name] = input;
  });

  const toggleButton = document.createElement('button');
  toggleButton.type = 'button';
  toggleButton.className = 'inspector-toggle';
  toggleButton.textContent = toggleLabel;

  const readout = document.createElement('pre');
  readout.className = 'inspector-readout';

  panel.append(panelTitle, form, toggleButton, readout);

  return {
    panel,
    form,
    inputs,
    toggleButton,
    readout
  };
}

/**
 * requestAnimationFrame 단위로 렌더 호출을 모아 과도한 업데이트를 방지한다.
 * @param {() => void} callback
 */
export function createRafScheduler(callback) {
  let rafId = 0;

  return {
    schedule() {
      if (rafId) {
        return;
      }
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        callback();
      });
    },
    cancel() {
      if (!rafId) {
        return;
      }
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };
}

/**
 * 폼 편집 중인지 판별해 전역 단축키 충돌을 피한다.
 * @param {EventTarget|null} target
 * @returns {boolean}
 */
export function isEditableTarget(target) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable
  );
}
