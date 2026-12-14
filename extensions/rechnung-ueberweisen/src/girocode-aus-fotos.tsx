import { Action, ActionPanel, Detail, environment } from "@raycast/api";
import { useEffect, useState } from "react";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { InvoiceForm } from "./rechnung-ueberweisen";
import { decodePhoto } from "./girofoto";

const run = promisify(execFile);
const script = `
on run argv
  set dest to (POSIX file (item 1 of argv)) as alias
  with timeout of 120 seconds
    tell application "Photos"
      set chosen to get selection
      if (count of chosen) is not 1 then return "selection"
      export chosen to dest without using originals
    end tell
  end timeout
  return "ok"
end run`;

async function readPhoto() {
  const dir = await mkdtemp(path.join(os.tmpdir(), "girofoto-"));
  try {
    const result = await run("/usr/bin/osascript", ["-e", script, dir], { timeout: 130000 }).catch((e) => {
      throw Error(String(e).includes("-1743")
        ? "Bitte unter Systemeinstellungen → Datenschutz & Sicherheit → Automation den Zugriff auf Fotos erlauben."
        : "Fotos konnte das Bild nicht exportieren. Bitte iCloud-Download und Zugriff auf Fotos prüfen.");
    });
    if (result.stdout.trim() !== "ok") throw Error("Bitte genau ein Bild in Apple Fotos markieren.");
    const files = (await readdir(dir, { withFileTypes: true })).filter(f =>
      f.isFile() && /\.(jpe?g|heic|heif|png|tiff?|webp|avif)$/i.test(f.name));
    if (files.length !== 1) throw Error("Bitte ein einzelnes Standbild auswählen.");
    const { stdout } = await run("/usr/bin/swift", [path.join(environment.assetsPath, "girofoto.swift"),
      path.join(dir, files[0].name)], { timeout: 90000 }).catch((e) => {
      throw Error("Bildanalyse fehlgeschlagen. " + String(e.stderr || e.message).slice(0, 250));
    });
    return decodePhoto(JSON.parse(stdout));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export default function GiroPhotoCommand() {
  const [attempt, retry] = useState(0);
  const [photo, setPhoto] = useState<ReturnType<typeof decodePhoto>>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setError("");
    void readPhoto().then(data => { if (active) setPhoto(data); })
      .catch(e => { if (active) setError(e.message || "Foto konnte nicht gelesen werden."); });
    return () => { active = false; };
  }, [attempt]);
  if (photo) return <InvoiceForm sourceGiroPhoto={photo} />;
  return <Detail isLoading={!error} markdown={error || "GiroCode aus Apple Fotos wird gelesen …"}
    actions={error ? <ActionPanel><Action title="Erneut versuchen" onAction={() => retry(n => n + 1)} /></ActionPanel> : undefined} />;
}
