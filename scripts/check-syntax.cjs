// Supplemental syntax-only check. This does not replace TypeScript typechecking.
const fs = require("node:fs");
const path = require("node:path");
const ts = require("../server/node_modules/typescript");
const root = path.resolve(__dirname, "..");
let checked = 0;
let failed = false;
function visit(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (["node_modules", ".expo", "output"].includes(entry.name)) continue;
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) visit(target);
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts")) {
      checked++;
      const result = ts.transpileModule(fs.readFileSync(target, "utf8"), {
        fileName: target,
        reportDiagnostics: true,
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ESNext,
          jsx: ts.JsxEmit.ReactJSX,
        },
      });
      const errors =
        result.diagnostics?.filter(
          (item) => item.category === ts.DiagnosticCategory.Error,
        ) ?? [];
      for (const error of errors) {
        failed = true;
        console.error(
          path.relative(root, target),
          ts.flattenDiagnosticMessageText(error.messageText, "\n"),
        );
      }
    }
  }
}
visit(root);
console.info(
  `${checked} TypeScript/TSX source files parsed; ${failed ? "syntax errors found" : "no syntax diagnostics"}. Types, native modules and runtime behavior are NOT checked.`,
);
process.exitCode = failed ? 1 : 0;
