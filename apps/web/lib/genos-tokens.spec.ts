import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// La web usa una copia de los tokens porque el build de Next no lee fuera de
// apps/web. Si cambia el design system, copiá de nuevo el archivo:
// cp design/genos/tokens.css apps/web/app/genos-tokens.css
describe("tokens de Genos", () => {
  it("app/genos-tokens.css es idéntico a design/genos/tokens.css", () => {
    const web = readFileSync(join(import.meta.dirname, "../app/genos-tokens.css"), "utf8");
    const design = readFileSync(
      join(import.meta.dirname, "../../../design/genos/tokens.css"),
      "utf8",
    );
    assert.equal(web, design);
  });
});
