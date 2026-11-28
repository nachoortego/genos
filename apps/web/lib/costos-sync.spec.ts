import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// La web usa una copia del cálculo de costos de la API mientras los
// resultados son simulados. Si cambia uno, copiá el otro:
// cp apps/api/src/modules/costos/costos.ts apps/web/lib/costos.ts
describe("costos", () => {
  it("lib/costos.ts es idéntico a apps/api/src/modules/costos/costos.ts", () => {
    const web = readFileSync(join(import.meta.dirname, "costos.ts"), "utf8");
    const api = readFileSync(
      join(import.meta.dirname, "../../api/src/modules/costos/costos.ts"),
      "utf8",
    );
    assert.equal(web, api);
  });
});
