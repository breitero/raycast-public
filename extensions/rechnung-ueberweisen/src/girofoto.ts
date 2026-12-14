export function decodePhoto(codes: string[]) {
  const epc = [...new Set(codes.map(s => s.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trimEnd())
    .filter(s => s.startsWith("BCD\n")))];
  if (!epc.length) throw Error(codes.length ? "Kein SEPA-GiroCode gefunden." : "Kein QR-Code erkannt. Bitte ein schärferes Foto oder einen Ausschnitt wählen.");
  if (epc.length !== 1) throw Error("Mehrere GiroCodes gefunden. Bitte das Bild auf genau einen Code zuschneiden.");
  const lines = epc[0].split("\n");
  const [, version, charset, service, , recipient, iban, eur = "", , ref = "", text = ""] = lines;
  if (!/^(001|002)$/.test(version) || !/^[1-8]$/.test(charset) || service !== "SCT" ||
      !recipient?.trim() || !iban || lines.length > 12 || (ref && text) ||
      /[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069\ufffd]/.test(epc[0]))
    throw Error("Unvollständiger oder widersprüchlicher GiroCode.");
  if (eur && (!/^EUR\d{1,9}(\.\d{1,2})?$/.test(eur) || Number(eur.slice(3)) <= 0))
    throw Error("Ungültiger Eurobetrag im GiroCode.");
  return { recipient: recipient.trim(), iban: iban.trim(), amount: eur.slice(3).replace(".", ","), purpose: (ref || text).trim() };
}
