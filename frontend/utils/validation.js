// utils/validation.js
// Form validation for the "Log a Line" screen. Returns an object of error messages;
// an empty object means the form is valid.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Accept "1,93" or "1.93" and return a number (NaN if it is not numeric).
export function parseNumber(text) {
  if (typeof text !== 'string') return NaN;
  const cleaned = text.trim().replace(',', '.');
  if (cleaned === '' || !/^-?\d*\.?\d+$/.test(cleaned)) return NaN;
  return Number(cleaned);
}

export function validateEntry(values) {
  const errors = {};

  // Required text fields
  if (values.game.trim().length < 3) {
    errors.game = 'Enter the game (at least 3 characters), e.g. PHI @ DET.';
  }
  if (values.pick.trim().length < 2) {
    errors.pick = 'Enter your pick (at least 2 characters), e.g. DET -1.5.';
  }

  // Line is optional (moneylines have none) but must be a number if it is filled in.
  if (values.line.trim() !== '' && Number.isNaN(parseNumber(values.line))) {
    errors.line = 'Line must be a number, e.g. -1.5 or 219.5.';
  }

  // Underdog multiplier: a decimal greater than 1 (e.g. 1.93).
  const mult = parseNumber(values.multiplier);
  if (values.multiplier.trim() === '') {
    errors.multiplier = 'Enter the Underdog multiplier, e.g. 1.93.';
  } else if (Number.isNaN(mult) || mult <= 1 || mult > 100) {
    errors.multiplier = 'Multiplier must be a number above 1 (for example 1.93).';
  }

  // Stake: a positive amount, capped to keep the example realistic.
  const stake = parseNumber(values.stake);
  if (values.stake.trim() === '') {
    errors.stake = 'Enter a stake in dollars.';
  } else if (Number.isNaN(stake) || stake <= 0) {
    errors.stake = 'Stake must be more than $0.';
  } else if (stake > 1000) {
    errors.stake = 'Stake cannot be more than $1,000.';
  }

  // Email is optional, but if it is typed it has to look like an email address.
  if (values.email.trim() !== '' && !EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'That email address does not look valid.';
  }

  return errors;
}
