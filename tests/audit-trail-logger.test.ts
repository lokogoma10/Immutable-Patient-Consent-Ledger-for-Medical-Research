import { describe, expect, it } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const actor1 = accounts.get("wallet_1")!;
const actor2 = accounts.get("wallet_2")!;

describe("audit-trail-logger contract", () => {
  it("logs consent granted action", () => {
    const { result } = simnet.callPublicFn(
      "audit-trail-logger",
      "log-action",
      [
        Cl.uint(1), // ACTION-CONSENT-GRANTED
        Cl.some(Cl.principal(actor2)),
        Cl.some(Cl.uint(1)),
        Cl.stringUtf8("Patient granted consent for protocol 1")
      ],
      actor1
    );
    expect(result).toBeOk(Cl.uint(1));
  });

  it("retrieves log entry", () => {
    simnet.callPublicFn(
      "audit-trail-logger",
      "log-action",
      [
        Cl.uint(2), // ACTION-CONSENT-REVOKED
        Cl.none(),
        Cl.some(Cl.uint(1)),
        Cl.stringUtf8("Consent revoked")
      ],
      actor1
    );
    const { result } = simnet.callReadOnlyFn(
      "audit-trail-logger",
      "get-log-entry",
      [Cl.uint(1)],
      actor1
    );
    expect(result).toBeSome();
  });

  it("tracks log count", () => {
    simnet.callPublicFn(
      "audit-trail-logger",
      "log-action",
      [Cl.uint(3), Cl.none(), Cl.none(), Cl.stringUtf8("Patient registered")],
      actor1
    );
    const { result } = simnet.callReadOnlyFn(
      "audit-trail-logger",
      "get-log-count",
      [],
      actor1
    );
    expect(result).toBeUint(1);
  });
});
