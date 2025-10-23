import { describe, expect, it } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const patient1 = accounts.get("wallet_1")!;
const patient2 = accounts.get("wallet_2")!;
const institution1 = accounts.get("wallet_3")!;
const institution2 = accounts.get("wallet_4")!;

// Test hashes (32 bytes)
const testIdentityHash = Cl.buffer(new Uint8Array(32).fill(1));
const testContactHash = Cl.buffer(new Uint8Array(32).fill(2));
const emptyHash = Cl.buffer(new Uint8Array(32).fill(0));

/*
 * Comprehensive test suite for patient-identity-manager smart contract
 */

describe("patient-identity-manager contract", () => {
  
  describe("patient registration", () => {
    it("allows new patient registration", () => {
      const { result } = simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("prevents duplicate patient registration", () => {
      // Register patient
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );

      // Attempt duplicate registration
      const { result } = simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );
      expect(result).toBeErr(Cl.uint(202)); // ERR-PATIENT-ALREADY-EXISTS
    });

    it("rejects registration with empty identity hash", () => {
      const { result } = simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [emptyHash, testContactHash],
        patient1
      );
      expect(result).toBeErr(Cl.uint(205)); // ERR-INVALID-HASH
    });

    it("increments patient count on registration", () => {
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );

      const { result } = simnet.callReadOnlyFn(
        "patient-identity-manager",
        "get-patient-count",
        [],
        deployer
      );
      expect(result).toBeUint(1);
    });
  });

  describe("identity updates", () => {
    it("allows patient to update identity hash", () => {
      // Register patient
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );

      // Update identity hash
      const newHash = Cl.buffer(new Uint8Array(32).fill(3));
      const { result } = simnet.callPublicFn(
        "patient-identity-manager",
        "update-identity-hash",
        [newHash],
        patient1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("prevents updating identity for unregistered patient", () => {
      const newHash = Cl.buffer(new Uint8Array(32).fill(3));
      const { result } = simnet.callPublicFn(
        "patient-identity-manager",
        "update-identity-hash",
        [newHash],
        patient1
      );
      expect(result).toBeErr(Cl.uint(201)); // ERR-PATIENT-NOT-FOUND
    });
  });

  describe("contact information", () => {
    it("allows updating contact information", () => {
      // Register patient
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );

      // Update contact info
      const newContactHash = Cl.buffer(new Uint8Array(32).fill(4));
      const emergencyHash = Cl.some(Cl.buffer(new Uint8Array(32).fill(5)));
      const { result } = simnet.callPublicFn(
        "patient-identity-manager",
        "update-contact-info",
        [newContactHash, emergencyHash],
        patient1
      );
      expect(result).toBeOk(Cl.bool(true));
    });
  });

  describe("institution authorization", () => {
    it("allows patient to authorize institution", () => {
      // Register patient
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );

      // Authorize institution
      const { result } = simnet.callPublicFn(
        "patient-identity-manager",
        "authorize-institution",
        [Cl.principal(institution1)],
        patient1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("allows revoking institution authorization", () => {
      // Register and authorize
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );
      simnet.callPublicFn(
        "patient-identity-manager",
        "authorize-institution",
        [Cl.principal(institution1)],
        patient1
      );

      // Revoke authorization
      const { result } = simnet.callPublicFn(
        "patient-identity-manager",
        "revoke-institution-authorization",
        [Cl.principal(institution1)],
        patient1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("checks institution authorization status", () => {
      // Register and authorize
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );
      simnet.callPublicFn(
        "patient-identity-manager",
        "authorize-institution",
        [Cl.principal(institution1)],
        patient1
      );

      // Check authorization
      const { result } = simnet.callReadOnlyFn(
        "patient-identity-manager",
        "is-institution-authorized",
        [Cl.principal(patient1), Cl.principal(institution1)],
        deployer
      );
      expect(result).toBeBool(true);
    });
  });

  describe("patient status management", () => {
    it("allows updating patient status", () => {
      // Register patient
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );

      // Update status to inactive
      const { result } = simnet.callPublicFn(
        "patient-identity-manager",
        "update-patient-status",
        [Cl.uint(2)], // STATUS-INACTIVE
        patient1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("rejects invalid status values", () => {
      // Register patient
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );

      // Try invalid status
      const { result } = simnet.callPublicFn(
        "patient-identity-manager",
        "update-patient-status",
        [Cl.uint(999)],
        patient1
      );
      expect(result).toBeErr(Cl.uint(203)); // ERR-INVALID-STATUS
    });
  });

  describe("read-only functions", () => {
    it("retrieves patient information", () => {
      // Register patient
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );

      // Get patient info
      const { result } = simnet.callReadOnlyFn(
        "patient-identity-manager",
        "get-patient",
        [Cl.principal(patient1)],
        deployer
      );
      expect(result).toBeSome();
    });

    it("checks if patient is registered", () => {
      // Register patient
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );

      // Check registration
      const { result } = simnet.callReadOnlyFn(
        "patient-identity-manager",
        "is-patient-registered",
        [Cl.principal(patient1)],
        deployer
      );
      expect(result).toBeBool(true);
    });

    it("verifies identity hash", () => {
      // Register patient
      simnet.callPublicFn(
        "patient-identity-manager",
        "register-patient",
        [testIdentityHash, testContactHash],
        patient1
      );

      // Verify hash
      const { result } = simnet.callReadOnlyFn(
        "patient-identity-manager",
        "verify-identity-hash",
        [Cl.principal(patient1), testIdentityHash],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));
    });
  });
});
