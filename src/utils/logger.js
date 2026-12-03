/**
 * Logger utility with colored output
 */

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const BLUE = '\x1b[34m';
const CYAN = '\x1b[36m';
const DIM = '\x1b[2m';

export const logger = {
  info(msg) {
    console.log(`${BLUE}ℹ${RESET} ${msg}`);
  },

  success(msg) {
    console.log(`${GREEN}✔${RESET} ${msg}`);
  },

  warn(msg) {
    console.log(`${YELLOW}⚠${RESET} ${msg}`);
  },

  error(msg) {
    console.error(`${RED}✖${RESET} ${msg}`);
  },

  step(msg) {
    console.log(`${CYAN}▸${RESET} ${msg}`);
  },

  title(msg) {
    console.log(`\n${BOLD}${msg}${RESET}\n`);
  },

  dim(msg) {
    console.log(`${DIM}  ${msg}${RESET}`);
  },

  blank() {
    console.log('');
  },

  banner() {
    console.log(`
${BOLD}${GREEN} ____  _                 _        _    ____  _  __
/ ___|(_)_ __ ___  _ __ | | ___  / \\  |  _ \\| |/ /
\\___ \\| | '_ \` _ \\| '_ \\| |/ _ \\/  _  \\| |_) | ' /
 ___) | | | | | | | |_) | |  __/ /_/ \\ |  __/| . \\
|____/|_|_| |_| |_| .__/|_|\\___\\/   \\_\\|_|   |_|\\_\\
                   |_|${RESET}
${DIM}  Build Android APKs without Android Studio${RESET}
`);
  },
};
