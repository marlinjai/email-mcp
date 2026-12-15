// Minimal, dependency-free interactive prompts built on node:readline.
//
// Replaces `inquirer`, whose list/rawlist prompts redraw via ANSI cursor
// movement and terminal-capability queries. That rendering hung silently
// (no output, no error) for at least one real terminal; see
// docs/plans/2026-08-27-spam-report-and-block-rules.md for the
// investigation. Plain line-buffered readline has no raw-mode redraw step,
// so there is no equivalent failure mode: worst case, the user sees the
// question text and types an answer.
import readline from 'node:readline';
import { stdin, stdout } from 'node:process';
import type { Readable, Writable } from 'node:stream';

const CTRL_C = '\u0003';
const CTRL_D = '\u0004';
const BACKSPACE = '\u007f';

/** Thrown when the input ends (Ctrl-D, or piped answers run out) before a question was answered. */
export class InputEndedError extends Error {
  constructor() {
    super('The input ended before every question was answered.');
    this.name = 'InputEndedError';
  }
}

type RawInput = Readable & { setRawMode?: (mode: boolean) => unknown };

export interface Prompts {
  askText(message: string, defaultValue?: string): Promise<string>;
  askValidated(message: string, defaultValue: string | undefined, validate: (value: string) => true | string): Promise<string>;
  askConfirm(message: string, defaultValue?: boolean): Promise<boolean>;
  askChoice<T extends string>(message: string, choices: Array<{ name: string; value: T }>): Promise<T>;
  askPassword(message: string): Promise<string>;
  close(): void;
}

/**
 * Prompts over the given streams. Answers are read from one line queue: a
 * line that arrives before its question (piped input, or typing ahead) waits
 * in the queue instead of being dropped, which is what readline's own
 * question() does with lines that arrive while no question is pending.
 */
export function createPrompts(input: RawInput, output: Writable): Prompts {
  let rl: readline.Interface | null = null;
  const queued: string[] = [];
  const waiting: Array<{ resolve: (line: string) => void; reject: (error: Error) => void }> = [];
  let ended = false;

  function getInterface(): readline.Interface {
    if (rl) return rl;
    const created = readline.createInterface({ input, output });
    created.on('line', (line) => {
      const next = waiting.shift();
      if (next) next.resolve(line);
      else queued.push(line);
    });
    // Ctrl-C at a line prompt cancels the wizard, as it does at the password
    // prompt; without a listener readline would close, which reads as the
    // input having ended.
    created.on('SIGINT', () => {
      output.write('\n');
      process.exit(130);
    });
    created.on('close', () => {
      // A close we asked for (password raw mode, or the end of the wizard)
      // is not the end of the input.
      if (created !== rl) return;
      rl = null;
      ended = true;
      for (const w of waiting.splice(0)) w.reject(new InputEndedError());
    });
    rl = created;
    return created;
  }

  function close(): void {
    const current = rl;
    rl = null;
    current?.close();
  }

  function nextLine(message: string): Promise<string> {
    const current = getInterface();
    current.setPrompt(message);
    current.prompt();
    if (queued.length > 0) {
      const line = queued.shift()!;
      output.write('\n');
      return Promise.resolve(line);
    }
    if (ended) return Promise.reject(new InputEndedError());
    return new Promise((resolve, reject) => waiting.push({ resolve, reject }));
  }

  async function askText(message: string, defaultValue?: string): Promise<string> {
    const suffix = defaultValue ? ` (${defaultValue})` : '';
    const answer = await nextLine(`${message}${suffix} `);
    const trimmed = answer.trim();
    return trimmed.length > 0 ? trimmed : (defaultValue ?? '');
  }

  async function askValidated(
    message: string,
    defaultValue: string | undefined,
    validate: (value: string) => true | string,
  ): Promise<string> {
    for (;;) {
      const value = await askText(message, defaultValue);
      const result = validate(value);
      if (result === true) return value;
      output.write(`  ${result}\n`);
    }
  }

  async function askConfirm(message: string, defaultValue = false): Promise<boolean> {
    const suffix = defaultValue ? 'Y/n' : 'y/N';
    const answer = await askText(`${message} (${suffix})`);
    if (!answer) return defaultValue;
    return /^y/i.test(answer);
  }

  async function askChoice<T extends string>(
    message: string,
    choices: Array<{ name: string; value: T }>,
  ): Promise<T> {
    output.write(`${message}\n`);
    choices.forEach((c, i) => output.write(`  ${i + 1}) ${c.name}\n`));
    for (;;) {
      const answer = await askText('Enter a number:');
      const idx = parseInt(answer, 10) - 1;
      if (idx >= 0 && idx < choices.length) return choices[idx].value;
      output.write(`  Please enter a number between 1 and ${choices.length}.\n`);
    }
  }

  /**
   * Masked password input via raw-mode keypress echo ('*' per character).
   * Falls back to plain (visible) line input when the stream does not support
   * raw mode (e.g. piped input), never hanging on a capability it lacks.
   *
   * Deliberately does NOT gate on `input.isTTY`: that flag can be falsy in
   * some real interactive terminals depending on how the process was
   * launched (observed via npx, in a genuinely interactive session where
   * the OS terminal itself was still echoing keystrokes normally); trusting
   * it caused a real password to be echoed in plaintext instead of masked.
   * Attempting setRawMode directly and catching the failure is the reliable
   * signal; the flag is not.
   *
   * Input is handled character by character: a paste, or a terminal that
   * delivers several keystrokes at once, arrives as one chunk, and an Enter
   * inside that chunk must still finish the password.
   */
  function askPassword(message: string): Promise<string> {
    if (queued.length > 0 || ended) {
      // Answers already read as lines (piped input) are used as lines.
      output.write(`${message} `);
      if (queued.length > 0) {
        output.write('\n');
        return Promise.resolve(queued.shift()!);
      }
      return Promise.reject(new InputEndedError());
    }

    // Release the line interface's grip on the input before switching to raw
    // mode; its own keypress listeners would otherwise see the same bytes.
    close();

    let rawModeOk = typeof input.setRawMode === 'function';
    if (rawModeOk) {
      try {
        input.setRawMode!(true);
      } catch {
        rawModeOk = false;
      }
    }
    if (!rawModeOk) return nextLine(`${message} `);

    output.write(`${message} `);
    return new Promise((resolve) => {
      let value = '';
      input.resume();
      input.setEncoding('utf8');

      const finish = () => {
        input.setRawMode!(false);
        input.pause();
        input.removeListener('data', onData);
        output.write('\n');
      };

      const onData = (chunk: string) => {
        for (const [index, char] of [...chunk].entries()) {
          switch (char) {
            case '\n':
            case '\r':
            case CTRL_D: {
              finish();
              // Whatever was typed or pasted after the Enter answers the next
              // questions: hand it back to the input for the line interface.
              const rest = [...chunk].slice(index + 1).join('').replace(/^\n/, '');
              if (rest) input.unshift(rest);
              resolve(value);
              return;
            }
            case CTRL_C:
              finish();
              process.exit(130);
              return;
            case BACKSPACE:
            case '\b':
              if (value.length > 0) {
                value = value.slice(0, -1);
                output.write('\b \b');
              }
              break;
            default:
              value += char;
              output.write('*');
          }
        }
      };

      input.on('data', onData);
    });
  }

  return { askText, askValidated, askConfirm, askChoice, askPassword, close };
}

const terminal = createPrompts(stdin, stdout);

export const askText = terminal.askText;
export const askValidated = terminal.askValidated;
export const askConfirm = terminal.askConfirm;
export const askChoice = terminal.askChoice;
export const askPassword = terminal.askPassword;

/** Closes the terminal prompts. Call once, when the CLI is done prompting. */
export function closePrompts(): void {
  terminal.close();
}
