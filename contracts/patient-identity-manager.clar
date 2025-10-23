;; title: patient-identity-manager
;; version: 1.0.0
;; summary: Contract for managing patient identities and authorization in medical research
;; description: This contract handles patient registration, identity verification, and
;;              authorization for medical research participation. It maintains privacy
;;              while ensuring secure patient identification and access control.

;; traits
;;

;; token definitions
;;

;; constants
;;

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u200))
(define-constant ERR-PATIENT-NOT-FOUND (err u201))
(define-constant ERR-PATIENT-ALREADY-EXISTS (err u202))
(define-constant ERR-INVALID-STATUS (err u203))
(define-constant ERR-PATIENT-INACTIVE (err u204))
(define-constant ERR-INVALID-HASH (err u205))

;; Patient status constants
(define-constant STATUS-ACTIVE u1)
(define-constant STATUS-INACTIVE u2)
(define-constant STATUS-SUSPENDED u3)

;; Contract owner for administrative functions
(define-constant CONTRACT-OWNER tx-sender)

;; data vars
;;

;; Counter for total registered patients
(define-data-var patient-count uint u0)

;; data maps
;;

;; Main patient records map
;; Key: patient principal
;; Value: patient profile with identity hash and metadata
(define-map patients
  { patient: principal }
  {
    identity-hash: (buff 32),
    registered-at: uint,
    status: uint,
    last-updated: uint,
    authorized-institutions: (list 100 principal)
  }
)

;; Patient contact information (encrypted or hashed)
;; Separate map for sensitive data management
(define-map patient-contacts
  { patient: principal }
  {
    contact-hash: (buff 32),
    emergency-contact-hash: (optional (buff 32))
  }
)

;; Institution authorizations
;; Tracks which institutions a patient has authorized
(define-map institution-authorizations
  { patient: principal, institution: principal }
  {
    authorized-at: uint,
    authorized-by: principal,
    is-active: bool
  }
)

;; public functions
;;

;; @desc: Register a new patient with identity hash
;; @param: identity-hash - cryptographic hash of patient identity (32 bytes)
;; @param: contact-hash - cryptographic hash of patient contact information (32 bytes)
;; @returns: (response bool uint) - true on success, error code on failure
(define-public (register-patient
  (identity-hash (buff 32))
  (contact-hash (buff 32)))
  (let
    (
      (patient tx-sender)
      (current-block stacks-block-height)
    )
    ;; Validate identity-hash is not empty
    (asserts! (not (is-eq identity-hash 0x0000000000000000000000000000000000000000000000000000000000000000)) ERR-INVALID-HASH)
    
    ;; Check patient doesn't already exist
    (asserts! (is-none (map-get? patients { patient: patient })) ERR-PATIENT-ALREADY-EXISTS)
    
    ;; Create patient record
    (map-set patients
      { patient: patient }
      {
        identity-hash: identity-hash,
        registered-at: current-block,
        status: STATUS-ACTIVE,
        last-updated: current-block,
        authorized-institutions: (list)
      }
    )
    
    ;; Store contact information
    (map-set patient-contacts
      { patient: patient }
      {
        contact-hash: contact-hash,
        emergency-contact-hash: none
      }
    )
    
    ;; Increment patient count
    (var-set patient-count (+ (var-get patient-count) u1))
    
    (ok true)
  )
)

;; @desc: Update patient identity hash (for identity refresh/update)
;; @param: new-identity-hash - new cryptographic hash of patient identity
;; @returns: (response bool uint) - true on success, error code on failure
(define-public (update-identity-hash (new-identity-hash (buff 32)))
  (let
    (
      (patient tx-sender)
      (patient-data (unwrap! (map-get? patients { patient: patient }) ERR-PATIENT-NOT-FOUND))
      (current-block stacks-block-height)
    )
    ;; Validate new hash is not empty
    (asserts! (not (is-eq new-identity-hash 0x0000000000000000000000000000000000000000000000000000000000000000)) ERR-INVALID-HASH)
    
    ;; Update patient record
    (map-set patients
      { patient: patient }
      (merge patient-data {
        identity-hash: new-identity-hash,
        last-updated: current-block
      })
    )
    
    (ok true)
  )
)

;; @desc: Update patient contact information
;; @param: new-contact-hash - new cryptographic hash of contact information
;; @param: new-emergency-hash - optional new emergency contact hash
;; @returns: (response bool uint) - true on success, error code on failure
(define-public (update-contact-info
  (new-contact-hash (buff 32))
  (new-emergency-hash (optional (buff 32))))
  (let
    (
      (patient tx-sender)
    )
    ;; Verify patient exists
    (asserts! (is-some (map-get? patients { patient: patient })) ERR-PATIENT-NOT-FOUND)
    
    ;; Update contact information
    (map-set patient-contacts
      { patient: patient }
      {
        contact-hash: new-contact-hash,
        emergency-contact-hash: new-emergency-hash
      }
    )
    
    (ok true)
  )
)

;; @desc: Authorize an institution to access patient data
;; @param: institution - principal of the research institution to authorize
;; @returns: (response bool uint) - true on success, error code on failure
(define-public (authorize-institution (institution principal))
  (let
    (
      (patient tx-sender)
      (patient-data (unwrap! (map-get? patients { patient: patient }) ERR-PATIENT-NOT-FOUND))
      (current-block stacks-block-height)
      (current-authorizations (get authorized-institutions patient-data))
    )
    ;; Check patient is active
    (asserts! (is-eq (get status patient-data) STATUS-ACTIVE) ERR-PATIENT-INACTIVE)
    
    ;; Record institution authorization
    (map-set institution-authorizations
      { patient: patient, institution: institution }
      {
        authorized-at: current-block,
        authorized-by: patient,
        is-active: true
      }
    )
    
    ;; Update patient's authorized institutions list
    (map-set patients
      { patient: patient }
      (merge patient-data {
        authorized-institutions: (unwrap! (as-max-len? (append current-authorizations institution) u100) ERR-NOT-AUTHORIZED),
        last-updated: current-block
      })
    )
    
    (ok true)
  )
)

;; @desc: Revoke an institution's authorization
;; @param: institution - principal of the research institution to revoke
;; @returns: (response bool uint) - true on success, error code on failure
(define-public (revoke-institution-authorization (institution principal))
  (let
    (
      (patient tx-sender)
      (authorization (unwrap! (map-get? institution-authorizations { patient: patient, institution: institution }) ERR-NOT-AUTHORIZED))
    )
    ;; Update authorization status to inactive
    (map-set institution-authorizations
      { patient: patient, institution: institution }
      (merge authorization { is-active: false })
    )
    
    (ok true)
  )
)

;; @desc: Update patient status (active, inactive, suspended)
;; @param: new-status - new status value (1=active, 2=inactive, 3=suspended)
;; @returns: (response bool uint) - true on success, error code on failure
(define-public (update-patient-status (new-status uint))
  (let
    (
      (patient tx-sender)
      (patient-data (unwrap! (map-get? patients { patient: patient }) ERR-PATIENT-NOT-FOUND))
      (current-block stacks-block-height)
    )
    ;; Validate status value
    (asserts! (or (is-eq new-status STATUS-ACTIVE) 
                   (or (is-eq new-status STATUS-INACTIVE) 
                       (is-eq new-status STATUS-SUSPENDED))) 
              ERR-INVALID-STATUS)
    
    ;; Update patient status
    (map-set patients
      { patient: patient }
      (merge patient-data {
        status: new-status,
        last-updated: current-block
      })
    )
    
    (ok true)
  )
)

;; read only functions
;;

;; @desc: Get patient profile information
;; @param: patient - principal of the patient
;; @returns: (optional {...}) - patient record if found, none otherwise
(define-read-only (get-patient (patient principal))
  (map-get? patients { patient: patient })
)

;; @desc: Get patient contact information
;; @param: patient - principal of the patient
;; @returns: (optional {...}) - contact record if found, none otherwise
(define-read-only (get-patient-contact (patient principal))
  (map-get? patient-contacts { patient: patient })
)

;; @desc: Check if a patient is registered
;; @param: patient - principal of the patient
;; @returns: bool - true if registered, false otherwise
(define-read-only (is-patient-registered (patient principal))
  (is-some (map-get? patients { patient: patient }))
)

;; @desc: Check if a patient is active
;; @param: patient - principal of the patient
;; @returns: (response bool uint) - true if active, error if not found
(define-read-only (is-patient-active (patient principal))
  (let
    (
      (patient-data (unwrap! (map-get? patients { patient: patient }) ERR-PATIENT-NOT-FOUND))
    )
    (ok (is-eq (get status patient-data) STATUS-ACTIVE))
  )
)

;; @desc: Get institution authorization status
;; @param: patient - principal of the patient
;; @param: institution - principal of the institution
;; @returns: (optional {...}) - authorization record if found, none otherwise
(define-read-only (get-institution-authorization
  (patient principal)
  (institution principal))
  (map-get? institution-authorizations { patient: patient, institution: institution })
)

;; @desc: Check if an institution is authorized by a patient
;; @param: patient - principal of the patient
;; @param: institution - principal of the institution
;; @returns: bool - true if authorized and active, false otherwise
(define-read-only (is-institution-authorized
  (patient principal)
  (institution principal))
  (match (map-get? institution-authorizations { patient: patient, institution: institution })
    authorization (get is-active authorization)
    false
  )
)

;; @desc: Get list of all authorized institutions for a patient
;; @param: patient - principal of the patient
;; @returns: (response (list 100 principal) uint) - list of authorized institutions
(define-read-only (get-authorized-institutions (patient principal))
  (let
    (
      (patient-data (unwrap! (map-get? patients { patient: patient }) ERR-PATIENT-NOT-FOUND))
    )
    (ok (get authorized-institutions patient-data))
  )
)

;; @desc: Get total number of registered patients
;; @returns: uint - total patient count
(define-read-only (get-patient-count)
  (var-get patient-count)
)

;; @desc: Verify patient identity hash
;; @param: patient - principal of the patient
;; @param: identity-hash - hash to verify against stored hash
;; @returns: (response bool uint) - true if hash matches, false otherwise
(define-read-only (verify-identity-hash
  (patient principal)
  (identity-hash (buff 32)))
  (let
    (
      (patient-data (unwrap! (map-get? patients { patient: patient }) ERR-PATIENT-NOT-FOUND))
    )
    (ok (is-eq (get identity-hash patient-data) identity-hash))
  )
)

;; private functions
;;

