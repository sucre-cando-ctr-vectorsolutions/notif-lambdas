export const TERMINAL_CAUSES = [
  'COMPLAINT',
  'SUPPRESSED',
  'BOUNCE_HARD',
  'BOUNCE_SOFT',
  'REJECT_POLICY',
  'DELIVERED',
  'THROTTLED',
  'SENDER_CONFIG',
  'TRANSIENT_NETWORK',
  'UNKNOWN',
]

export const MATCH_MODES = ['any', 'latest', 'scan']

export const PREDICATE_OPS = [
  'equals',
  'notEquals',
  'in',
  'notIn',
  'regex',
  'exists',
  'notExists',
  'smtpClass',
]

export const EVENT_TYPES = [
  'COMPLAINT',
  'SUPPRESSED',
  'BOUNCE',
  'REJECT',
  'DELIVERED',
  'ERROR',
  'DELAY',
  'IN_TRANSIT',
  'SUBMITTED',
]

export const CONDITION_FIELDS = [
  'type',
  'smtpStatus',
  'diagnostic',
  'bounceType',
  'bounceSubType',
  'errorCode',
  'delayType',
  'complaintType',
  'eventTime',
]
