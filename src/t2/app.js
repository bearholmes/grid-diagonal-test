import {
  calculatePpi,
  estimateDiagonalInches,
  getDeviceProfile,
  mmFromPx,
  pxFromPt,
  pxPerMm,
  pxPerPt
} from '../shared/metrics.js';
import {
  createRafScheduler,
  createControlPanel,
  isEditableTarget,
  sanitizeNumber,
  setReadoutLines
} from '../shared/ui.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function toFixed(value, digits = 1) {
  return Number(value).toFixed(digits);
}

/**
 * 포인트 단위 비교 박스를 배치/이동하는 인스펙터.
 */
class PointBoxInspector {
  /**
   * @param {HTMLElement} rootElement
   */
  constructor(rootElement) {
    this.rootElement = rootElement;
    const profile = getDeviceProfile();

    this.settings = {
      width: profile.width,
      height: profile.height,
      diagonalInches: estimateDiagonalInches(profile.width, profile.height),
      pointSize: 16
    };

    this.state = {
      active: false,
      dragging: false,
      dragOffsetX: 0,
      dragOffsetY: 0,
      box: null
    };
    this.cachedPpi = null;
    this.renderScheduler = createRafScheduler(() => this.renderReadout());

    const panelBundle = createControlPanel({
      title: '포인트 인스펙터',
      toggleLabel: '시작',
      idPrefix: 'point-box',
      fields: [
        { name: 'width', label: '가로 해상도 (px)', value: this.settings.width, min: 320, step: 1 },
        { name: 'height', label: '세로 해상도 (px)', value: this.settings.height, min: 240, step: 1 },
        { name: 'diagonalInches', label: '모니터 크기 (in)', value: this.settings.diagonalInches, min: 1, step: 0.1 },
        { name: 'pointSize', label: '비교 포인트 (pt)', value: this.settings.pointSize, min: 1, step: 1 }
      ]
    });

    this.panel = panelBundle.panel;
    this.panel.classList.add('is-right');
    this.form = panelBundle.form;
    this.inputs = panelBundle.inputs;
    this.toggleButton = panelBundle.toggleButton;
    this.readout = panelBundle.readout;

    this.overlay = document.createElement('div');
    this.overlay.className = 'point-overlay';

    this.boxElement = document.createElement('div');
    this.boxElement.className = 'point-box';
    this.overlay.appendChild(this.boxElement);

    this.rootElement.append(this.panel, this.overlay);

    this.bindEvents();
    this.renderReadout();
  }

  bindEvents() {
    this.toggleButton.addEventListener('click', () => this.toggle());
    this.form.addEventListener('input', () => {
      this.syncSettings();
      this.resizeBoxBySettings();
      this.scheduleRender();
    });

    this.overlay.addEventListener('click', event => this.placeByClick(event));
    this.boxElement.addEventListener('mousedown', event => this.startDragging(event));

    window.addEventListener('mousemove', event => this.moveBox(event));
    window.addEventListener('mouseup', () => this.stopDragging());
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !isEditableTarget(event.target)) {
        this.clearBox();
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
    this.settings.pointSize = sanitizeNumber(this.inputs.pointSize.value, this.settings.pointSize, {
      min: 1,
      precision: 0
    });

    this.inputs.width.value = String(this.settings.width);
    this.inputs.height.value = String(this.settings.height);
    this.inputs.diagonalInches.value = String(this.settings.diagonalInches);
    this.inputs.pointSize.value = String(this.settings.pointSize);
    this.cachedPpi = null;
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
      this.stopDragging();
      this.clearBox();
    }

    this.scheduleRender();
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
   * 현재 pt 설정으로 비교 박스의 한 변(px)을 계산한다.
   * @returns {number}
   */
  getBoxSize() {
    return Math.max(1, Math.round(pxFromPt(this.settings.pointSize, this.getPpi())));
  }

  /**
   * 오버레이 클릭 시 박스를 생성/이동한다.
   * @param {MouseEvent} event
   */
  placeByClick(event) {
    if (!this.state.active || event.target === this.boxElement || this.state.dragging) {
      return;
    }
    this.placeBox(event.clientX, event.clientY, this.getBoxSize());
  }

  /**
   * 중심 좌표를 기준으로 화면 내 경계를 지키며 박스를 배치한다.
   * @param {number} centerX
   * @param {number} centerY
   * @param {number} size
   */
  placeBox(centerX, centerY, size) {
    const unclampedLeft = centerX - size / 2;
    const unclampedTop = centerY - size / 2;
    const maxLeft = Math.max(0, window.innerWidth - size);
    const maxTop = Math.max(0, window.innerHeight - size);
    const left = clamp(unclampedLeft, 0, maxLeft);
    const top = clamp(unclampedTop, 0, maxTop);

    if (
      this.state.box &&
      this.state.box.left === left &&
      this.state.box.top === top &&
      this.state.box.size === size
    ) {
      return;
    }

    this.state.box = { left, top, size };
    this.paintBox();
    this.scheduleRender();
  }

  /**
   * 박스 상태를 실제 DOM 스타일로 반영한다.
   */
  paintBox() {
    if (!this.state.box) {
      this.boxElement.classList.remove('is-visible');
      return;
    }

    this.boxElement.style.left = `${this.state.box.left}px`;
    this.boxElement.style.top = `${this.state.box.top}px`;
    this.boxElement.style.width = `${this.state.box.size}px`;
    this.boxElement.style.height = `${this.state.box.size}px`;
    this.boxElement.classList.add('is-visible');
  }

  /**
   * 설정이 변경됐을 때 기존 박스 중심을 유지한 채 크기만 갱신한다.
   */
  resizeBoxBySettings() {
    if (!this.state.box) {
      return;
    }

    const current = this.state.box;
    const centerX = current.left + current.size / 2;
    const centerY = current.top + current.size / 2;
    this.placeBox(centerX, centerY, this.getBoxSize());
  }

  /**
   * 박스 드래그를 시작한다.
   * @param {MouseEvent} event
   */
  startDragging(event) {
    if (!this.state.active || !this.state.box) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    this.state.dragging = true;
    this.state.dragOffsetX = event.clientX - this.state.box.left;
    this.state.dragOffsetY = event.clientY - this.state.box.top;
    this.boxElement.classList.add('is-dragging');
  }

  /**
   * 드래그 중 박스 위치를 갱신한다.
   * @param {MouseEvent} event
   */
  moveBox(event) {
    if (!this.state.dragging || !this.state.box) {
      return;
    }

    const size = this.state.box.size;
    const maxLeft = Math.max(0, window.innerWidth - size);
    const maxTop = Math.max(0, window.innerHeight - size);
    const left = clamp(event.clientX - this.state.dragOffsetX, 0, maxLeft);
    const top = clamp(event.clientY - this.state.dragOffsetY, 0, maxTop);

    if (this.state.box.left === left && this.state.box.top === top) {
      return;
    }

    this.state.box = { left, top, size };
    this.paintBox();
    this.scheduleRender();
  }

  /**
   * 박스 드래그 상태를 종료한다.
   */
  stopDragging() {
    if (!this.state.dragging) {
      return;
    }
    this.state.dragging = false;
    this.boxElement.classList.remove('is-dragging');
  }

  /**
   * 현재 박스를 제거한다.
   */
  clearBox() {
    this.stopDragging();
    this.state.box = null;
    this.boxElement.classList.remove('is-visible');
    this.scheduleRender();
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
      `1pt: ${toFixed(pxPerPt(ppi), 2)} px`,
      `1mm: ${toFixed(pxPerMm(ppi), 2)} px`
    ];

    if (this.state.box) {
      // 포인트 박스의 픽셀 크기를 실제 mm로 환산해 비교값으로 노출한다.
      const boxMm = mmFromPx(this.state.box.size, ppi);
      lines.push('');
      lines.push(`박스: ${this.state.box.size}px x ${this.state.box.size}px`);
      lines.push(`실측: ${toFixed(boxMm, 2)}mm x ${toFixed(boxMm, 2)}mm`);
      lines.push(`위치: (${Math.round(this.state.box.left)}, ${Math.round(this.state.box.top)})`);
    } else if (this.state.active) {
      lines.push('');
      lines.push('배경을 클릭하면 포인트 박스가 배치됩니다.');
      lines.push('박스를 드래그해서 위치를 조정할 수 있습니다.');
      lines.push('ESC를 누르면 박스가 사라집니다.');
    }

    setReadoutLines(this.readout, lines);
  }
}

new PointBoxInspector(document.body);
