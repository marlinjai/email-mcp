/**
 * server.json is what the release workflow publishes to the official MCP Registry.
 * The registry entry must describe the npm package the same release publishes, so
 * its versions and names have to match package.json exactly.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const server = JSON.parse(fs.readFileSync(path.join(root, 'server.json'), 'utf8'));

describe('server.json (MCP Registry entry)', () => {
  it('has the same name as package.json "mcpName"', () => {
    expect(server.name).toBe(pkg.mcpName);
  });

  it('has the same version as package.json, at the top and for the npm package', () => {
    expect(server.version).toBe(pkg.version);
    const npm = server.packages.find((p: { registryType: string }) => p.registryType === 'npm');
    expect(npm.identifier).toBe(pkg.name);
    expect(npm.version).toBe(pkg.version);
  });
});
