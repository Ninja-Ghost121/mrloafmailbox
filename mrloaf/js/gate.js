import { soundFX } from './audio.js';
import { loginWithPasscode } from './auth.js';
import { refreshAmbientFX } from './shell.js';

const pinDots = document.querySelectorAll('.pin-dot');
const pinError = document.getElementById('pin-error');
const passcodeCard = document.getElementById('passcode-card');
const keyBtns = document.querySelectorAll('.key-btn');
const keyClear = document.getElementById('key-clear');
const keyBack = document.getElementById('key-back');

let pinBuffer = '';
let isChecking = false;

function updatePinDots() {
  pinDots.forEach((dot, idx) => {
    const filled = idx < pinBuffer.length;
    dot.classList.toggle('bg-burgundy', filled);
    dot.classList.toggle('border-gold', filled);
    dot.classList.toggle('scale-110', filled);
  });
}

function showError(msg) {
  pinError.textContent = msg;
  pinError.classList.remove('opacity-0');
  passcodeCard.classList.remove('animate-shake');
  void passcodeCard.offsetWidth;
  passcodeCard.classList.add('animate-shake');
  setTimeout(() => {
    pinBuffer = '';
    updatePinDots();
  }, 340);
}

async function handlePinDigit(digit) {
  if (isChecking || pinBuffer.length >= 4) return;
  pinBuffer += digit;
  soundFX.playKeyNote(pinBuffer.length - 1);
  pinError.classList.add('opacity-0');
  updatePinDots();

  if (pinBuffer.length === 4) {
    isChecking = true;
    try {
      const res = await loginWithPasscode(pinBuffer);
      if (res.ok && res.redirect) {
        if (res.role !== 'decoy') soundFX.playUnlockHarp();
        setTimeout(() => {
          window.location.href = res.redirect;
        }, 160);
        return;
      }
      showError(res.error || 'Wrong passcode');
    } catch (_) {
      showError('Connection error');
    } finally {
      isChecking = false;
    }
  }
}

keyBtns.forEach(btn => btn.addEventListener('click', () => handlePinDigit(btn.dataset.key)));
keyClear?.addEventListener('click', () => {
  if (isChecking) return;
  pinBuffer = '';
  updatePinDots();
});
keyBack?.addEventListener('click', () => {
  if (isChecking) return;
  pinBuffer = pinBuffer.slice(0, -1);
  updatePinDots();
});

window.addEventListener('keydown', (e) => {
  if (/^[0-9]$/.test(e.key)) handlePinDigit(e.key);
  else if (e.key === 'Backspace' && !isChecking) {
    pinBuffer = pinBuffer.slice(0, -1);
    updatePinDots();
  }
});

refreshAmbientFX(false);
