#!/usr/bin/env node
/**
 * Concatenate rendered MP4 chunks and mux with two-pass EBU R128 loudnorm (-14 LUFS).
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { execFileSync, spawn } from "node:child_process";

function runFfmpegCapture(args) {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    p.stderr.on("data", (d) => (stderr += d.toString("utf8")));
    p.on("error", reject);
    p.on("close", (code) => {
      if (code === 0) resolve(stderr);
      else reject(new Error(`ffmpeg exited ${code}:\n${stderr.slice(-800)}`));
    });
  });
}

async function main() {
  const chunksDir = path.resolve(process.argv[2] || "out/chunks");
  const audioPath = path.resolve(process.argv[3] || "audio/mix.wav");
  const finalPath = path.resolve(process.argv[4] || "out/film.mp4");
  const lufs = -14;

  const files = fs
    .readdirSync(chunksDir)
    .filter((f) => /^chunk_\d+\.mp4$/.test(f))
    .sort();
  if (!files.length) throw new Error(`No chunk_XX.mp4 files in ${chunksDir}`);

  fs.mkdirSync(path.dirname(finalPath), { recursive: true });
  const listPath = path.join(chunksDir, "segs.txt");
  fs.writeFileSync(listPath, files.map((f) => `file '${f}'`).join("\n") + "\n");

  const mergedVideo = path.join(chunksDir, "merged_video.mp4");
  execFileSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", "-movflags", "+faststart", mergedVideo],
    { stdio: "inherit" }
  );

  const stderr = await runFfmpegCapture([
    "-hide_banner",
    "-i",
    audioPath,
    "-af",
    `loudnorm=I=${lufs}:TP=-1.0:LRA=11:print_format=json`,
    "-f",
    "null",
    "-",
  ]);
  const match = stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
  let af = "aformat=sample_rates=48000:channel_layouts=stereo,apad";
  if (match) {
    const m = JSON.parse(match[0]);
    if (Number.isFinite(Number(m.input_i)) && Number(m.input_i) > -70) {
      af =
        `loudnorm=I=${lufs}:TP=-1.0:LRA=11:linear=true` +
        `:measured_I=${m.input_i}:measured_TP=${m.input_tp}` +
        `:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}` +
        `:offset=${m.target_offset},aformat=sample_rates=48000:channel_layouts=stereo,apad`;
    }
  }

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      mergedVideo,
      "-i",
      audioPath,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c:v",
      "copy",
      "-af",
      af,
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-ar",
      "48000",
      "-ac",
      "2",
      "-shortest",
      "-movflags",
      "+faststart",
      finalPath,
    ],
    { stdio: "inherit" }
  );
  console.log(`Merged & muxed -> ${finalPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
