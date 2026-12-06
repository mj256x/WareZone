/**
 * Idempotency keys for inventory-changing actions.
 * A key is created when a form/dialog opens and reused for every retry of
 * that same submission, so a double click or network retry can never post
 * stock twice. A new key is generated for the next, different submission.
 */
export function newIdempotencyKey(prefix = 'ui') {
    const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    return `${prefix}-${random}`;
}
