// Ported from the repo smoke suite (sections 45a + 45b) — pen-activity
// window and contact-size classifier (pen-less tablets). Both modules hold
// session state, so every scenario resets first.

import { beforeEach, describe, expect, it } from 'vitest';
import {
  PALM_MIN_CONTACT_PX,
  noteContactSize,
  notePenActivity,
  palmRejectsTouch,
  palmSizedContact,
  penSeenThisSession,
  resetContactSizeCalibration,
  resetPenActivity,
} from '../../src/core/palmRejection';

beforeEach(() => {
  resetPenActivity();
  resetContactSizeCalibration();
});

describe('pen-activity window', () => {
  it('no pen ever seen → touch draws', () => {
    expect(palmRejectsTouch(1000)).toBe(false);
  });
  it('penSeen false before any pen', () => {
    expect(penSeenThisSession()).toBe(false);
  });
  it('pen seen → touch rejected within window', () => {
    notePenActivity(1000);
    expect(palmRejectsTouch(1000 + 2499)).toBe(true);
  });
  it('window lapses → finger draws again', () => {
    notePenActivity(1000);
    expect(palmRejectsTouch(1000 + 2500)).toBe(false);
  });
  it('penSeen stays true after window lapse (strict basis)', () => {
    notePenActivity(1000);
    palmRejectsTouch(1000 + 2500);
    expect(penSeenThisSession()).toBe(true);
  });
  it('hover refreshes window (mid-writing pause)', () => {
    notePenActivity(5000);
    expect(palmRejectsTouch(5000 + 2000)).toBe(true);
  });
  it('still lapses after pen rests', () => {
    notePenActivity(5000);
    expect(palmRejectsTouch(5000 + 2500)).toBe(false);
  });
  it('reset returns to finger drawing + clears penSeen', () => {
    notePenActivity(1000);
    resetPenActivity();
    expect(palmRejectsTouch(99999)).toBe(false);
    expect(penSeenThisSession()).toBe(false);
  });
});

describe('contact-size classifier (pen-less tablets)', () => {
  it('palm line is 110px', () => {
    expect(PALM_MIN_CONTACT_PX).toBe(110);
  });

  it('uncalibrated → palm-sized contact not rejected', () => {
    expect(palmSizedContact(280)).toBe(false);
  });

  it('size not reported (1px) never calibrates', () => {
    noteContactSize(1);
    expect(palmSizedContact(280)).toBe(false);
  });

  it('small seen alone, still no rejection', () => {
    noteContactSize(20);
    expect(palmSizedContact(280)).toBe(false);
  });

  it('gap contact (89–109px) is neither bucket', () => {
    noteContactSize(20);
    noteContactSize(100);
    expect(palmSizedContact(280)).toBe(false);
  });

  it('palm contact rejected once calibrated (calibrates in one event)', () => {
    noteContactSize(20);
    noteContactSize(100);
    noteContactSize(280); // palm lands — rejected AND calibrates in one event
    expect(palmSizedContact(280)).toBe(true);
  });

  it('finger + stylus still draw after calibration', () => {
    noteContactSize(20);
    noteContactSize(100);
    noteContactSize(280);
    expect(palmSizedContact(70)).toBe(false);
    expect(palmSizedContact(20)).toBe(false);
  });

  it('second palm rejected immediately', () => {
    noteContactSize(20);
    noteContactSize(100);
    noteContactSize(280);
    expect(palmSizedContact(200)).toBe(true);
  });

  it('reset returns to uncalibrated', () => {
    noteContactSize(20);
    noteContactSize(100);
    noteContactSize(280);
    resetContactSizeCalibration();
    expect(palmSizedContact(280)).toBe(false);
  });
});
