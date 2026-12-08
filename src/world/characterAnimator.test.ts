import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNextComboStep,
  resolveCharacterAnimState,
  type CharacterAnimContext,
} from './characterAnimator';

function baseCtx(overrides: Partial<CharacterAnimContext> = {}): CharacterAnimContext {
  return {
    speedRatio: 0,
    distanceMoved: 0,
    isGrounded: true,
    vy: 0,
    yOffset: 0,
    landingTimer: 0,
    dodgeTimer: 0,
    windDashTimer: 0,
    hitTimer: 0,
    hitDirX: 0,
    hitDirZ: 1,
    deathTimer: 0,
    isDead: false,
    isGathering: false,
    attackTimer: 0,
    attackDuration: 0.36,
    comboStep: 1,
    castKind: 'none',
    castTimer: 0,
    castDuration: 0.3,
    elapsed: 0,
    ...overrides,
  };
}

test('computeNextComboStep cycles 1 -> 2 -> 3 -> 1 within window and resets when expired', () => {
  assert.equal(computeNextComboStep(1, 0), 1);
  assert.equal(computeNextComboStep(1, 0.4), 2);
  assert.equal(computeNextComboStep(2, 0.4), 3);
  assert.equal(computeNextComboStep(3, 0.4), 1);
  assert.equal(computeNextComboStep(3, 0), 1);
});

test('resolveCharacterAnimState handles priority order from death/hit/cast/attack/dodge/jump/locomotion', () => {
  assert.equal(resolveCharacterAnimState(baseCtx()), 'idle');
  assert.equal(resolveCharacterAnimState(baseCtx({ speedRatio: 0.35 })), 'walk');
  assert.equal(resolveCharacterAnimState(baseCtx({ speedRatio: 0.9 })), 'run');
  assert.equal(resolveCharacterAnimState(baseCtx({ speedRatio: 1.4 })), 'sprint');
  assert.equal(resolveCharacterAnimState(baseCtx({ isGrounded: false, vy: 4 })), 'jump');
  assert.equal(resolveCharacterAnimState(baseCtx({ isGrounded: false, vy: -3 })), 'fall');
  assert.equal(resolveCharacterAnimState(baseCtx({ landingTimer: 0.1 })), 'landing');
  assert.equal(resolveCharacterAnimState(baseCtx({ dodgeTimer: 0.15 })), 'dodge');
  assert.equal(resolveCharacterAnimState(baseCtx({ attackTimer: 0.2, comboStep: 2 })), 'attack_2');
  assert.equal(
    resolveCharacterAnimState(baseCtx({ castKind: 'fireball', castTimer: 0.2, attackTimer: 0.1 })),
    'cast_fireball'
  );
  assert.equal(
    resolveCharacterAnimState(baseCtx({ hitTimer: 0.1, attackTimer: 0.2 })),
    'hit'
  );
  assert.equal(
    resolveCharacterAnimState(baseCtx({ isDead: true, hitTimer: 0.1 })),
    'death'
  );
});
