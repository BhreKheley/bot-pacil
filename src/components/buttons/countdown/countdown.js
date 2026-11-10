import countdownButtonHandler from '../../../handlers/countdownButtons.js';

export default [
  {
    name: 'countdown',
    execute: countdownButtonHandler,
  },
  {
    name: 'countdown_pause',
    execute: countdownButtonHandler,
  },
  {
    name: 'countdown_cancel',
    execute: countdownButtonHandler,
  },
];
