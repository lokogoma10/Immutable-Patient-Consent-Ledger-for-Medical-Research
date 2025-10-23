import { describe, expect, it } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const institution1 = accounts.get("wallet_1")!;
const institution2 = accounts.get("wallet_2")!;

describe("research-protocol-registry contract", () => {
  it("allows registering new protocol", () => {
    const { result } = simnet.callPublicFn(
      "research-protocol-registry",
      "register-protocol",
      [Cl.stringUtf8("Cancer Research Study"), Cl.stringUtf8("Detailed protocol description")],
      institution1
    );
    expect(result).toBeOk(Cl.uint(1));
  });

  it("allows updating protocol status", () => {
    simnet.callPublicFn(
      "research-protocol-registry",
      "register-protocol",
      [Cl.stringUtf8("Study 1"), Cl.stringUtf8("Description")],
      institution1
    );
    const { result } = simnet.callPublicFn(
      "research-protocol-registry",
      "update-protocol-status",
      [Cl.uint(1), Cl.uint(2)],
      institution1
    );
    expect(result).toBeOk(Cl.bool(true));
  });

  it("retrieves protocol information", () => {
    simnet.callPublicFn(
      "research-protocol-registry",
      "register-protocol",
      [Cl.stringUtf8("Study 2"), Cl.stringUtf8("Description")],
      institution1
    );
    const { result } = simnet.callReadOnlyFn(
      "research-protocol-registry",
      "get-protocol",
      [Cl.uint(1)],
      institution1
    );
    expect(result).toBeSome();
  });

  it("tracks protocol count", () => {
    simnet.callPublicFn(
      "research-protocol-registry",
      "register-protocol",
      [Cl.stringUtf8("Study 3"), Cl.stringUtf8("Description")],
      institution1
    );
    const { result } = simnet.callReadOnlyFn(
      "research-protocol-registry",
      "get-protocol-count",
      [],
      institution1
    );
    expect(result).toBeUint(1);
  });
});
