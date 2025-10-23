;; title: research-protocol-registry
;; version: 1.0.0
;; summary: Contract for managing research protocols requiring patient consent
;; description: This contract manages research protocol registration, metadata,
;;              and approval status for medical research studies.

;; traits
;;

;; token definitions
;;

;; constants
;;

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u300))
(define-constant ERR-PROTOCOL-NOT-FOUND (err u301))
(define-constant ERR-PROTOCOL-ALREADY-EXISTS (err u302))
(define-constant ERR-INVALID-STATUS (err u303))
(define-constant ERR-PROTOCOL-INACTIVE (err u304))

;; Protocol status constants
(define-constant STATUS-PENDING u1)
(define-constant STATUS-ACTIVE u2)
(define-constant STATUS-SUSPENDED u3)
(define-constant STATUS-COMPLETED u4)

;; data vars
;;

;; Counter for protocol IDs
(define-data-var protocol-id-nonce uint u0)

;; data maps
;;

;; Main protocol registry
(define-map protocols
  { protocol-id: uint }
  {
    institution: principal,
    title: (string-utf8 256),
    description: (string-utf8 1024),
    registered-at: uint,
    status: uint,
    last-updated: uint,
    consent-count: uint
  }
)

;; Institution protocols index
(define-map institution-protocols
  { institution: principal }
  { protocol-ids: (list 1000 uint) }
)

;; public functions
;;

;; @desc: Register a new research protocol
;; @param: title - protocol title
;; @param: description - detailed protocol description
;; @returns: (response uint uint) - protocol ID on success
(define-public (register-protocol
  (title (string-utf8 256))
  (description (string-utf8 1024)))
  (let
    (
      (institution tx-sender)
      (protocol-id (+ (var-get protocol-id-nonce) u1))
      (current-block stacks-block-height)
    )
    ;; Create protocol record
    (map-set protocols
      { protocol-id: protocol-id }
      {
        institution: institution,
        title: title,
        description: description,
        registered-at: current-block,
        status: STATUS-PENDING,
        last-updated: current-block,
        consent-count: u0
      }
    )
    
    ;; Update protocol ID nonce
    (var-set protocol-id-nonce protocol-id)
    
    ;; Update institution index
    (map-set institution-protocols
      { institution: institution }
      { protocol-ids: (unwrap! (as-max-len? 
          (append (get-institution-protocol-ids institution) protocol-id) 
          u1000) 
        ERR-PROTOCOL-ALREADY-EXISTS) }
    )
    
    (ok protocol-id)
  )
)

;; @desc: Update protocol status
;; @param: protocol-id - protocol identifier
;; @param: new-status - new status value
;; @returns: (response bool uint)
(define-public (update-protocol-status
  (protocol-id uint)
  (new-status uint))
  (let
    (
      (protocol (unwrap! (map-get? protocols { protocol-id: protocol-id }) ERR-PROTOCOL-NOT-FOUND))
      (institution (get institution protocol))
      (current-block stacks-block-height)
    )
    ;; Only institution can update
    (asserts! (is-eq tx-sender institution) ERR-NOT-AUTHORIZED)
    
    ;; Validate status
    (asserts! (or (is-eq new-status STATUS-PENDING)
                   (or (is-eq new-status STATUS-ACTIVE)
                       (or (is-eq new-status STATUS-SUSPENDED)
                           (is-eq new-status STATUS-COMPLETED))))
              ERR-INVALID-STATUS)
    
    ;; Update protocol
    (map-set protocols
      { protocol-id: protocol-id }
      (merge protocol {
        status: new-status,
        last-updated: current-block
      })
    )
    
    (ok true)
  )
)

;; @desc: Increment consent count for a protocol
;; @param: protocol-id - protocol identifier
;; @returns: (response bool uint)
(define-public (increment-consent-count (protocol-id uint))
  (let
    (
      (protocol (unwrap! (map-get? protocols { protocol-id: protocol-id }) ERR-PROTOCOL-NOT-FOUND))
      (current-count (get consent-count protocol))
    )
    ;; Update consent count
    (map-set protocols
      { protocol-id: protocol-id }
      (merge protocol {
        consent-count: (+ current-count u1)
      })
    )
    
    (ok true)
  )
)

;; read only functions
;;

;; @desc: Get protocol information
;; @param: protocol-id - protocol identifier
;; @returns: (optional {...}) - protocol record
(define-read-only (get-protocol (protocol-id uint))
  (map-get? protocols { protocol-id: protocol-id })
)

;; @desc: Check if protocol is active
;; @param: protocol-id - protocol identifier
;; @returns: (response bool uint)
(define-read-only (is-protocol-active (protocol-id uint))
  (let
    (
      (protocol (unwrap! (map-get? protocols { protocol-id: protocol-id }) ERR-PROTOCOL-NOT-FOUND))
    )
    (ok (is-eq (get status protocol) STATUS-ACTIVE))
  )
)

;; @desc: Get protocols for an institution
;; @param: institution - institution principal
;; @returns: (list 1000 uint)
(define-read-only (get-institution-protocols (institution principal))
  (get-institution-protocol-ids institution)
)

;; @desc: Get total protocol count
;; @returns: uint
(define-read-only (get-protocol-count)
  (var-get protocol-id-nonce)
)

;; private functions
;;

;; @desc: Helper to get institution protocol IDs
(define-private (get-institution-protocol-ids (institution principal))
  (default-to 
    (list)
    (get protocol-ids (map-get? institution-protocols { institution: institution }))
  )
)

