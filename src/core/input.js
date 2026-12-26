/**
 * Ultima V 기준 통합 입력 매니저
 * - 키보드 (방향키/넘패드 + U5 A-Z 단축키 + Enter 스마트 컨텍스트 + 한글 IME 보호)
 * - 마우스 클릭
 * - HTML5 Gamepad API (W3C standard 매핑)
 */

const U5_KEY_COMMANDS = {
  KeyA: 'attack',
  KeyB: 'board',
  KeyC: 'cast',
  KeyD: 'descend',
  KeyE: 'enter',
  KeyF: 'fire',
  KeyG: 'get',
  KeyH: 'hole_up',
  KeyI: 'ignite',
  KeyJ: 'jimmy',
  KeyK: 'klimb',
  KeyL: 'look',
  KeyM: 'magic',
  KeyN: 'mute',
  KeyO: 'open',
  KeyP: 'push',
  KeyQ: 'quit_save',
  KeyR: 'ready',
  KeyS: 'search',
  KeyT: 'talk',
  KeyU: 'use',
  KeyV: 'view',
  KeyX: 'exit_vehicle',
  KeyZ: 'ztats',
};

export class InputManager {
  constructor({ onAction, onInputModeChange }) {
    this.onAction = onAction;
    this.onInputModeChange = onInputModeChange;
    this.isComposing = false;
    this.lastDevice = 'keyboard';
    this.padPrevButtons = [];
    this.padLastMoveAt = 0;
    this._bindEvents();
    this._startGamepadLoop();
  }

  _setDevice(device) {
    if (this.lastDevice !== device) {
      this.lastDevice = device;
      this.onInputModeChange?.(device);
    }
  }

  _isTextInputFocused() {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
  }

  _bindEvents() {
    window.addEventListener('compositionstart', () => {
      this.isComposing = true;
    });
    window.addEventListener('compositionend', () => {
      this.isComposing = false;
    });

    window.addEventListener('keydown', (e) => {
      if (this.isComposing || e.isComposing) return;
      if (this._isTextInputFocused()) {
        if (e.key === 'Escape') {
          document.activeElement.blur();
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      this._setDevice('keyboard');

      if (e.key === 'Escape') {
        e.preventDefault();
        this.onAction({ type: 'cancel' });
        return;
      }
      if (e.key === 'F1') {
        e.preventDefault();
        this.onAction({ type: 'command', command: 'help' });
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        this.onAction({ type: 'command', command: 'toggle_dungeon_view' });
        return;
      }

      // Direction keys
      if (e.code === 'ArrowUp' || e.code === 'Numpad8') {
        e.preventDefault();
        this.onAction({ type: 'dir', dx: 0, dy: -1 });
        return;
      }
      if (e.code === 'ArrowDown' || e.code === 'Numpad2') {
        e.preventDefault();
        this.onAction({ type: 'dir', dx: 0, dy: 1 });
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'Numpad4') {
        e.preventDefault();
        this.onAction({ type: 'dir', dx: -1, dy: 0 });
        return;
      }
      if (e.code === 'ArrowRight' || e.code === 'Numpad6') {
        e.preventDefault();
        this.onAction({ type: 'dir', dx: 1, dy: 0 });
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        this.onAction({ type: 'command', command: 'pass' });
        return;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        this.onAction({ type: 'command', command: 'smart_action' });
        return;
      }

      // Shift+S: Steal (separated from S Search to prevent accidental hostility)
      if (e.shiftKey && e.code === 'KeyS') {
        e.preventDefault();
        this.onAction({ type: 'command', command: 'steal' });
        return;
      }

      const cmd = U5_KEY_COMMANDS[e.code];
      if (cmd) {
        e.preventDefault();
        this.onAction({ type: 'command', command: cmd });
      }
    });
  }

  _startGamepadLoop() {
    const poll = (now) => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads && pads[0];
      if (pad && pad.connected) {
        const ax = pad.axes[0] || 0;
        const ay = pad.axes[1] || 0;
        const dUp = pad.buttons[12]?.pressed || ay < -0.45;
        const dDown = pad.buttons[13]?.pressed || ay > 0.45;
        const dLeft = pad.buttons[14]?.pressed || ax < -0.45;
        const dRight = pad.buttons[15]?.pressed || ax > 0.45;

        if ((dUp || dDown || dLeft || dRight) && now - this.padLastMoveAt > 175) {
          this.padLastMoveAt = now;
          this._setDevice('gamepad');
          if (dUp) this.onAction({ type: 'dir', dx: 0, dy: -1 });
          else if (dDown) this.onAction({ type: 'dir', dx: 0, dy: 1 });
          else if (dLeft) this.onAction({ type: 'dir', dx: -1, dy: 0 });
          else if (dRight) this.onAction({ type: 'dir', dx: 1, dy: 0 });
        }

        const edge = (idx) => pad.buttons[idx]?.pressed && !this.padPrevButtons[idx];
        if (edge(0)) { this._setDevice('gamepad'); this.onAction({ type: 'command', command: 'smart_action' }); }
        if (edge(1)) { this._setDevice('gamepad'); this.onAction({ type: 'cancel' }); }
        if (edge(2)) { this._setDevice('gamepad'); this.onAction({ type: 'command', command: 'attack' }); }
        if (edge(3)) { this._setDevice('gamepad'); this.onAction({ type: 'command', command: 'ignite' }); }
        if (edge(4)) { this._setDevice('gamepad'); this.onAction({ type: 'command', command: 'ztats' }); }
        if (edge(5)) { this._setDevice('gamepad'); this.onAction({ type: 'command', command: 'view' }); }
        if (edge(9)) { this._setDevice('gamepad'); this.onAction({ type: 'command', command: 'quit_save' }); }

        this.padPrevButtons = pad.buttons.map((b) => Boolean(b.pressed));
      }
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  }
}
