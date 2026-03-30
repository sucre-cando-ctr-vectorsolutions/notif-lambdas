// Shared test fixtures

export const mockMessages = [
  {
    id: 'msg-001',
    recipient: 'alice@example.com',
    subject: 'Welcome email',
    status: 'delivery',
    lastEventAt: '2026-03-15T10:30:00Z',
  },
  {
    id: 'msg-002',
    recipient: 'bob@example.com',
    subject: 'Password reset',
    status: 'bounce',
    lastEventAt: '2026-03-15T11:00:00Z',
  },
  {
    id: 'msg-003',
    recipient: 'carol@example.com',
    subject: 'Notification',
    status: 'complaint',
    lastEventAt: '2026-03-15T12:00:00Z',
  },
]

export const mockPagination = {
  page: 1,
  pageSize: 20,
  totalCount: 3,
  hasNextPage: false,
}

export const mockTimelineData = {
  message: {
    emailMessageId: 'msg-001',
    externalTenantId: 'tenant-seed',
    recipient: 'alice@example.com',
    externalUserId: 'user-123',
    subject: 'Welcome email',
    applicationId: 'app-001',
  },
  overallClassification: {
    terminalCause: 'DELIVERED',
    confidence: 0.95,
    explanation: 'Message was successfully delivered.',
    taxonomyVersion: 'v2',
    nextSteps: ['No action needed'],
    classificationBasis: 'DELIVERY event present',
    rawDiagnostic: '250 OK',
  },
  timeline: [
    {
      event: {
        emailDeliveryEventId: 'evt-1',
        eventType: 'SUBMITTED',
        eventTime: '2026-03-15T10:00:00Z',
        applicationId: 'app-001',
      },
    },
    {
      event: {
        emailDeliveryEventId: 'evt-2',
        eventType: 'DELIVERY',
        eventTime: '2026-03-15T10:30:00Z',
      },
    },
  ],
}

export const mockBounceTimelineData = {
  message: {
    emailMessageId: 'msg-002',
    externalTenantId: 'tenant-seed',
    recipient: 'bob@example.com',
    externalUserId: 'user-456',
    subject: 'Password reset',
    applicationId: 'app-001',
  },
  overallClassification: {
    terminalCause: 'BOUNCE_HARD',
    confidence: 0.99,
    explanation: 'Permanent bounce — mailbox does not exist.',
    taxonomyVersion: 'v2',
    nextSteps: ['Remove recipient from list', 'Verify address'],
    classificationBasis: 'BOUNCE event with 5.1.1 status',
    rawDiagnostic: 'smtp;550 5.1.1 User unknown',
  },
  timeline: [
    {
      event: {
        emailDeliveryEventId: 'evt-3',
        eventType: 'SUBMITTED',
        eventTime: '2026-03-15T10:00:00Z',
      },
    },
    {
      event: {
        emailDeliveryEventId: 'evt-4',
        eventType: 'BOUNCE',
        eventTime: '2026-03-15T10:05:00Z',
        bounceType: 'Permanent',
        bounceStatusCode: '5.1.1',
        bounceDiagnosticCode: 'smtp;550 5.1.1 User unknown',
      },
    },
  ],
}

export const mockRules = {
  version: 'v2',
  entryNode: 'COMPLAINT_CHECK',
  nodes: [
    {
      id: 'COMPLAINT_CHECK',
      description: 'Check for complaint events',
      eventFilter: ['COMPLAINT'],
      matchMode: 'any',
      conditions: [{ field: 'type', op: 'equals', value: 'COMPLAINT' }],
      cause: 'COMPLAINT',
      next: 'BOUNCE_CHECK',
      onMatch: null,
      onNoMatch: null,
      ui: { position: { x: 100, y: 100 } },
    },
    {
      id: 'BOUNCE_CHECK',
      description: 'Check for hard bounces',
      eventFilter: ['BOUNCE'],
      matchMode: 'any',
      conditions: [{ field: 'bounceType', op: 'equals', value: 'Permanent' }],
      cause: 'BOUNCE_HARD',
      next: null,
      onMatch: null,
      onNoMatch: null,
      ui: { position: { x: 100, y: 300 } },
    },
  ],
  contributingNodes: [
    {
      id: 'THROTTLE_SIGNAL',
      description: 'Detect throttling signals',
      eventFilter: ['DELAY'],
      matchMode: 'scan',
      conditions: [{ field: 'delayType', op: 'in', value: ['throttle', 'rate-limit'] }],
      cause: 'THROTTLED',
      ui: { position: { x: 500, y: 500 } },
    },
  ],
}

export const mockSearchParams = {
  externalTenantId: 'tenant-seed',
  applicationId: '00000000-0000-0000-0000-000000000000',
  year: 2026,
  month: 3,
  recipients: null,
  sender: null,
  dateFrom: null,
  dateTo: null,
  statuses: null,
  pageSize: 20,
  page: 1,
}
