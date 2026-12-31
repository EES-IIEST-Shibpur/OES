import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

const services = [
  { name: "backend", workspace: "oes_backend", color: "\x1b[36m" },
  { name: "frontend", workspace: "oes-frontend", color: "\x1b[32m" },
  { name: "admin", workspace: "oes-admin", color: "\x1b[35m" },
];

const reset = "\x1b[0m";
const children = [];
let shuttingDown = false;

const prefixStream = (stream, label, color, output) => {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      output.write(`${color}[${label}]${reset} ${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer.length > 0) {
      output.write(`${color}[${label}]${reset} ${buffer}\n`);
    }
  });
};

const shutdown = (signal = "SIGTERM") => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\nStopping all services (${signal})...`);

  for (const child of children) {
    if (!child.killed && child.pid) {
      try {
        if (isWindows) {
          spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
            stdio: "ignore",
          });
        } else {
          child.kill("SIGTERM");
        }
      } catch {
        // Ignore already exited processes
      }
    }
  }

  setTimeout(() => process.exit(0), 500);
};

for (const svc of services) {
  const child = spawn(
    npmCmd,
    ["run", "dev", `--workspace=${svc.workspace}`],
    {
      stdio: ["ignore", "pipe", "pipe"],
      shell: isWindows,
      env: process.env,
    }
  );

  prefixStream(child.stdout, svc.name, svc.color, process.stdout);
  prefixStream(child.stderr, svc.name, svc.color, process.stderr);

  child.on("exit", (code) => {
    if (!shuttingDown) {
      console.log(`${svc.color}[${svc.name}]${reset} exited with code ${code ?? 0}`);
    }
  });

  children.push(child);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
