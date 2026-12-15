import { describe, it, expect } from 'vitest';
import { PassThrough } from 'node:stream';
import { createPrompts, InputEndedError } from '../../src/setup/prompts.js';

function streams() {
  const input = new PassThrough() as PassThrough & { setRawMode?: (m: boolean) => void; rawMode?: boolean };
  const output = new PassThrough();
  let written = '';
  output.on('data', (d) => (written += d.toString()));
  return { input, output, written: () => written };
}

describe('wizard prompts', () => {
  it('answers every question from piped input that arrives all at once', async () => {
    const { input, output } = streams();
    const p = createPrompts(input, output);
    input.write('4\njane@example.com\n\nn\n');
    expect(await p.askChoice('Provider:', [
      { name: 'a', value: 'a' }, { name: 'b', value: 'b' }, { name: 'c', value: 'c' }, { name: 'imap', value: 'imap' },
    ])).toBe('imap');
    expect(await p.askText('Email address:')).toBe('jane@example.com');
    expect(await p.askText('IMAP port:', '993')).toBe('993');
    expect(await p.askConfirm('Use TLS?', true)).toBe(false);
    p.close();
  });

  it('reads the password as a line when the input has no raw mode', async () => {
    const { input, output, written } = streams();
    const p = createPrompts(input, output);
    input.write('jane@example.com\nsecret\nWork\n');
    expect(await p.askText('Email address:')).toBe('jane@example.com');
    expect(await p.askPassword('Password:')).toBe('secret');
    expect(await p.askText('Account name:')).toBe('Work');
    expect(written()).toContain('Password:');
    p.close();
  });

  it('fails with InputEndedError when the input ends before the question is answered', async () => {
    const { input, output } = streams();
    const p = createPrompts(input, output);
    input.end('only-one\n');
    expect(await p.askText('First:')).toBe('only-one');
    await expect(p.askText('Second:')).rejects.toBeInstanceOf(InputEndedError);
  });

  it('finishes a raw-mode password that arrives in one chunk with its Enter', async () => {
    const { input, output, written } = streams();
    const modes: boolean[] = [];
    input.setRawMode = (m: boolean) => { modes.push(m); };
    const p = createPrompts(input, output);
    const answer = p.askPassword('Password:');
    input.write('secret\r');
    expect(await answer).toBe('secret');
    expect(modes).toEqual([true, false]);
    expect(written()).toContain('******');
    expect(written()).not.toContain('secret');
  });

  it('keeps answers typed after the password in the same chunk for the next questions', async () => {
    const { input, output } = streams();
    input.setRawMode = () => {};
    const p = createPrompts(input, output);
    const answer = p.askPassword('Password:');
    input.write('pw\r\nn\rWork\r');
    expect(await answer).toBe('pw');
    expect(await p.askConfirm('Configure SMTP?')).toBe(false);
    expect(await p.askText('Account name:')).toBe('Work');
    p.close();
  });

  it('handles backspace inside a raw-mode chunk', async () => {
    const { input, output } = streams();
    input.setRawMode = () => {};
    const p = createPrompts(input, output);
    const answer = p.askPassword('Password:');
    input.write('secrex\u007ft\r');
    expect(await answer).toBe('secret');
  });
});
