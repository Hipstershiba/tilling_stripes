// Grouped tool slots for #left-toolbar (Photoshop/Illustrator flyout pattern).
// Keeps every canonical <button id> in the DOM so commands, tests and shortcuts stay untouched.
(function (root) {
  const DEFAULT_GROUPS = [
    { id: 'mosaic-select', members: ['toolSelectRect', 'toolSelectBrush'], mode: 'mosaic' },
    { id: 'mosaic-transform', members: ['toolRotate', 'toolMirror'], mode: 'mosaic' },
    { id: 'tiles-pen', members: ['vecToolPen', 'vecToolCurve'], mode: 'tiles' },
    { id: 'tiles-shapes', members: ['vecToolRect', 'vecToolEllipse', 'vecToolPolygon', 'vecToolArc', 'vecToolLine'], mode: 'tiles' }
  ];

  function init(doc = typeof document !== 'undefined' ? document : null, groups = DEFAULT_GROUPS) {
    if (!doc || doc.documentElement?.dataset.toolFlyoutsReady) return [];
    if (doc.documentElement) doc.documentElement.dataset.toolFlyoutsReady = 'true';

    const slots = [];
    let openSlot = null;

    function clearSuppressNextClick(slot) {
      slot.suppressNextClick = false;
      if (slot.suppressResetTimer) {
        clearTimeout(slot.suppressResetTimer);
        slot.suppressResetTimer = null;
      }
    }

    function armSuppressNextClick(slot) {
      clearSuppressNextClick(slot);
      slot.suppressNextClick = true;
      slot.pointerDown = true;
      const scheduleReset = () => {
        slot.pointerDown = false;
        if (slot.suppressResetTimer) clearTimeout(slot.suppressResetTimer);
        slot.suppressResetTimer = setTimeout(() => {
          slot.suppressResetTimer = null;
          slot.suppressNextClick = false;
        }, 0);
      };
      doc.addEventListener('pointerup', scheduleReset, { once: true, capture: true });
      doc.addEventListener('pointercancel', scheduleReset, { once: true, capture: true });
    }

    function closeAll(restoreFocus = false) {
      for (const slot of slots) {
        const wasOpen = !slot.flyout.hidden;
        slot.flyout.hidden = true;
        slot.root.classList.remove('is-flyout-open');
        slot.caret.setAttribute('aria-expanded', 'false');
        if (!slot.pointerDown) clearSuppressNextClick(slot);
        if (wasOpen && restoreFocus) slot.activeButton?.focus?.();
      }
      openSlot = null;
    }

    function positionFlyout(slot) {
      const rect = slot.root.getBoundingClientRect();
      const flyout = slot.flyout;
      const estimatedW = flyout.offsetWidth || (slot.buttons.length - 1) * 34 + 10;
      const estimatedH = flyout.offsetHeight || 42;
      const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const winH = typeof window !== 'undefined' ? window.innerHeight : 800;
      const left = Math.min(Math.max(8, rect.right + 6), Math.max(8, winW - estimatedW - 8));
      const top = Math.min(Math.max(8, rect.top), Math.max(8, winH - estimatedH - 8));
      flyout.style.left = `${Math.round(left)}px`;
      flyout.style.top = `${Math.round(top)}px`;
    }

    function promote(slot, targetBtn) {
      if (!targetBtn || !slot.buttons.includes(targetBtn)) return;
      if (slot.activeButton === targetBtn) return;
      slot.activeButton = targetBtn;
      slot.buttons.forEach((btn) => {
        const isPrimary = btn === targetBtn;
        btn.dataset.slotActive = isPrimary ? 'true' : 'false';
        if (isPrimary) {
          if (btn.parentElement !== slot.root) slot.root.insertBefore(btn, slot.caret);
        } else if (btn.parentElement !== slot.flyout) {
          slot.flyout.appendChild(btn);
        }
      });
    }

    function openFlyout(slot, focusSubtool = false) {
      if (typeof window !== 'undefined') window.InfoUI?.hideTooltip?.();
      if (openSlot === slot && !slot.flyout.hidden) {
        closeAll();
        return;
      }
      closeAll();
      slot.flyout.hidden = false;
      slot.root.classList.add('is-flyout-open');
      slot.caret.setAttribute('aria-expanded', 'true');
      positionFlyout(slot);
      openSlot = slot;
      if (focusSubtool) {
        slot.flyout.querySelector('button')?.focus?.();
      }
    }

    for (const def of groups) {
      const buttons = def.members.map((id) => doc.getElementById(id)).filter(Boolean);
      if (buttons.length < 2) continue;

      const anchor = buttons[0];
      const slotRoot = doc.createElement('div');
      slotRoot.className = 'tool-slot' + (def.mode === 'mosaic' ? ' mosaic-mode-only' : '');
      slotRoot.dataset.toolGroup = def.id;

      const caret = doc.createElement('span');
      caret.className = 'tool-slot-caret';
      caret.setAttribute('aria-hidden', 'true');

      const flyout = doc.createElement('div');
      flyout.className = 'tool-slot-flyout';
      flyout.hidden = true;
      flyout.setAttribute('role', 'menu');
      flyout.setAttribute('aria-label', 'Sub-ferramentas');

      anchor.before(slotRoot);
      const initialActive = buttons.find((b) => b.classList.contains('active')) || buttons[0];
      slotRoot.append(initialActive, caret, flyout);

      const slot = { id: def.id, root: slotRoot, caret, flyout, buttons, activeButton: initialActive, suppressNextClick: false, suppressResetTimer: null, pointerDown: false };
      buttons.forEach((btn) => {
        const isPrimary = btn === initialActive;
        btn.dataset.slotActive = isPrimary ? 'true' : 'false';
        if (!isPrimary) flyout.appendChild(btn);
      });

      buttons.forEach((btn) => {
        let pressTimer = null;
        btn.addEventListener('pointerdown', (event) => {
          if (event.button !== 0 || btn !== slot.activeButton) return;
          const rect = btn.getBoundingClientRect ? btn.getBoundingClientRect() : null;
          if (rect && rect.width >= 20 && event.clientX >= rect.right - 9 && event.clientY >= rect.bottom - 9) {
            armSuppressNextClick(slot);
            openFlyout(slot);
            return;
          }
          clearTimeout(pressTimer);
          pressTimer = setTimeout(() => {
            pressTimer = null;
            armSuppressNextClick(slot);
            openFlyout(slot);
          }, 240);
        });
        const cancelPress = () => {
          if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
        };
        btn.addEventListener('pointerup', cancelPress);
        btn.addEventListener('pointercancel', cancelPress);
        btn.addEventListener('pointerleave', cancelPress);
        btn.addEventListener('contextmenu', (event) => {
          event.preventDefault();
          event.stopPropagation();
          openFlyout(slot);
        });
        btn.addEventListener('click', (event) => {
          if (slot.suppressNextClick && btn === slot.activeButton) {
            clearSuppressNextClick(slot);
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
          }
          if (event.altKey && btn === slot.activeButton) {
            event.preventDefault();
            event.stopImmediatePropagation();
            openFlyout(slot);
            return;
          }
          if (btn.parentElement === flyout) {
            promote(slot, btn);
            closeAll(event.detail === 0);
          }
        }, true);
        btn.addEventListener('keydown', (event) => {
          if (btn === slot.activeButton && ((event.shiftKey && event.key === 'F10') || (event.altKey && event.key === 'ArrowDown'))) {
            event.preventDefault();
            event.stopPropagation();
            openFlyout(slot, true);
            return;
          }
          if (btn.parentElement === flyout && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
            const list = Array.from(flyout.querySelectorAll('button'));
            const idx = list.indexOf(btn);
            if (idx === -1 || list.length === 0) return;
            event.preventDefault();
            event.stopPropagation();
            const step = (event.key === 'ArrowRight' || event.key === 'ArrowDown') ? 1
              : (event.key === 'ArrowLeft' || event.key === 'ArrowUp') ? -1 : 0;
            const nextIdx = event.key === 'Home' ? 0
              : event.key === 'End' ? list.length - 1
              : (idx + step + list.length) % list.length;
            list[nextIdx]?.focus?.();
          }
        });
      });

      if (typeof MutationObserver !== 'undefined') {
        const syncSlotActive = () => {
          const activeMember = slot.buttons.find((b) => b.classList.contains('active'));
          if (activeMember) promote(slot, activeMember);
          slot.root.classList.toggle('has-active', Boolean(activeMember));
        };
        const obs = new MutationObserver(syncSlotActive);
        buttons.forEach((btn) => obs.observe(btn, { attributes: true, attributeFilter: ['class'] }));
        syncSlotActive();
      }

      slots.push(slot);
    }

    if (slots.length > 0) {
      doc.addEventListener('pointerdown', (event) => {
        if (!openSlot) return;
        if (openSlot.root.contains(event.target) || openSlot.flyout.contains(event.target)) return;
        closeAll();
      }, true);

      doc.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && openSlot) {
          event.preventDefault();
          event.stopImmediatePropagation();
          closeAll(true);
        }
      }, true);

      if (typeof MutationObserver !== 'undefined' && doc.body) {
        new MutationObserver(() => closeAll()).observe(doc.body, { attributes: true, attributeFilter: ['data-studio-mode'] });
      }
    }

    return slots;
  }

  const api = { DEFAULT_GROUPS, init };
  if (root) root.UiToolFlyouts = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => init(document), { once: true });
    } else {
      init(document);
    }
  }
})(typeof window !== 'undefined' ? window : null);
