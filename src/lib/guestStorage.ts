import type { AutomationEntry, SqaBugReport, SqaOrder, SqaUser } from '../types/sqa';
import { createLocalId } from './formatters';

const GUEST_KEYS = {
  mode: 'sqa-guest-mode',
  users: 'sqa-guest-users',
  orders: 'sqa-guest-orders',
  bugs: 'sqa-guest-bugs',
  suite: 'sqa-guest-suite-results',
  automation: 'sqa-guest-automation-results',
  collab: 'sqa-guest-bug-collab',
} as const;

export interface GuestSnapshot {
  users: SqaUser[];
  orders: SqaOrder[];
  bugs: SqaBugReport[];
  suite: Array<[number, 'pass' | 'fail']>;
  automation: AutomationEntry[];
}

export function isGuestModeActive(): boolean {
  try {
    return sessionStorage.getItem(GUEST_KEYS.mode) === 'true';
  } catch {
    return false;
  }
}

export function setGuestModeFlag(active: boolean): void {
  try {
    if (active) sessionStorage.setItem(GUEST_KEYS.mode, 'true');
    else clearGuestSessionStorage();
  } catch {
    // Ignore restricted sessionStorage errors
  }
}

export function clearGuestSessionStorage(): void {
  try {
    Object.values(GUEST_KEYS).forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // Ignore storage cleanup errors
  }
}

export function createInitialGuestData(): GuestSnapshot {
  const stamp = new Date().toISOString();
  const userOneId = createLocalId();
  const userTwoId = createLocalId();

  const users: SqaUser[] = [
    { id: userOneId, full_name: 'Ayesha Rahman', email: 'ayesha@example.test', age: 24, status: 'QA', created_at: stamp },
    { id: userTwoId, full_name: 'Tanvir Hasan', email: 'tanvir@example.test', age: 31, status: 'User', created_at: stamp },
  ];

  const orders: SqaOrder[] = [
    { order_id: createLocalId(), user_id: userOneId, product_name: 'পরীক্ষণ কিবোর্ড', quantity: 1, total_price: 1320, order_status: 'Processing', ordered_at: stamp },
    { order_id: createLocalId(), user_id: userTwoId, product_name: 'QA নোটবুক', quantity: 2, total_price: 770, order_status: 'Pending', ordered_at: stamp },
  ];

  const bugs: SqaBugReport[] = [
    {
      bug_id: `DEMO-${Date.now().toString(36).toUpperCase()}-01`,
      module_name: 'REQ-01 · Registration',
      bug_title: 'Validation message is not announced to screen readers',
      severity: 'Major',
      priority: 'High',
      status: 'Open',
      steps_to_reproduce: 'Submit the form with an invalid email.',
      expected_result: 'An accessible validation message is announced.',
      actual_result: 'The error is only shown visually.',
      reported_at: stamp,
    },
    {
      bug_id: `DEMO-${Date.now().toString(36).toUpperCase()}-02`,
      module_name: 'REQ-02 · Orders',
      bug_title: 'Order summary does not refresh after editing quantity',
      severity: 'Minor',
      priority: 'Medium',
      status: 'In Progress',
      steps_to_reproduce: 'Change the quantity on the order form.',
      expected_result: 'The order summary updates immediately.',
      actual_result: 'The displayed total remains unchanged.',
      reported_at: stamp,
    },
  ];

  return { users, orders, bugs, suite: [], automation: [] };
}

function readJsonArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw === null) {
      sessionStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function loadGuestSnapshot(): GuestSnapshot {
  const seed = createInitialGuestData();
  return {
    users: readJsonArray(GUEST_KEYS.users, seed.users),
    orders: readJsonArray(GUEST_KEYS.orders, seed.orders),
    bugs: readJsonArray(GUEST_KEYS.bugs, seed.bugs),
    suite: readJsonArray(GUEST_KEYS.suite, []),
    automation: readJsonArray(GUEST_KEYS.automation, []),
  };
}

export function saveGuestField<K extends keyof Omit<typeof GUEST_KEYS, 'mode'>>(kind: K, value: unknown): void {
  try {
    sessionStorage.setItem(GUEST_KEYS[kind], JSON.stringify(value));
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : 'Could not save guest session data.');
  }
}

export function resetGuestSandboxData(): GuestSnapshot {
  const seed = createInitialGuestData();
  try {
    sessionStorage.setItem(GUEST_KEYS.mode, 'true');
    sessionStorage.setItem(GUEST_KEYS.users, JSON.stringify(seed.users));
    sessionStorage.setItem(GUEST_KEYS.orders, JSON.stringify(seed.orders));
    sessionStorage.setItem(GUEST_KEYS.bugs, JSON.stringify(seed.bugs));
    sessionStorage.setItem(GUEST_KEYS.suite, JSON.stringify(seed.suite));
    sessionStorage.setItem(GUEST_KEYS.automation, JSON.stringify(seed.automation));
    sessionStorage.removeItem(GUEST_KEYS.collab);
  } catch {
    // Ignore restricted sessionStorage errors
  }
  return seed;
}

export function loadGuestCollabMap<T>(fallback: T): T {
  try {
    const raw = sessionStorage.getItem(GUEST_KEYS.collab);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveGuestCollabMap(value: unknown): void {
  try {
    sessionStorage.setItem(GUEST_KEYS.collab, JSON.stringify(value));
  } catch {
    // Ignore restricted sessionStorage errors
  }
}
