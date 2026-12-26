import { randomUUID } from "node:crypto";
import {
  closeSync, constants, fstatSync, linkSync, lstatSync, openSync, readFileSync, renameSync,
  unlinkSync, writeFileSync, type BigIntStats,
} from "node:fs";
import { dirname, join } from "node:path";

// Only these diagnostics are safe to show. Native errors can contain paths or source text.
export class CliError extends Error {}

function fileError(flag: string, error: unknown): never {
  if (error instanceof CliError) throw error;
  const code = (error as NodeJS.ErrnoException).code;
  const reason = code === "ENOENT" ? "file or directory not found" :
    code === "EACCES" || code === "EPERM" ? "permission denied" :
    code === "EEXIST" ? "file already exists. Use --force to replace it" :
    code === "ENOTDIR" ? "a path component is not a directory" :
    code === "ENOSPC" ? "no space left on device" : "file operation failed";
  throw new CliError(flag + ": " + reason);
}

export function readJson(path: string, flag: string) {
  let stats: BigIntStats;
  let bytes: Buffer;
  try {
    const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
    try {
      stats = fstatSync(fd, { bigint: true });
      if (!stats.isFile()) throw new CliError(flag + ": expected a regular file");
      bytes = readFileSync(fd);
    } finally {
      closeSync(fd);
    }
  } catch (error) {
    fileError(flag, error);
  }

  return { value: decodeJson(bytes, flag), stats };
}

export function decodeJson(bytes: Uint8Array, flag: string): unknown {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new CliError(flag + ": invalid UTF-8. Save the original file as UTF-8");
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    const offset = error instanceof Error ? error.message.match(/position \d+/)?.[0] : undefined;
    throw new CliError(flag + ": invalid JSON" + (offset ? " at " + offset : "") + ". Check brackets, commas and quotes");
  }
}

export function writeOutput(path: string, body: string, inputs: BigIntStats[], force: boolean) {
  // Finish and close a private sibling before exposing the requested filename.
  const temp = join(dirname(path), ".specreplay-" + randomUUID() + ".tmp");
  try {
    const existing = lstatSync(path, { bigint: true, throwIfNoEntry: false });
    if (existing) {
      if (!existing.isFile()) throw new CliError("--output: expected a regular file, not a symlink or directory");
      if (inputs.some(input => input.dev === existing.dev && input.ino === existing.ino)) {
        throw new CliError("--output: cannot replace an input file");
      }
      if (!force) throw new CliError("--output: file already exists. Use --force to replace it");
    }
    const fd = openSync(temp, "wx", 0o600);
    let moved = false;
    try {
      try {
        writeFileSync(fd, body);
      } finally {
        closeSync(fd);
      }
      if (existing) {
        renameSync(temp, path);
        moved = true;
      } else {
        // Linking fails atomically if another writer claimed the destination.
        linkSync(temp, path);
      }
    } finally {
      if (!moved) unlinkSync(temp);
    }
  } catch (error) {
    fileError("--output", error);
  }
}
