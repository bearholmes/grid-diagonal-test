import {
  calculatePpi,
  estimateDiagonalInches,
  getDeviceProfile,
  mmFromPx
} from '../shared/metrics.js';
import {
  createRafScheduler,
  createControlPanel,
  isEditableTarget,
  sanitizeNumber,
  setReadoutLines
} from '../shared/ui.js';

/**
 * 시작/끝 포인터 좌표를 사각형 정보로 변환한다.
 * @param {number} startX
 * @param {number} startY
 * @param {number} endX
 * @param {number} endY
 */
function createRect(startX, startY, endX, endY) {
  const left = Math.min(startX, endX);
  const top = Math.min(startY, endY);
  const width = Math.max(1, Math.abs(endX - startX));
  const height = Math.max(1, Math.abs(endY - startY));

  return { left, top, width, height };
}

function toFixed(value, digits = 1) {
  return Number(value).toFixed(digits);
}

/**
 * 드래그 기반 화면 영역 측정기.
 */
class AreaMeasureInspector {
  /**
   * @param {HTMLElement} rootElement
   */
  constructor(rootElement) {
    this.rootElement = rootElement;
    const profile = getDeviceProfile();

    this.settings = {
      width: profile.width,
      height: profile.height,
      diagonalInches: estimateDiagonalInches(profile.width, profile.height)
    };

    this.state = {
      active: false,
      dragging: false,
      startX: 0,
      startY: 0,
      rect: null
    };
    this.cachedPpi = null;
    this.renderScheduler = createRafScheduler(() => this.renderReadout());

    const panelBundle = createControlPanel({
      title: '영역 측정기',
      toggleLabel: '시작',
      idPrefix: 'area-measure',
      fields: [
        { name: 'width', label: '가로 해상도 (px)', value: this.settings.width, min: 320, step: 1 },
        { name: 'height', label: '세로 해상도 (px)', value: this.settings.height, min: 240, step: 1 },
        { name: 'diagonalInches', label: '모니터 크기 (in)', value: this.settings.diagonalInches, min: 1, step: 0.1 }
      ]
    });

    this.panel = panelBundle.panel;
    this.form = panelBundle.form;
    this.inputs = panelBundle.inputs;
    this.toggleButton = panelBundle.toggleButton;
    this.readout = panelBundle.readout;

    this.overlay = document.createElement('div');
    this.overlay.className = 'measure-overlay';

    this.selection = document.createElement('div');
    this.selection.className = 'measure-selection';
    this.overlay.appendChild(this.selection);

    this.rootElement.append(this.panel, this.overlay);

    this.bindEvents();
    this.renderReadout();
  }

  bindEvents() {
    this.toggleButton.addEventListener('click', () => this.toggle());
    this.form.addEventListener('input', () => {
      this.syncSettings();
      this.scheduleRender();
    });

    this.overlay.addEventListener('mousedown', event => this.handleStart(event));
    window.addEventListener('mousemove', event => this.handleMove(event));
    window.addEventListener('mouseup', () => this.handleEnd());
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !isEditableTarget(event.target)) {
        this.clearSelection();
      }
    });
  }

  /**
   * 입력 필드 값을 검증하고 내부 설정 상태를 동기화한다.
   */
  syncSettings() {
    this.settings.width = sanitizeNumber(this.inputs.width.value, this.settings.width, { min: 320, precision: 0 });
    this.settings.height = sanitizeNumber(this.inputs.height.value, this.settings.height, { min: 240, precision: 0 });
    this.settings.diagonalInches = sanitizeNumber(this.inputs.diagonalInches.value, this.settings.diagonalInches, {
      min: 1,
      precision: 1
    });

    this.inputs.width.value = String(this.settings.width);
    this.inputs.height.value = String(this.settings.height);
    this.inputs.diagonalInches.value = String(this.settings.diagonalInches);
    this.cachedPpi = null;
  }

  /**
   * 현재 설정 기준 PPI를 캐시하여 반환한다.
   * @returns {number}
   */
  getPpi() {
    if (this.cachedPpi !== null) {
      return this.cachedPpi;
    }
    this.cachedPpi = calculatePpi(
      this.settings.width,
      this.settings.height,
      this.settings.diagonalInches
    );
    return this.cachedPpi;
  }

  /**
   * 읽기 패널 렌더를 다음 animation frame으로 예약한다.
   */
  scheduleRender() {
    this.renderScheduler.schedule();
  }

  /**
   * 측정 모드를 시작/종료로 토글한다.
   */
  toggle() {
    this.state.active = !this.state.active;
    this.overlay.classList.toggle('is-active', this.state.active);
    this.toggleButton.textContent = this.state.active ? '종료' : '시작';

    if (!this.state.active) {
      this.state.dragging = false;
      this.clearSelection();
    }

    this.scheduleRender();
  }

  /**
   * 드래그 측정 시작점을 기록한다.
   * @param {MouseEvent} event
   */
  handleStart(event) {
    if (!this.state.active || event.button !== 0) {
      return;
    }

    event.preventDefault();
    this.state.dragging = true;
    this.state.startX = event.clientX;
    this.state.startY = event.clientY;

    const rect = createRect(event.clientX, event.clientY, event.clientX, event.clientY);
    this.state.rect = rect;
    this.applyRect(rect);
    this.scheduleRender();
  }

  /**
   * 드래그 중 선택 영역을 갱신한다.
   * @param {MouseEvent} event
   */
  handleMove(event) {
    if (!this.state.dragging) {
      return;
    }

    const rect = createRect(
      this.state.startX,
      this.state.startY,
      event.clientX,
      event.clientY
    );

    if (
      this.state.rect &&
      this.state.rect.left === rect.left &&
      this.state.rect.top === rect.top &&
      this.state.rect.width === rect.width &&
      this.state.rect.height === rect.height
    ) {
      return;
    }

    this.state.rect = rect;
    this.applyRect(rect);
    this.scheduleRender();
  }

  /**
   * 드래그 상태를 종료한다.
   */
  handleEnd() {
    if (!this.state.dragging) {
      return;
    }
    this.state.dragging = false;
    this.scheduleRender();
  }

  /**
   * 현재 선택 영역을 제거한다.
   */
  clearSelection() {
    this.state.dragging = false;
    this.state.rect = null;
    this.selection.style.display = 'none';
    this.scheduleRender();
  }

  /**
   * 선택 영역 박스 DOM 스타일을 반영한다.
   * @param {{left: number, top: number, width: number, height: number}} rect
   */
  applyRect(rect) {
    this.selection.style.display = 'block';
    this.selection.style.left = `${rect.left}px`;
    this.selection.style.top = `${rect.top}px`;
    this.selection.style.width = `${rect.width}px`;
    this.selection.style.height = `${rect.height}px`;
  }

  /**
   * 현재 상태를 문자열 라인으로 조합해 패널에 출력한다.
   */
  renderReadout() {
    const ppi = this.getPpi();
    const lines = [
      `상태: ${this.state.active ? '측정 중' : '대기'}`,
      `해상도: ${this.settings.width} x ${this.settings.height}`,
      `모니터: ${this.settings.diagonalInches} in`,
      `PPI: ${toFixed(ppi, 3)}`,
      `1mm: ${toFixed(ppi / 25.4, 2)} px`
    ];

    if (this.state.rect) {
      // 선택한 박스(px)를 실제 단위(mm)로 환산해 표시한다.
      const widthMm = mmFromPx(this.state.rect.width, ppi);
      const heightMm = mmFromPx(this.state.rect.height, ppi);
      const diagonalMm = Math.hypot(widthMm, heightMm);

      lines.push('');
      lines.push(`영역: ${this.state.rect.width}px x ${this.state.rect.height}px`);
      lines.push(`실측: ${toFixed(widthMm)}mm x ${toFixed(heightMm)}mm`);
      lines.push(`대각선: ${toFixed(diagonalMm)}mm`);
    } else if (this.state.active) {
      lines.push('');
      lines.push('드래그해서 측정할 영역을 선택하세요.');
      lines.push('ESC를 누르면 선택이 초기화됩니다.');
    }

    setReadoutLines(this.readout, lines);
  }
}

new AreaMeasureInspector(document.body);
