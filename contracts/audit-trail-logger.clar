;; title: audit-trail-logger
;; version: 1.0.0
;; summary: Immutable audit trail contract for logging consent-related actions
;; description: This contract provides immutable logging of all consent actions
;;              with timestamps for regulatory compliance and transparency.

;; constants
;;

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u400))
(define-constant ERR-LOG-NOT-FOUND (err u401))
(define-constant ERR-INVALID-ACTION (err u402))

;; Action type constants
(define-constant ACTION-CONSENT-GRANTED u1)
(define-constant ACTION-CONSENT-REVOKED u2)
(define-constant ACTION-PATIENT-REGISTERED u3)
(define-constant ACTION-PROTOCOL-REGISTERED u4)
(define-constant ACTION-AUTHORIZATION-GRANTED u5)
(define-constant ACTION-AUTHORIZATION-REVOKED u6)

;; data vars
;;

;; Counter for log entries
(define-data-var log-entry-nonce uint u0)

;; data maps
;;

;; Main audit log
(define-map audit-logs
  { log-id: uint }
  {
    action-type: uint,
    actor: principal,
    subject: (optional principal),
    reference-id: (optional uint),
    description: (string-utf8 512),
    timestamp: uint
  }
)

;; Actor logs index
(define-map actor-logs
  { actor: principal }
  { log-ids: (list 10000 uint) }
)

;; public functions
;;

;; @desc: Log a consent or system action
;; @param: action-type - type of action being logged
;; @param: subject - optional principal subject of the action
;; @param: reference-id - optional reference ID (consent ID, protocol ID, etc.)
;; @param: description - human-readable description
;; @returns: (response uint uint) - log ID on success
(define-public (log-action
  (action-type uint)
  (subject (optional principal))
  (reference-id (optional uint))
  (description (string-utf8 512)))
  (let
    (
      (actor tx-sender)
      (log-id (+ (var-get log-entry-nonce) u1))
      (current-block stacks-block-height)
    )
    ;; Validate action type
    (asserts! (or (is-eq action-type ACTION-CONSENT-GRANTED)
                   (or (is-eq action-type ACTION-CONSENT-REVOKED)
                       (or (is-eq action-type ACTION-PATIENT-REGISTERED)
                           (or (is-eq action-type ACTION-PROTOCOL-REGISTERED)
                               (or (is-eq action-type ACTION-AUTHORIZATION-GRANTED)
                                   (is-eq action-type ACTION-AUTHORIZATION-REVOKED))))))
              ERR-INVALID-ACTION)
    
    ;; Create log entry
    (map-set audit-logs
      { log-id: log-id }
      {
        action-type: action-type,
        actor: actor,
        subject: subject,
        reference-id: reference-id,
        description: description,
        timestamp: current-block
      }
    )
    
    ;; Update log ID nonce
    (var-set log-entry-nonce log-id)
    
    ;; Update actor index
    (map-set actor-logs
      { actor: actor }
      { log-ids: (unwrap! (as-max-len? 
          (append (get-actor-log-ids actor) log-id) 
          u10000) 
        ERR-LOG-NOT-FOUND) }
    )
    
    (ok log-id)
  )
)

;; read only functions
;;

;; @desc: Get a specific log entry
;; @param: log-id - log entry identifier
;; @returns: (optional {...}) - log entry if found
(define-read-only (get-log-entry (log-id uint))
  (map-get? audit-logs { log-id: log-id })
)

;; @desc: Get all logs for an actor
;; @param: actor - principal of the actor
;; @returns: (list 10000 uint) - list of log IDs
(define-read-only (get-actor-logs (actor principal))
  (get-actor-log-ids actor)
)

;; @desc: Get total log entry count
;; @returns: uint - total number of log entries
(define-read-only (get-log-count)
  (var-get log-entry-nonce)
)

;; private functions
;;

;; @desc: Helper to get actor log IDs
(define-private (get-actor-log-ids (actor principal))
  (default-to 
    (list)
    (get log-ids (map-get? actor-logs { actor: actor }))
  )
)

