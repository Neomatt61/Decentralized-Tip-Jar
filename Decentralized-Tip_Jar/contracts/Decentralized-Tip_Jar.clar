;; Decentralized Tip Jar Smart Contract
;; A contract that allows users to send tips to content creators

;; Error codes
(define-constant ERR-NOT-OWNER (err u100))
(define-constant ERR-INVALID-AMOUNT (err u101))
(define-constant ERR-INSUFFICIENT-BALANCE (err u102))
(define-constant ERR-ALREADY-EXISTS (err u103))
(define-constant ERR-NOT-FOUND (err u104))

;; Contract owner
(define-data-var contract-owner principal tx-sender)

;; Global timestamp counter (incremental counter instead of block height)
(define-data-var global-timestamp uint u1)

;; Data structures
;; Map to store jar information
(define-map jars
  { jar-id: uint }
  {
    creator: principal,
    title: (string-ascii 100),
    description: (string-ascii 500),
    total-tips: uint,
    tip-count: uint,
    created-at: uint
  }
)

;; Map to store individual tips
(define-map tips
  { jar-id: uint, tip-id: uint }
  {
    tipper: principal,
    amount: uint,
    message: (string-ascii 200),
    timestamp: uint
  }
)

;; Map to track user's total tips given
(define-map user-tips
  { user: principal }
  { total-given: uint, tips-count: uint }
)

;; Counter for jar IDs
(define-data-var next-jar-id uint u1)

;; Counter for tip IDs per jar
(define-map jar-tip-counter
  { jar-id: uint }
  { next-tip-id: uint }
)

;; Helper function to get next timestamp
(define-private (get-next-timestamp)
  (let
    (
      (current-timestamp (var-get global-timestamp))
    )
    (var-set global-timestamp (+ current-timestamp u1))
    current-timestamp
  )
)

;; Public functions

;; Create a new tip jar
(define-public (create-jar (title (string-ascii 100)) (description (string-ascii 500)))
  (let
    (
      (jar-id (var-get next-jar-id))
      (timestamp (get-next-timestamp))
    )
    (asserts! (> (len title) u0) ERR-INVALID-AMOUNT)
    (map-set jars
      { jar-id: jar-id }
      {
        creator: tx-sender,
        title: title,
        description: description,
        total-tips: u0,
        tip-count: u0,
        created-at: timestamp
      }
    )
    (map-set jar-tip-counter
      { jar-id: jar-id }
      { next-tip-id: u1 }
    )
    (var-set next-jar-id (+ jar-id u1))
    (ok jar-id)
  )
)

;; Send a tip to a jar
(define-public (send-tip (jar-id uint) (amount uint) (message (string-ascii 200)))
  (let
    (
      (jar-info (unwrap! (map-get? jars { jar-id: jar-id }) ERR-NOT-FOUND))
      (tip-counter (unwrap! (map-get? jar-tip-counter { jar-id: jar-id }) ERR-NOT-FOUND))
      (tip-id (get next-tip-id tip-counter))
      (timestamp (get-next-timestamp))
      (creator (get creator jar-info))
      (current-user-tips (default-to { total-given: u0, tips-count: u0 } 
                           (map-get? user-tips { user: tx-sender })))
    )
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    
    ;; Transfer STX from tipper to creator
    (try! (stx-transfer? amount tx-sender creator))
    
    ;; Record the tip
    (map-set tips
      { jar-id: jar-id, tip-id: tip-id }
      {
        tipper: tx-sender,
        amount: amount,
        message: message,
        timestamp: timestamp
      }
    )
    
    ;; Update jar statistics
    (map-set jars
      { jar-id: jar-id }
      (merge jar-info {
        total-tips: (+ (get total-tips jar-info) amount),
        tip-count: (+ (get tip-count jar-info) u1)
      })
    )
    
    ;; Update tip counter for the jar
    (map-set jar-tip-counter
      { jar-id: jar-id }
      { next-tip-id: (+ tip-id u1) }
    )
    
    ;; Update user's tip statistics
    (map-set user-tips
      { user: tx-sender }
      {
        total-given: (+ (get total-given current-user-tips) amount),
        tips-count: (+ (get tips-count current-user-tips) u1)
      }
    )
    
    (ok tip-id)
  )
)

;; Read-only functions

;; Get jar information
(define-read-only (get-jar (jar-id uint))
  (map-get? jars { jar-id: jar-id })
)

;; Get tip information
(define-read-only (get-tip (jar-id uint) (tip-id uint))
  (map-get? tips { jar-id: jar-id, tip-id: tip-id })
)

;; Get user's total tips given
(define-read-only (get-user-tips (user principal))
  (default-to { total-given: u0, tips-count: u0 } 
    (map-get? user-tips { user: user }))
)

;; Get next jar ID
(define-read-only (get-next-jar-id)
  (var-get next-jar-id)
)

;; Get jar's tip counter
(define-read-only (get-jar-tip-count (jar-id uint))
  (map-get? jar-tip-counter { jar-id: jar-id })
)

;; Get contract owner
(define-read-only (get-contract-owner)
  (var-get contract-owner)
)

;; Check if jar exists
(define-read-only (jar-exists (jar-id uint))
  (is-some (map-get? jars { jar-id: jar-id }))
)

;; Get jar creator
(define-read-only (get-jar-creator (jar-id uint))
  (match (map-get? jars { jar-id: jar-id })
    jar-info (some (get creator jar-info))
    none
  )
)

;; Administrative functions

;; Update contract owner (only current owner)
(define-public (set-contract-owner (new-owner principal))
  (begin
    (asserts! (is-eq tx-sender (var-get contract-owner)) ERR-NOT-OWNER)
    (var-set contract-owner new-owner)
    (ok true)
  )
)

;; Emergency function to pause contract (placeholder for future upgrades)
(define-data-var contract-paused bool false)

(define-public (toggle-contract-pause)
  (begin
    (asserts! (is-eq tx-sender (var-get contract-owner)) ERR-NOT-OWNER)
    (var-set contract-paused (not (var-get contract-paused)))
    (ok (var-get contract-paused))
  )
)

(define-read-only (is-contract-paused)
  (var-get contract-paused)
)