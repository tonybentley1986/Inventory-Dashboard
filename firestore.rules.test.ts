/**
 * Security Rules Verification Suite for Bentley Dockside Inventory Management Dashboard.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Listing Create',
    operation: 'create',
    path: 'listings/boat-1',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    payload: { id: 'boat-1', ownerId: 'victim-uid', title: 'Spoof Boat' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Public Catalog Create',
    operation: 'create',
    path: 'publicCatalog/boat-1',
    auth: { uid: 'user-1', email: 'user1@example.com', email_verified: true },
    payload: { id: 'boat-1', ownerId: 'user-1', showInGrid: true, isAdminApproved: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Owner Hijack on Listing Update',
    operation: 'update',
    path: 'listings/boat-1',
    auth: { uid: 'user-1', email: 'user1@example.com', email_verified: true },
    payload: { ownerId: 'victim-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Anonymous Private Listing Read',
    operation: 'get',
    path: 'listings/boat-1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
];
