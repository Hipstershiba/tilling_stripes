// Adobe Spectrum Darkest 2D HSB + RGB Color Picker Dialog.
// Centers via margin:auto, previews live against target swatch and reverts completely on Cancel/Escape.
(function () {
  function init() {
    if (typeof document === 'undefined' || document.getElementById('studioColorDialog')) return;

    const dialog = document.createElement('dialog');
    dialog.id = 'studioColorDialog';
    dialog.setAttribute('aria-label', 'Seletor de cor');
    dialog.innerHTML = [
      '<div class="color-picker-heading">',
      '  <strong id="cpTitle">Cor</strong>',
      '  <label class="cp-live-toggle" title="Atualizar mosaico durante a escolha">',
      '    <span>Prévia</span>',
      '    <input type="checkbox" id="colorLivePreview" checked>',
      '    <span class="spectrum-switch" aria-hidden="true"><span class="spectrum-switch-thumb"></span></span>',
      '  </label>',
      '</div>',
      '<div class="cp-main-grid">',
      '  <div class="cp-sb-wrap">',
      '    <canvas id="cpSatBrightCanvas" width="210" height="210" tabindex="0" aria-label="Saturação e brilho"></canvas>',
      '    <span id="cpSbCursor" class="cp-sb-cursor" aria-hidden="true"></span>',
      '  </div>',
      '  <div class="cp-hue-wrap">',
      '    <canvas id="cpHueCanvas" width="20" height="210" tabindex="0" aria-label="Matiz"></canvas>',
      '    <span id="cpHueCursor" class="cp-hue-cursor" aria-hidden="true"></span>',
      '  </div>',
      '  <div class="cp-side-col">',
      '    <div class="cp-compare-wrap">',
      '      <div class="cp-compare-box" title="Nova / Anterior">',
      '        <div id="colorPreview" class="cp-compare-new" aria-label="Cor nova"></div>',
      '        <button type="button" id="cpOldPreview" class="cp-compare-old" data-tooltip-placement="bottom" title="Restaurar cor anterior" aria-label="Restaurar cor anterior"></button>',
      '      </div>',
      '      <div class="cp-compare-labels" aria-hidden="true">',
      '        <span>Nova</span>',
      '        <span>Ant.</span>',
      '      </div>',
      '    </div>',
      '    <div class="cp-readouts">',
      '      <div class="cp-group-grid">',
      '        <label class="cp-num-field"><span>H</span><input id="cpH" type="number" min="0" max="360" step="1" aria-label="Matiz (H)"><span>°</span></label>',
      '        <label class="cp-num-field"><span>S</span><input id="cpS" type="number" min="0" max="100" step="1" aria-label="Saturação (S)"><span>%</span></label>',
      '        <label class="cp-num-field"><span>B</span><input id="cpB" type="number" min="0" max="100" step="1" aria-label="Brilho (B)"><span>%</span></label>',
      '      </div>',
      '      <div class="cp-group-grid">',
      '        <label class="cp-num-field"><span>R</span><input id="cpR" type="number" min="0" max="255" step="1" aria-label="Vermelho (R)"></label>',
      '        <label class="cp-num-field"><span>G</span><input id="cpG" type="number" min="0" max="255" step="1" aria-label="Verde (G)"></label>',
      '        <label class="cp-num-field"><span>B</span><input id="cpBVal" type="number" min="0" max="255" step="1" aria-label="Azul (B)"></label>',
      '      </div>',
      '      <label class="cp-hex-field"><span>#</span><input id="colorHex" maxlength="7" aria-label="Cor hexadecimal"></label>',
      '    </div>',
      '  </div>',
      '</div>',
      '<div class="color-picker-swatches" aria-label="Amostras rápidas"></div>',
      '<div class="color-picker-actions">',
      '  <button type="button" id="colorCancel" class="btn-dialog-secondary">Cancelar</button>',
      '  <button type="button" id="colorApply" class="btn-dialog-primary">Aplicar</button>',
      '</div>'
    ].join('');
    document.body.appendChild(dialog);

    const sbCanvas = dialog.querySelector('#cpSatBrightCanvas');
    const sbCtx = sbCanvas.getContext('2d');
    const sbCursor = dialog.querySelector('#cpSbCursor');
    const hueCanvas = dialog.querySelector('#cpHueCanvas');
    const hueCtx = hueCanvas.getContext('2d');
    const hueCursor = dialog.querySelector('#cpHueCursor');
    const previewNew = dialog.querySelector('#colorPreview');
    const previewOld = dialog.querySelector('#cpOldPreview');
    const liveCheckbox = dialog.querySelector('#colorLivePreview');
    const titleEl = dialog.querySelector('#cpTitle');

    const inpH = dialog.querySelector('#cpH');
    const inpS = dialog.querySelector('#cpS');
    const inpB = dialog.querySelector('#cpB');
    const inpR = dialog.querySelector('#cpR');
    const inpG = dialog.querySelector('#cpG');
    const inpBVal = dialog.querySelector('#cpBVal');
    const inpHex = dialog.querySelector('#colorHex');

    let target = null;
    let initialHex = '#000000';
    let applied = false;
    let hsb = [0, 0, 100];
    let rgb = [255, 255, 255];

    const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

    function rgbToHex([r, g, b]) {
      return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
    }

    function hexToRgb(str) {
      const clean = String(str || '').trim().replace('#', '');
      if (!/^[\da-f]{6}$/i.test(clean)) return null;
      return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16));
    }

    function rgbToHsb([r, g, b]) {
      const rn = r / 255, gn = g / 255, bn = b / 255;
      const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
      let h = 0;
      if (d) {
        if (max === rn) h = ((gn - bn) / d + 6) % 6;
        else if (max === gn) h = (bn - rn) / d + 2;
        else h = (rn - gn) / d + 4;
        h *= 60;
      }
      return [h, max ? (d / max) * 100 : 0, max * 100];
    }

    function hsbToRgb([h, s, v]) {
      const hn = ((h % 360) + 360) % 360;
      const sn = clamp(s, 0, 100) / 100;
      const vn = clamp(v, 0, 100) / 100;
      const c = vn * sn;
      const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
      const m = vn - c;
      let a;
      if (hn < 60) a = [c, x, 0];
      else if (hn < 120) a = [x, c, 0];
      else if (hn < 180) a = [0, c, x];
      else if (hn < 240) a = [0, x, c];
      else if (hn < 300) a = [x, 0, c];
      else a = [c, 0, x];
      return a.map((n) => Math.round((n + m) * 255));
    }

    function drawHueSpectrum() {
      const w = hueCanvas.width, h = hueCanvas.height;
      const grad = hueCtx.createLinearGradient(0, 0, 0, h);
      [
        [0, '#ff0000'],
        [1 / 6, '#ffff00'],
        [2 / 6, '#00ff00'],
        [3 / 6, '#00ffff'],
        [4 / 6, '#0000ff'],
        [5 / 6, '#ff00ff'],
        [1, '#ff0000']
      ].forEach(([stop, col]) => grad.addColorStop(stop, col));
      hueCtx.fillStyle = grad;
      hueCtx.fillRect(0, 0, w, h);
    }

    function drawSatBrightSquare() {
      const w = sbCanvas.width, h = sbCanvas.height;
      const pureRgb = hsbToRgb([hsb[0], 100, 100]);
      sbCtx.fillStyle = rgbToHex(pureRgb);
      sbCtx.fillRect(0, 0, w, h);

      const whiteGrad = sbCtx.createLinearGradient(0, 0, w, 0);
      whiteGrad.addColorStop(0, '#ffffff');
      whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
      sbCtx.fillStyle = whiteGrad;
      sbCtx.fillRect(0, 0, w, h);

      const blackGrad = sbCtx.createLinearGradient(0, 0, 0, h);
      blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
      blackGrad.addColorStop(1, '#000000');
      sbCtx.fillStyle = blackGrad;
      sbCtx.fillRect(0, 0, w, h);
    }

    function pushLivePreview() {
      if (!target || !liveCheckbox?.checked) return;
      const nextHex = rgbToHex(rgb);
      if (target.value !== nextHex) {
        target.value = nextHex;
        target.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    function syncUI(fromLive = true) {
      drawSatBrightSquare();
      const sx = clamp(hsb[1], 0, 100) / 100 * sbCanvas.width;
      const by = (1 - clamp(hsb[2], 0, 100) / 100) * sbCanvas.height;
      sbCursor.style.left = `${sx}px`;
      sbCursor.style.top = `${by}px`;
      sbCursor.style.borderColor = hsb[2] < 55 ? '#ffffff' : '#141414';

      const hy = (clamp(hsb[0], 0, 360) / 360) * hueCanvas.height;
      hueCursor.style.top = `${hy}px`;

      const hexStr = rgbToHex(rgb);
      previewNew.style.background = hexStr;
      if (document.activeElement !== inpH) inpH.value = Math.round(hsb[0]);
      if (document.activeElement !== inpS) inpS.value = Math.round(hsb[1]);
      if (document.activeElement !== inpB) inpB.value = Math.round(hsb[2]);
      if (document.activeElement !== inpR) inpR.value = rgb[0];
      if (document.activeElement !== inpG) inpG.value = rgb[1];
      if (document.activeElement !== inpBVal) inpBVal.value = rgb[2];
      if (document.activeElement !== inpHex) inpHex.value = hexStr.slice(1).toUpperCase();

      if (fromLive) pushLivePreview();
    }

    function setFromHsb(nextH, nextS, nextB, fromLive = true) {
      hsb = [clamp(nextH, 0, 360), clamp(nextS, 0, 100), clamp(nextB, 0, 100)];
      rgb = hsbToRgb(hsb);
      syncUI(fromLive);
    }

    function setFromRgb(nextRgb, fromLive = true) {
      rgb = nextRgb.map((v) => clamp(Math.round(v), 0, 255));
      hsb = rgbToHsb(rgb);
      syncUI(fromLive);
    }

    function bindCanvasDrag(canvas, onPoint) {
      let active = false;
      const handle = (e) => {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const rx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
        const ry = clamp((e.clientY - rect.top) / rect.height, 0, 1);
        onPoint(rx, ry);
      };
      canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        active = true;
        canvas.focus();
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        handle(e);
      });
      canvas.addEventListener('pointermove', (e) => { if (active) handle(e); });
      const end = (e) => {
        if (!active) return;
        active = false;
        try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
    }

    bindCanvasDrag(sbCanvas, (rx, ry) => {
      setFromHsb(hsb[0], rx * 100, (1 - ry) * 100);
    });
    bindCanvasDrag(hueCanvas, (_rx, ry) => {
      setFromHsb(ry * 360, hsb[1], hsb[2]);
    });

    sbCanvas.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 10 : 2;
      if (e.key === 'ArrowLeft') { e.preventDefault(); setFromHsb(hsb[0], hsb[1] - step, hsb[2]); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setFromHsb(hsb[0], hsb[1] + step, hsb[2]); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setFromHsb(hsb[0], hsb[1], hsb[2] + step); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setFromHsb(hsb[0], hsb[1], hsb[2] - step); }
    });
    hueCanvas.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 15 : 3;
      if (e.key === 'ArrowUp') { e.preventDefault(); setFromHsb(hsb[0] - step, hsb[1], hsb[2]); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setFromHsb(hsb[0] + step, hsb[1], hsb[2]); }
    });

    [inpH, inpS, inpB].forEach((inp) => inp.addEventListener('input', () => {
      setFromHsb(Number(inpH.value) || 0, Number(inpS.value) || 0, Number(inpB.value) || 0);
    }));
    [inpR, inpG, inpBVal].forEach((inp) => inp.addEventListener('input', () => {
      setFromRgb([Number(inpR.value) || 0, Number(inpG.value) || 0, Number(inpBVal.value) || 0]);
    }));

    inpHex.addEventListener('input', () => {
      const parsed = hexToRgb(inpHex.value);
      if (parsed) setFromRgb(parsed);
    });
    inpHex.addEventListener('change', () => {
      const parsed = hexToRgb(inpHex.value);
      if (parsed) setFromRgb(parsed);
      else syncUI(false);
    });

    previewOld.addEventListener('click', () => {
      const oldRgb = hexToRgb(initialHex);
      if (oldRgb) setFromRgb(oldRgb);
    });

    liveCheckbox.addEventListener('change', () => {
      if (!target) return;
      if (liveCheckbox.checked) {
        pushLivePreview();
      } else {
        target.value = initialHex;
        target.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });

    const swatchesHost = dialog.querySelector('.color-picker-swatches');
    ['#000000', '#ffffff', '#e2e0dc', '#808080', '#ef4444', '#f59e0b', '#facc15', '#22c55e', '#06b6d4', '#2680eb', '#8b5cf6', '#ec4899'].forEach((color) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.background = color;
      b.title = color;
      b.setAttribute('aria-label', color);
      b.addEventListener('click', () => {
        const parsed = hexToRgb(color);
        if (parsed) setFromRgb(parsed);
      });
      swatchesHost.appendChild(b);
    });

    function revertChanges() {
      if (!target || applied) return;
      if (target.value !== initialHex) {
        target.value = initialHex;
        target.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    function returnFocusToTarget() {
      window.InfoUI?.hideTooltip?.();
      if (!target || typeof target.focus !== 'function') return;
      if (target.dataset) target.dataset.suppressFocusTooltip = '1';
      target.focus();
      if (target.dataset) delete target.dataset.suppressFocusTooltip;
    }

    dialog.querySelector('#colorCancel').addEventListener('click', () => {
      revertChanges();
      dialog.close();
      returnFocusToTarget();
    });

    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      revertChanges();
      dialog.close();
      returnFocusToTarget();
    });

    dialog.querySelector('#colorApply').addEventListener('click', () => {
      applied = true;
      if (target) {
        target.value = rgbToHex(rgb);
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
      }
      dialog.close();
      returnFocusToTarget();
    });

    drawHueSpectrum();

    ['fgColorPicker', 'bgColorPicker'].forEach((id) => {
      const field = document.getElementById(id);
      field?.addEventListener('click', (e) => {
        e.preventDefault();
        window.InfoUI?.hideTooltip?.();
        target = field;
        applied = false;
        initialHex = /^#[\da-f]{6}$/i.test(field.value) ? field.value.toLowerCase() : '#000000';
        titleEl.textContent = id === 'fgColorPicker' ? 'Cor das peças' : 'Cor do fundo';
        previewOld.style.background = initialHex;
        setFromRgb(hexToRgb(initialHex) || [0, 0, 0], false);
        dialog.showModal();
        sbCanvas.focus({ preventScroll: true });
      });
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})();
