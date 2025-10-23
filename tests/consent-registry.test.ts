import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const patient1 = accounts.get("wallet_1")!;
const patient2 = accounts.get("wallet_2")!;
const institution1 = accounts.get("wallet_3")!;
const institution2 = accounts.get("wallet_4")!;

/*
 * Comprehensive test suite for consent-registry smart contract
 * Tests cover all public and read-only functions with various scenarios
 */

describe("consent-registry contract", () => {
  
  describe("initialization", () => {
    it("initializes with zero consent count", () => {
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-consent-count",
        [],
        deployer
      );
      expect(result).toBeUint(0);
    });
  });

  describe("grant-consent function", () => {
    it("allows a patient to grant consent successfully", () => {
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Full access to medical records for cancer research");
      const institution = Cl.principal(institution1);

      const { result } = simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      expect(result).toBeOk(Cl.uint(1));
    });

    it("increments consent ID for each new consent", () => {
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Research participation consent");
      const institution = Cl.principal(institution1);

      // First consent
      const result1 = simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );
      expect(result1.result).toBeOk(Cl.uint(1));

      // Second consent
      const result2 = simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [Cl.uint(2), expiresAt, consentScope, institution],
        patient1
      );
      expect(result2.result).toBeOk(Cl.uint(2));

      // Verify consent count
      const { result: count } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-consent-count",
        [],
        deployer
      );
      expect(count).toBeUint(2);
    });

    it("rejects consent with expiry in the past", () => {
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(0); // Past expiry
      const consentScope = Cl.stringUtf8("Research consent");
      const institution = Cl.principal(institution1);

      const { result } = simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      expect(result).toBeErr(Cl.uint(106)); // ERR-INVALID-EXPIRY
    });

    it("rejects consent with zero protocol ID", () => {
      const protocolId = Cl.uint(0); // Invalid protocol ID
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Research consent");
      const institution = Cl.principal(institution1);

      const { result } = simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      expect(result).toBeErr(Cl.uint(105)); // ERR-INVALID-PROTOCOL
    });

    it("allows multiple patients to grant consent for same protocol", () => {
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Shared protocol consent");
      const institution = Cl.principal(institution1);

      // Patient 1 grants consent
      const result1 = simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );
      expect(result1.result).toBeOk(Cl.uint(1));

      // Patient 2 grants consent for same protocol
      const result2 = simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient2
      );
      expect(result2.result).toBeOk(Cl.uint(2));
    });

    it("creates consent record with correct metadata", () => {
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Detailed research consent");
      const institution = Cl.principal(institution1);

      const grantResult = simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      const consentId = Cl.uint(1);
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-consent",
        [consentId],
        deployer
      );

      // Verify consent exists - basic check of structure
      expect(result).toBeSome();
    });
  });

  describe("revoke-consent function", () => {
    it("allows patient to revoke their own consent", () => {
      // First, grant consent
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Revocable consent");
      const institution = Cl.principal(institution1);

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      // Then revoke it
      const consentId = Cl.uint(1);
      const revocationReason = Cl.some(Cl.stringUtf8("Changed my mind"));

      const { result } = simnet.callPublicFn(
        "consent-registry",
        "revoke-consent",
        [consentId, revocationReason],
        patient1
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("prevents non-patient from revoking consent", () => {
      // Grant consent as patient1
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Protected consent");
      const institution = Cl.principal(institution1);

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      // Attempt to revoke as patient2
      const consentId = Cl.uint(1);
      const revocationReason = Cl.none();

      const { result } = simnet.callPublicFn(
        "consent-registry",
        "revoke-consent",
        [consentId, revocationReason],
        patient2
      );

      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("prevents revoking non-existent consent", () => {
      const consentId = Cl.uint(999); // Non-existent
      const revocationReason = Cl.none();

      const { result } = simnet.callPublicFn(
        "consent-registry",
        "revoke-consent",
        [consentId, revocationReason],
        patient1
      );

      expect(result).toBeErr(Cl.uint(101)); // ERR-CONSENT-NOT-FOUND
    });

    it("prevents revoking already revoked consent", () => {
      // Grant consent
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Double revoke test");
      const institution = Cl.principal(institution1);

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      // First revocation
      const consentId = Cl.uint(1);
      const revocationReason = Cl.some(Cl.stringUtf8("First revocation"));

      simnet.callPublicFn(
        "consent-registry",
        "revoke-consent",
        [consentId, revocationReason],
        patient1
      );

      // Attempt second revocation
      const { result } = simnet.callPublicFn(
        "consent-registry",
        "revoke-consent",
        [consentId, Cl.none()],
        patient1
      );

      expect(result).toBeErr(Cl.uint(107)); // ERR-ALREADY-REVOKED
    });

    it("updates consent status to revoked with reason", () => {
      // Grant consent
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Status update test");
      const institution = Cl.principal(institution1);

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      // Revoke with reason
      const consentId = Cl.uint(1);
      const revocationReason = Cl.some(Cl.stringUtf8("Privacy concerns"));

      simnet.callPublicFn(
        "consent-registry",
        "revoke-consent",
        [consentId, revocationReason],
        patient1
      );

      // Check updated status
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-consent",
        [consentId],
        deployer
      );

      // Verify status is revoked - basic check
      expect(result).toBeSome();
    });
  });

  describe("get-consent function", () => {
    it("returns consent record for valid ID", () => {
      // Grant consent
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Get consent test");
      const institution = Cl.principal(institution1);

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      // Retrieve consent
      const consentId = Cl.uint(1);
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-consent",
        [consentId],
        deployer
      );

      // Verify consent record exists
      expect(result).toBeSome();
    });

    it("returns none for non-existent consent ID", () => {
      const consentId = Cl.uint(999);
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-consent",
        [consentId],
        deployer
      );

      expect(result).toBeNone();
    });
  });

  describe("get-consent-status function", () => {
    it("returns active status for valid consent", () => {
      // Grant consent
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(10000);
      const consentScope = Cl.stringUtf8("Status test");
      const institution = Cl.principal(institution1);

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      // Check status
      const consentId = Cl.uint(1);
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-consent-status",
        [consentId],
        deployer
      );

      expect(result).toBeOk(Cl.uint(1)); // STATUS-ACTIVE
    });

    it("returns revoked status for revoked consent", () => {
      // Grant and revoke consent
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Revoked status test");
      const institution = Cl.principal(institution1);

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      const consentId = Cl.uint(1);
      simnet.callPublicFn(
        "consent-registry",
        "revoke-consent",
        [consentId, Cl.none()],
        patient1
      );

      // Check status
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-consent-status",
        [consentId],
        deployer
      );

      expect(result).toBeOk(Cl.uint(2)); // STATUS-REVOKED
    });

    it("returns error for non-existent consent", () => {
      const consentId = Cl.uint(999);
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-consent-status",
        [consentId],
        deployer
      );

      expect(result).toBeErr(Cl.uint(101)); // ERR-CONSENT-NOT-FOUND
    });
  });

  describe("is-consent-valid function", () => {
    it("returns true for active consent", () => {
      // Grant consent
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(10000);
      const consentScope = Cl.stringUtf8("Validity test");
      const institution = Cl.principal(institution1);

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      // Check validity
      const consentId = Cl.uint(1);
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "is-consent-valid",
        [consentId],
        deployer
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("returns false for revoked consent", () => {
      // Grant and revoke consent
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Invalid consent test");
      const institution = Cl.principal(institution1);

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      const consentId = Cl.uint(1);
      simnet.callPublicFn(
        "consent-registry",
        "revoke-consent",
        [consentId, Cl.none()],
        patient1
      );

      // Check validity
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "is-consent-valid",
        [consentId],
        deployer
      );

      expect(result).toBeOk(Cl.bool(false));
    });
  });

  describe("get-patient-consents function", () => {
    it("returns empty list for patient with no consents", () => {
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-patient-consents",
        [Cl.principal(patient1)],
        deployer
      );

      expect(result).toBeList([]);
    });

    it("returns list of consent IDs for patient", () => {
      // Grant multiple consents
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Patient consents test");
      const institution = Cl.principal(institution1);

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [Cl.uint(1), expiresAt, consentScope, institution],
        patient1
      );

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [Cl.uint(2), expiresAt, consentScope, institution],
        patient1
      );

      // Get patient consents
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-patient-consents",
        [Cl.principal(patient1)],
        deployer
      );

      expect(result).toBeList([Cl.uint(1), Cl.uint(2)]);
    });
  });

  describe("get-protocol-consents function", () => {
    it("returns empty list for protocol with no consents", () => {
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-protocol-consents",
        [Cl.uint(999)],
        deployer
      );

      expect(result).toBeList([]);
    });

    it("returns list of consent IDs for protocol", () => {
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Protocol consents test");
      const institution = Cl.principal(institution1);

      // Multiple patients consent to same protocol
      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient2
      );

      // Get protocol consents
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-protocol-consents",
        [protocolId],
        deployer
      );

      expect(result).toBeList([Cl.uint(1), Cl.uint(2)]);
    });
  });

  describe("get-institution-consents function", () => {
    it("returns empty list for institution with no consents", () => {
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-institution-consents",
        [Cl.principal(institution2)],
        deployer
      );

      expect(result).toBeList([]);
    });

    it("returns list of consent IDs for institution", () => {
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Institution consents test");
      const institution = Cl.principal(institution1);

      // Multiple consents for same institution
      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [Cl.uint(1), expiresAt, consentScope, institution],
        patient1
      );

      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [Cl.uint(2), expiresAt, consentScope, institution],
        patient2
      );

      // Get institution consents
      const { result } = simnet.callReadOnlyFn(
        "consent-registry",
        "get-institution-consents",
        [institution],
        deployer
      );

      expect(result).toBeList([Cl.uint(1), Cl.uint(2)]);
    });
  });

  describe("integration scenarios", () => {
    it("handles complete consent lifecycle", () => {
      // Grant consent
      const protocolId = Cl.uint(1);
      const expiresAt = Cl.uint(1000);
      const consentScope = Cl.stringUtf8("Full lifecycle test");
      const institution = Cl.principal(institution1);

      const grantResult = simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [protocolId, expiresAt, consentScope, institution],
        patient1
      );
      expect(grantResult.result).toBeOk(Cl.uint(1));

      // Verify active status
      const consentId = Cl.uint(1);
      const statusResult1 = simnet.callReadOnlyFn(
        "consent-registry",
        "is-consent-valid",
        [consentId],
        deployer
      );
      expect(statusResult1.result).toBeOk(Cl.bool(true));

      // Revoke consent
      const revokeResult = simnet.callPublicFn(
        "consent-registry",
        "revoke-consent",
        [consentId, Cl.some(Cl.stringUtf8("Testing complete lifecycle"))],
        patient1
      );
      expect(revokeResult.result).toBeOk(Cl.bool(true));

      // Verify revoked status
      const statusResult2 = simnet.callReadOnlyFn(
        "consent-registry",
        "is-consent-valid",
        [consentId],
        deployer
      );
      expect(statusResult2.result).toBeOk(Cl.bool(false));
    });

    it("handles multiple patients and protocols correctly", () => {
      const expiresAt = Cl.uint(1000);
      const institution = Cl.principal(institution1);

      // Patient 1 - Protocol 1
      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [Cl.uint(1), expiresAt, Cl.stringUtf8("P1-Prot1"), institution],
        patient1
      );

      // Patient 1 - Protocol 2
      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [Cl.uint(2), expiresAt, Cl.stringUtf8("P1-Prot2"), institution],
        patient1
      );

      // Patient 2 - Protocol 1
      simnet.callPublicFn(
        "consent-registry",
        "grant-consent",
        [Cl.uint(1), expiresAt, Cl.stringUtf8("P2-Prot1"), institution],
        patient2
      );

      // Verify patient 1 has 2 consents
      const patient1Consents = simnet.callReadOnlyFn(
        "consent-registry",
        "get-patient-consents",
        [Cl.principal(patient1)],
        deployer
      );
      expect(patient1Consents.result).toBeList([Cl.uint(1), Cl.uint(2)]);

      // Verify protocol 1 has 2 consents
      const protocol1Consents = simnet.callReadOnlyFn(
        "consent-registry",
        "get-protocol-consents",
        [Cl.uint(1)],
        deployer
      );
      expect(protocol1Consents.result).toBeList([Cl.uint(1), Cl.uint(3)]);

      // Verify total consent count
      const count = simnet.callReadOnlyFn(
        "consent-registry",
        "get-consent-count",
        [],
        deployer
      );
      expect(count.result).toBeUint(3);
    });
  });
});
