;; title: consent-registry
;; version: 1.0.0
;; summary: Core contract for managing patient consent records for medical research
;; description: This contract provides immutable storage and management of patient consent
;;              records, including consent granting, revocation, and status queries.
;;              All consent actions are permanently recorded on the blockchain with
;;              timestamps and relevant metadata for regulatory compliance.

;; traits
;;

;; token definitions
;;

;; constants
;;

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-CONSENT-NOT-FOUND (err u101))
(define-constant ERR-CONSENT-ALREADY-EXISTS (err u102))
(define-constant ERR-CONSENT-EXPIRED (err u103))
(define-constant ERR-CONSENT-REVOKED (err u104))
(define-constant ERR-INVALID-PROTOCOL (err u105))
(define-constant ERR-INVALID-EXPIRY (err u106))
(define-constant ERR-ALREADY-REVOKED (err u107))

;; Consent status constants
(define-constant STATUS-ACTIVE u1)
(define-constant STATUS-REVOKED u2)
(define-constant STATUS-EXPIRED u3)

;; Contract owner for administrative functions
(define-constant CONTRACT-OWNER tx-sender)

;; data vars
;;

;; Counter for unique consent IDs
(define-data-var consent-id-nonce uint u0)

;; data maps
;;

;; Main consent records map
;; Key: consent-id
;; Value: complete consent record with all metadata
(define-map consents
  { consent-id: uint }
  {
    patient: principal,
    protocol-id: uint,
    granted-at: uint,
    expires-at: uint,
    status: uint,
    revoked-at: (optional uint),
    revocation-reason: (optional (string-utf8 256)),
    institution: principal,
    consent-scope: (string-utf8 512)
  }
)

;; Index: patient -> list of consent IDs
;; Allows efficient lookup of all consents for a given patient
(define-map patient-consents
  { patient: principal }
  { consent-ids: (list 1000 uint) }
)

;; Index: protocol -> list of consent IDs
;; Allows efficient lookup of all consents for a given research protocol
(define-map protocol-consents
  { protocol-id: uint }
  { consent-ids: (list 10000 uint) }
)

;; Index: institution -> list of consent IDs
;; Allows efficient lookup of all consents managed by an institution
(define-map institution-consents
  { institution: principal }
  { consent-ids: (list 10000 uint) }
)

;; public functions
;;

;; @desc: Grant consent for a patient to participate in a research protocol
;; @param: protocol-id - unique identifier for the research protocol
;; @param: expires-at - block height when consent expires (must be in future)
;; @param: consent-scope - detailed description of what patient is consenting to
;; @param: institution - principal of the research institution
;; @returns: (response uint uint) - consent ID on success, error code on failure
(define-public (grant-consent
  (protocol-id uint)
  (expires-at uint)
  (consent-scope (string-utf8 512))
  (institution principal))
  (let
    (
      (patient tx-sender)
      (consent-id (+ (var-get consent-id-nonce) u1))
      (current-block stacks-block-height)
    )
    ;; Validate expiry is in the future
    (asserts! (> expires-at current-block) ERR-INVALID-EXPIRY)
    
    ;; Validate protocol-id is not zero
    (asserts! (> protocol-id u0) ERR-INVALID-PROTOCOL)
    
    ;; Create consent record
    (map-set consents
      { consent-id: consent-id }
      {
        patient: patient,
        protocol-id: protocol-id,
        granted-at: current-block,
        expires-at: expires-at,
        status: STATUS-ACTIVE,
        revoked-at: none,
        revocation-reason: none,
        institution: institution,
        consent-scope: consent-scope
      }
    )
    
    ;; Update consent-id nonce
    (var-set consent-id-nonce consent-id)
    
    ;; Update patient index
    (map-set patient-consents
      { patient: patient }
      { consent-ids: (unwrap! (as-max-len? 
          (append (get-patient-consent-ids patient) consent-id) 
          u1000) 
        ERR-CONSENT-ALREADY-EXISTS) }
    )
    
    ;; Update protocol index
    (map-set protocol-consents
      { protocol-id: protocol-id }
      { consent-ids: (unwrap! (as-max-len? 
          (append (get-protocol-consent-ids protocol-id) consent-id) 
          u10000) 
        ERR-CONSENT-ALREADY-EXISTS) }
    )
    
    ;; Update institution index
    (map-set institution-consents
      { institution: institution }
      { consent-ids: (unwrap! (as-max-len? 
          (append (get-institution-consent-ids institution) consent-id) 
          u10000) 
        ERR-CONSENT-ALREADY-EXISTS) }
    )
    
    (ok consent-id)
  )
)

;; @desc: Revoke previously granted consent
;; @param: consent-id - unique identifier for the consent to revoke
;; @param: revocation-reason - reason for revoking consent (optional but recommended)
;; @returns: (response bool uint) - true on success, error code on failure
(define-public (revoke-consent
  (consent-id uint)
  (revocation-reason (optional (string-utf8 256))))
  (let
    (
      (consent (unwrap! (map-get? consents { consent-id: consent-id }) ERR-CONSENT-NOT-FOUND))
      (patient (get patient consent))
      (current-block stacks-block-height)
    )
    ;; Only the patient who granted consent can revoke it
    (asserts! (is-eq tx-sender patient) ERR-NOT-AUTHORIZED)
    
    ;; Check if consent is already revoked
    (asserts! (not (is-eq (get status consent) STATUS-REVOKED)) ERR-ALREADY-REVOKED)
    
    ;; Update consent record with revocation details
    (map-set consents
      { consent-id: consent-id }
      (merge consent {
        status: STATUS-REVOKED,
        revoked-at: (some current-block),
        revocation-reason: revocation-reason
      })
    )
    
    (ok true)
  )
)

;; read only functions
;;

;; @desc: Get complete consent record by ID
;; @param: consent-id - unique identifier for the consent
;; @returns: (optional {...}) - consent record if found, none otherwise
(define-read-only (get-consent (consent-id uint))
  (map-get? consents { consent-id: consent-id })
)

;; @desc: Get current status of a consent (active, revoked, or expired)
;; @param: consent-id - unique identifier for the consent
;; @returns: (response uint uint) - status code on success, error code on failure
(define-read-only (get-consent-status (consent-id uint))
  (let
    (
      (consent (unwrap! (map-get? consents { consent-id: consent-id }) ERR-CONSENT-NOT-FOUND))
      (current-block stacks-block-height)
      (status (get status consent))
      (expires-at (get expires-at consent))
    )
    ;; If already marked as revoked, return that status
    (if (is-eq status STATUS-REVOKED)
      (ok STATUS-REVOKED)
      ;; Check if consent has expired
      (if (>= current-block expires-at)
        (ok STATUS-EXPIRED)
        (ok STATUS-ACTIVE)
      )
    )
  )
)

;; @desc: Check if consent is currently valid (active and not expired)
;; @param: consent-id - unique identifier for the consent
;; @returns: (response bool uint) - true if valid, false if invalid, error if not found
(define-read-only (is-consent-valid (consent-id uint))
  (match (get-consent-status consent-id)
    success (ok (is-eq success STATUS-ACTIVE))
    error (err error)
  )
)

;; @desc: Get all consent IDs for a specific patient
;; @param: patient - principal of the patient
;; @returns: (list 1000 uint) - list of consent IDs (empty list if none)
(define-read-only (get-patient-consents (patient principal))
  (get-patient-consent-ids patient)
)

;; @desc: Get all consent IDs for a specific research protocol
;; @param: protocol-id - unique identifier for the research protocol
;; @returns: (list 10000 uint) - list of consent IDs (empty list if none)
(define-read-only (get-protocol-consents (protocol-id uint))
  (get-protocol-consent-ids protocol-id)
)

;; @desc: Get all consent IDs managed by a specific institution
;; @param: institution - principal of the research institution
;; @returns: (list 10000 uint) - list of consent IDs (empty list if none)
(define-read-only (get-institution-consents (institution principal))
  (get-institution-consent-ids institution)
)

;; @desc: Get the current consent ID nonce (total number of consents created)
;; @returns: uint - current nonce value
(define-read-only (get-consent-count)
  (var-get consent-id-nonce)
)

;; private functions
;;

;; @desc: Helper function to get patient consent IDs from map
;; @param: patient - principal of the patient
;; @returns: (list 1000 uint) - list of consent IDs
(define-private (get-patient-consent-ids (patient principal))
  (default-to 
    (list)
    (get consent-ids (map-get? patient-consents { patient: patient }))
  )
)

;; @desc: Helper function to get protocol consent IDs from map
;; @param: protocol-id - unique identifier for the research protocol
;; @returns: (list 10000 uint) - list of consent IDs
(define-private (get-protocol-consent-ids (protocol-id uint))
  (default-to 
    (list)
    (get consent-ids (map-get? protocol-consents { protocol-id: protocol-id }))
  )
)

;; @desc: Helper function to get institution consent IDs from map
;; @param: institution - principal of the research institution
;; @returns: (list 10000 uint) - list of consent IDs
(define-private (get-institution-consent-ids (institution principal))
  (default-to 
    (list)
    (get consent-ids (map-get? institution-consents { institution: institution }))
  )
)

