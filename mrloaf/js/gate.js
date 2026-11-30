import { soundFX } from './audio.js';
import { loginWithPasscode } from './auth.js';
import { initBokeh } from './shell.js';

const pinDots = document.querySelectorAll('.pin-dot');
const pinError = document.getElementById('pin-error');
const passcodeCard = document.getElementById('passcode-card');
const keyBtns = document.querySelectorAll('.pin-key');
const keyClear = document.getElementById('pin-clear');
const keyBack = document.getElementById('pin-back');

let pinBuffer = '';
let isChecking = false;

function updatePinDots() {
  pinDots.forEach((dot, idx) => {
    const filled = idx < pinBuffer.length;
    dot.classList.toggle('bg-burgundy', filled);
    dot.classList.toggle('border-burgundy', filled);
    dot.classList.toggle('scale-110', filled);
    dot.classList.toggle('bg-transparent', !filled);
    dot.classList.toggle('border-gold/60', !filled);
  });
}

function showError(msg) {
  pinError.textContent = msg;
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
  pinError.textContent = '';
  pinBuffer += digit;
  soundFX.playKeyNote(pinBuffer.length - 1);
  updatePinDots();

  if (pinBuffer.length === 4) {
    isChecking = true;
    try {
      const res = await loginWithPasscode(pinBuffer);
      if (res.ok && res.redirect) {
        if (res.role !== 'decoy') soundFX.playUnlockHarp();
        setTimeout(() => {
          window.location.href = res.redirect;
        }, 130);
        return;
      }
      showError(res.error || 'Incorrect code');
    } catch (_) {
      showError('Error');
    } finally {
      isChecking = false;
    }
  }
}

keyBtns.forEach(btn => btn.addEventListener('click', () => handlePinDigit(btn.dataset.digit)));
keyClear?.addEventListener('click', () => {
  if (isChecking) return;
  pinBuffer = '';
  pinError.textContent = '';
  updatePinDots();
});
keyBack?.addEventListener('click', () => {
  if (isChecking) return;
  pinBuffer = pinBuffer.slice(0, -1);
  pinError.textContent = '';
  updatePinDots();
});

window.addEventListener('keydown', (e) => {
  if (/^[0-9]$/.test(e.key)) handlePinDigit(e.key);
  else if (e.key === 'Backspace' && !isChecking) {
    pinBuffer = pinBuffer.slice(0, -1);
    updatePinDots();
  } else if (e.key === 'Escape' && !isChecking) {
    pinBuffer = '';
    updatePinDots();
  }
});

initBokeh();
