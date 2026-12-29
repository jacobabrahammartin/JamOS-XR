/* #region Prepare a separate GitHub Pages distribution */
import assert from "node:assert/strict";
import { readFile, writeFile, copyFile, readdir, lstat } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const defaultSite = fileURLToPath(new URL("../../site/", import.meta.url));
const storageAdapter = fileURLToPath(new URL("./preview-storage.js", import.meta.url));
const byteLimit = 1_000_000_000;
const read = (root, file) => readFile(join(root, file), "utf8");
const write = (root, file, contents) => writeFile(join(root, file), contents, "utf8");
const replaceOnce = (contents, token, replacement) => {
    assert.equal(contents.split(token).length, 2, "Expected one deployment marker: " + token);
    return contents.replace(token, replacement);
};
async function inventory(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const results = await Promise.all(entries.map(async entry => {
        const path = join(directory, entry.name);
        assert(!entry.isSymbolicLink(), "Pages distribution contains a symlink: " + path);
        return entry.isDirectory() ? inventory(path) : { files: 1, bytes: (await lstat(path)).size };
    }));
    return results.reduce((total, part) => ({
        files: total.files + part.files,
        bytes: total.bytes + part.bytes,
    }), { files: 0, bytes: 0 });
}
export async function preparePreview({ site = defaultSite, commit }) {
    assert.match(commit, /^[0-9a-f]{40}$/, "A full source commit SHA is required");
    const root = resolve(site);
    const manifest = JSON.parse(await read(root, "manifest.webmanifest"));
    const index = await read(root, "index.html");
    const launchRelative = "src/web/pwa/JamOSPwaLaunch.js";
    const launcher = await read(root, launchRelative);
    assert.equal(manifest.id, "./");
    assert.equal(manifest.scope, "./");
    assert.equal(manifest.start_url, "./?launch=app");
    assert.equal(manifest.display, "fullscreen");
    const previewManifest = {
        ...manifest, name: "JamOS XR Preview", short_name: "JamOS Preview",
        description: "Test build of the JamOS XR spatial portfolio.",
    };
    const previewIndex = replaceOnce(index, "<head>",
        '<head>\n    <script src="./preview-storage.js"></script>\n    <meta name="robots" content="noindex, nofollow" />');
    const previewTitle = replaceOnce(previewIndex, "<title>jamOS • Three.js Edition</title>",
        "<title>JamOS XR Preview • Three.js Edition</title>");
    const entryScriptPattern = /<script type="module" src="(\.\/src\/main\.js\?v=[^"]+)"><\/script>/;
    const entryScriptMatch = previewTitle.match(entryScriptPattern);
    assert.equal(entryScriptMatch?.length ?? 0, 2, "Expected one deployment entry module marker");
    const entryModuleUrl = entryScriptMatch[1];
    const deploymentEntryModuleUrl = entryModuleUrl.replace(/\\?v=[^&"]*/, "?v=" + commit);
    const guardedIndex = previewTitle.replace(entryScriptPattern,
        '<script type="module">window.__JAMOS_PREVIEW_STORAGE_READY__ === true ? await import("' + deploymentEntryModuleUrl + '") : document.body.replaceChildren(Object.assign(document.createElement("p"), { textContent: "Preview storage could not be isolated. Open this preview in a separate browser profile.", style: "color: white; padding: 24px" }));</script>');
    const previewLauncher = launcher.replaceAll("JamOS XR", "JamOS XR Preview");
    await Promise.all([
        write(root, "manifest.webmanifest", JSON.stringify(previewManifest, null, 2) + "\n"),
        write(root, "index.html", guardedIndex),
        write(root, launchRelative, previewLauncher),
        copyFile(storageAdapter, join(root, "preview-storage.js")),
        write(root, "preview-info.json", JSON.stringify({
            sourceRepository: "jacobabrahammartin/JamOS-XR",
            sourceBranch: "feature/handheld-portrait",
            sourceCommit: commit,
            channel: "preview",
        }, null, 2) + "\n"),
    ]);
    const totals = await inventory(root);
    assert(totals.bytes < byteLimit, `GitHub Pages preview exceeds 1 GB: ${totals.bytes} bytes`);
    return totals;
}

const script = process.argv[1] && resolve(process.argv[1]);
script === fileURLToPath(import.meta.url) && await preparePreview({
    site: process.argv[2] ?? defaultSite,
    commit: process.argv[3] ?? "",
}).then(totals => console.log(JSON.stringify(totals)));
/* #endregion */
