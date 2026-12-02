import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const portfolio = fileURLToPath(new URL("../", import.meta.url));
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ignored = /(?:^|\/)(?:\.git|\.agents|\.claude|\.codex|\.venv|venv|node_modules|dist|build|coverage|output|tmp|cache|__pycache__|\.pytest_cache|\.ruff_cache|\.playwright-cli|secrets?|credentials?|private)(?:\/|$)|(?:^|\/)(?:\.env(?:\.|$)|[^/]*(?:secret|credential|token|password)[^/]*\.(?:json|ya?ml|txt)$)/i;
const sourceType = /\.(?:md|txt|html?|css|scss|[cm]?[jt]sx?|py|rb|go|rs|php|java|kt|swift|cs|sql|prisma|toml|ya?ml|json|lock|xml|sh|ps1|svg|png|jpe?g|webp|gif|mp4|webm)$/i;
const metadataFields = ["frontendPath", "backendPath", "localUrl", "liveUrl", "repositoryUrl", "startCommand", "status"];
const artifactPaths = (id) => [
  `src/v2/synced-work/${id}.json`,
  `v2/work/${id}/index.html`,
  `docs/portfolio-sync/${id}.md`,
  `public/portfolio-sync/${id}`,
];

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
}

function tryReadJson(path) {
  try {
    return readJson(path);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return null;
  }
}

function git(directory, ...args) {
  return execFileSync("git", ["--no-optional-locks", "--no-pager", "-C", directory, ...args], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function inside(parent, child) {
  const path = relative(parent, child);
  return path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

function repositoryIdentity(url) {
  return url.trim().replace(/^git@([^:]+):/, "$1/").replace(/^(?:https?|ssh):\/\/(?:git@)?/, "")
    .replace(/(?:\.git)?\/$|\.git$/i, "").toLowerCase();
}

function contentDigest(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function sourceSnapshot(project, state) {
  if (typeof project.name !== "string" || !project.name.trim() || typeof project.path !== "string" ||
    typeof project.rootMarker !== "string" || !project.rootMarker || isAbsolute(project.rootMarker)) {
    throw new Error("Supply a project name, an absolute path and a relative root marker.");
  }
  if (!isAbsolute(project.path)) throw new Error("Project path must be absolute.");
  const root = realpathSync(project.path);
  if (!statSync(root).isDirectory()) throw new Error("Project path must be a directory.");
  const marker = realpathSync(resolve(root, project.rootMarker));
  if (!inside(root, marker) || !statSync(marker).isFile()) throw new Error("Root marker must be a file inside the project.");
  const repo = realpathSync(git(root, "rev-parse", "--show-toplevel").trim());
  const prefix = relative(repo, root).split(sep).join("/");
  if (project.repositoryUrl && repositoryIdentity(git(repo, "remote", "get-url", "origin")) !== repositoryIdentity(project.repositoryUrl)) {
    throw new Error("Git origin differs from the registry repository URL.");
  }
  for (const field of ["frontendPath", "backendPath"]) {
    if (!project[field]) continue;
    if (!isAbsolute(project[field])) throw new Error(`${field} must be absolute.`);
    const location = realpathSync(project[field]);
    if (!inside(root, location) || !statSync(location).isDirectory()) {
      throw new Error(`${field} must point to a directory inside the project.`);
    }
  }
  const scopes = project.gitPaths ?? [prefix || "."];
  if (!Array.isArray(scopes) || !scopes.length || scopes.some((path) => typeof path !== "string" ||
    !path || /^[/:!\\]/.test(path) || path.includes(":") || path.includes("\\") || path.split("/").includes(".."))) {
    throw new Error("gitPaths must contain repository-relative Git pathspecs.");
  }
  const excluded = [
    ":(exclude,glob)**/node_modules/**", ":(exclude,glob)**/.venv/**", ":(exclude,glob)**/dist/**",
    ":(exclude,glob)**/build/**", ":(exclude,glob)**/output/**", ":(exclude,glob)**/.env*",
    ":(exclude,glob)**/.revenue-test-*/**", ":(exclude,glob)**/.playwright-cli/**",
  ];
  const selection = [...scopes, ...excluded];
  const sourceCommit = git(repo, "log", "-1", "--format=%H", "--", ...selection).trim();
  if (!sourceCommit) throw new Error("No Git history matched the project scope.");
  const paths = git(repo, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...selection)
    .split("\0").filter(Boolean);
  const changedPaths = git(repo, "diff", "--name-only", "-z", "HEAD", "--", ...selection).split("\0");
  const trackedPaths = new Set(git(repo, "ls-files", "-z", "--cached", "--", ...selection).split("\0"));
  const fingerprint = createHash("sha256").update(JSON.stringify(project)).update(sourceCommit);
  let localChanges = changedPaths.some((path) => path && !ignored.test(path) && isSourceFile(path));
  let files = 0;

  for (const path of [...new Set(paths)].sort()) {
    if (ignored.test(path) || !isSourceFile(path)) continue;
    let fullPath;
    try {
      const candidate = resolve(repo, path);
      if (lstatSync(candidate).isSymbolicLink()) continue;
      fullPath = realpathSync(candidate);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      continue;
    }
    if (!inside(repo, fullPath) || !statSync(fullPath).isFile()) continue;
    fingerprint.update(JSON.stringify([path, contentDigest(fullPath)]));
    localChanges ||= !trackedPaths.has(path);
    files++;
  }
  const artifacts = artifactSnapshot(project.id);
  const protectedOutput = state ? JSON.stringify(state.artifacts) !== JSON.stringify(artifacts) : Object.keys(artifacts).length > 0;
  const digest = fingerprint.digest("hex");
  return {
    id: project.id,
    status: protectedOutput ? "protected" : state?.fingerprint === digest ? "unchanged" : "ready",
    sourceCommit,
    fingerprint: digest,
    files,
    localChanges,
    missingMetadata: metadataFields.filter((field) => project[field] == null || project[field] === ""),
    artifacts,
    previousMedia: state?.media ?? null,
  };
}

function isSourceFile(path) {
  return sourceType.test(path) || /(?:^|\/)(?:Dockerfile[^/]*|Makefile|README|LICENSE|Gemfile)$/i.test(path);
}

function artifactSnapshot(id) {
  const artifacts = {};
  function visit(path) {
    const fullPath = resolve(portfolio, path);
    let info;
    try {
      info = lstatSync(fullPath);
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
    if (info.isSymbolicLink() || !inside(portfolio, realpathSync(fullPath))) {
      throw new Error("Generated output must stay inside the portfolio repository.");
    }
    if (info.isDirectory()) {
      for (const name of readdirSync(fullPath).sort()) visit(`${path}/${name}`);
    } else if (info.isFile()) {
      artifacts[path] = contentDigest(fullPath);
    }
  }
  for (const path of artifactPaths(id)) visit(path);
  return artifacts;
}

function main() {
  const [command = "check", target = "all", expected, media] = process.argv.slice(2);
  if (command !== "check" && command !== "record") throw new Error("Use check [all|project-id] or record <project-id> <fingerprint> <complete|partial|blocked>.");
  const stateDirectory = resolve(portfolio, "docs/portfolio-sync/state");
  const registry = readJson(resolve(portfolio, "projects.local.json"));
  if (registry.version !== 1 || !Array.isArray(registry.projects) || registry.projects.length === 0) {
    throw new Error("projects.local.json must contain a nonempty version 1 registry.");
  }
  const ids = new Set();
  for (const project of registry.projects) {
    if (!project || typeof project.id !== "string" || !idPattern.test(project.id) || project.id === "all" || ids.has(project.id)) {
      throw new Error("Each project needs a unique slug other than all.");
    }
    ids.add(project.id);
  }
  if (target !== "all" && !ids.has(target)) throw new Error(`Unknown project ID: ${target}`);

  if (command === "record" && (target === "all" || !/^[a-f0-9]{64}$/.test(expected ?? "") ||
    !["complete", "partial", "blocked"].includes(media))) {
    throw new Error("Record requires one project ID, its preflight fingerprint and a media status.");
  }

  for (const project of registry.projects.filter(({ id }) => target === "all" || id === target)) {
    try {
      const path = resolve(stateDirectory, `${project.id}.json`);
      const snapshot = sourceSnapshot(project, tryReadJson(path));
      if (command === "check") {
        console.log(JSON.stringify(snapshot));
        continue;
      }
      if (snapshot.fingerprint !== expected) throw new Error("Source changed after preflight. Review the new snapshot before recording.");
      if (!artifactPaths(project.id).slice(0, 3).every((artifact) => snapshot.artifacts[artifact])) {
        throw new Error("Record after the project data, case page and evidence notes are in place.");
      }
      const { sourceCommit, fingerprint, localChanges, artifacts } = snapshot;
      mkdirSync(stateDirectory, { recursive: true });
      const temporary = `${path}.${process.pid}.tmp`;
      writeFileSync(temporary, JSON.stringify({ sourceCommit, fingerprint, localChanges, media, artifacts }, null, 2) + "\n", { flag: "wx" });
      renameSync(temporary, path);
      console.log(JSON.stringify({ id: project.id, status: "recorded", sourceCommit, media }));
    } catch (error) {
      // Git and filesystem errors can embed private absolute paths and Git output.
      const reason = error.syscall || error.stderr ? `Source or state access failed (${error.code ?? error.status ?? "unknown"}).` : error.message;
      console.error(JSON.stringify({ id: project.id, status: "blocked", reason }));
      process.exitCode = 1;
    }
  }
}

try {
  main();
} catch (error) {
  console.error(error.code === "ENOENT" ? "projects.local.json is missing. Start with projects.example.json." :
    error.code || error instanceof SyntaxError ? "Could not read the version 1 project registry." : error.message);
  process.exitCode = 1;
}
