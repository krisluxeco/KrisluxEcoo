import { strToU8, zip } from "fflate";
import { api } from "@/components/admin/ui";

/** Reads one file. Returns null if it no longer exists; any other problem stops the export. */
async function read(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error();
      return new Uint8Array(await res.arrayBuffer());
    } catch {
      if (attempt === 3) throw new Error("A file could not be downloaded, so the ZIP was not made. Check your connection and try again.");
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

/** Downloads one completed order as a ZIP. Returns the number of files that were missing from storage. */
export async function downloadOrderZip(id, onProgress) {
  const { name, files, documents, summary } = await api(`/api/admin/archive/${id}`);
  const todo = [...documents.map((d) => ({ path: d.path, url: `/api/orders/${id}/documents?type=${d.type}` })), ...files];
  const content = { "order-details.txt": strToU8(`\uFEFF${summary}`) };
  const missing = [];
  let done = 0;
  onProgress(0, todo.length);
  const worker = async () => {
    for (let f = todo.shift(); f; f = todo.shift()) {
      const bytes = await read(f.url);
      if (bytes) content[f.path] = bytes;
      else missing.push(f.path);
      onProgress(++done, documents.length + files.length);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (missing.length) content["missing-files.txt"] = strToU8(missing.join("\r\n"));

  // Photos, videos and PDFs are already compressed, so they are only packed together.
  const bytes = await new Promise((resolve, reject) => zip(content, { level: 0 }, (err, out) => (err ? reject(new Error("The ZIP could not be made. Please try again.")) : resolve(out))));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/zip" }));
  Object.assign(document.createElement("a"), { href: url, download: `${name}.zip` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  await api(`/api/admin/archive/${id}`, "PATCH", { files: files.length });
  return missing.length;
}
