import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bug, CheckCircle2, FlaskConical, HelpCircle, Play, ReceiptText, XCircle } from 'lucide-react';
import { ORDER_PRODUCTS } from '../../config/sqaConfig';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, calculateOrderAmounts, createLocalId, formatMoney, getErrorMessage } from '../../lib/formatters';
import { saveGuestField } from '../../lib/guestStorage';
import { supabase } from '../../lib/supabaseClient';
import type { SqaOrder } from '../../types/sqa';

interface OrderRuleCase {
  id: string;
  labelBn: string;
  labelEn: string;
  productValue: string;
  quantity: number;
  coupon: string;
  expectedValid: boolean;
  expectedTotal: number | null;
}

const ORDER_RULE_CASES: OrderRuleCase[] = [
  {
    id: 'RULE-01',
    labelBn: 'বৈধ অর্ডার + SAVE20 কুপন (২ × ১,২০০ - ২০% + ১০% কর)',
    labelEn: 'Valid Order + SAVE20 Coupon (2 × 1,200 - 20% + 10% Tax)',
    productValue: ORDER_PRODUCTS[0].value,
    quantity: 2,
    coupon: 'SAVE20',
    expectedValid: true,
    expectedTotal: 2112,
  },
  {
    id: 'RULE-02',
    labelBn: 'কুপন ছাড়া সাধারণ অর্ডার (১ × ৩৫০ + ১০% কর)',
    labelEn: 'Standard Order without Coupon (1 × 350 + 10% Tax)',
    productValue: ORDER_PRODUCTS[1].value,
    quantity: 1,
    coupon: '',
    expectedValid: true,
    expectedTotal: 385,
  },
  {
    id: 'RULE-03',
    labelBn: 'শূন্য পরিমাণ বাউন্ডারি (Quantity = 0)',
    labelEn: 'Zero Quantity Boundary (Quantity = 0)',
    productValue: ORDER_PRODUCTS[0].value,
    quantity: 0,
    coupon: '',
    expectedValid: false,
    expectedTotal: null,
  },
  {
    id: 'RULE-04',
    labelBn: 'ঋণাত্মক পরিমাণ নেগেটিভ টেস্ট (Quantity = -1)',
    labelEn: 'Negative Quantity Test (Quantity = -1)',
    productValue: ORDER_PRODUCTS[0].value,
    quantity: -1,
    coupon: '',
    expectedValid: false,
    expectedTotal: null,
  },
];

export const OrdersModule: React.FC = () => {
  const {
    language,
    isGuestMode,
    users,
    orders,
    setOrders,
    refreshDatabase,
    showToast,
    bugToggles,
    logBugShortcut,
    orderPrefillUserId,
    setOrderPrefillUserId,
    cmsText,
  } = useSqa();

  const bn = language === 'bn';
  const [userId, setUserId] = useState('');
  const [productValue, setProductValue] = useState(ORDER_PRODUCTS[0].value);
  const [quantity, setQuantity] = useState(1);
  const [quantityInput, setQuantityInput] = useState('1');
  const [coupon, setCoupon] = useState('');
  const [saving, setSaving] = useState(false);
  const [resultMsg, setResultMsg] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [rulesChecked, setRulesChecked] = useState(false);

  const updateQuantity = (next: number) => {
    setQuantity(next);
    setQuantityInput(Number.isFinite(next) ? String(next) : '');
  };

  // Auto-fill when navigated from DatabaseModule "Order" button
  useEffect(() => {
    if (!orderPrefillUserId) return;
    setUserId(String(orderPrefillUserId));
    setOrderPrefillUserId(null);
  }, [orderPrefillUserId, setOrderPrefillUserId]);

  const selectedProduct = useMemo(
    () => ORDER_PRODUCTS.find((p) => p.value === productValue) ?? ORDER_PRODUCTS[0],
    [productValue]
  );

  const amounts = useMemo(
    () => calculateOrderAmounts(selectedProduct.price, Number.isFinite(quantity) ? quantity : 0, coupon),
    [selectedProduct.price, quantity, coupon]
  );

  const ruleResults = useMemo(() => {
    return ORDER_RULE_CASES.map((tc) => {
      const product = ORDER_PRODUCTS.find((p) => p.value === tc.productValue) ?? ORDER_PRODUCTS[0];
      const calc = calculateOrderAmounts(product.price, tc.quantity, tc.coupon);
      const actualValid = Number.isInteger(tc.quantity) && (bugToggles.negativeQuantity ? true : tc.quantity >= 1);
      // When no exact total is expected (invalid-quantity cases), the maths
      // check must still assert the system never produces negative money:
      // the calculation must be marked invalid and total ৳0.
      const mathOk =
        tc.expectedTotal === null
          ? calc.total >= 0 && calc.valid === tc.expectedValid
          : calc.total === tc.expectedTotal;
      // A quantity below 1 FAILS the rule — it must never display PASS
      // (even though the amount is safely clamped to ৳0). Only a valid
      // order can pass a rule.
      const invalidQty = tc.quantity < 1;
      const passed = invalidQty ? false : actualValid === tc.expectedValid && mathOk;
      return { ...tc, calc, actualValid, passed, invalidQty };
    });
  }, [bugToggles.negativeQuantity]);

  const rulePassCount = ruleResults.filter((r) => r.passed).length;

  const applyOrderRule = (tc: OrderRuleCase) => {
    setProductValue(tc.productValue);
    updateQuantity(tc.quantity);
    setCoupon(tc.coupon);
    showToast(bn ? `${tc.id} অর্ডার ফর্মে বসানো হয়েছে।` : `${tc.id} loaded into order form.`, 'info');
  };

  const runOrderRuleCheck = () => {
    setRulesChecked(true);
    const failed = ruleResults.length - rulePassCount;
    showToast(
      failed === 0
        ? bn
          ? `সব ${bnNumber(ruleResults.length, language)}টি ব্যবসায়িক নিয়ম পাস করেছে।`
          : `All ${ruleResults.length} order rules passed.`
        : bn
        ? `${bnNumber(rulePassCount, language)}/${bnNumber(ruleResults.length, language)} পাস · ${bnNumber(failed, language)}টি ফেইল হয়েছে (পরিমাণ < ১ হলে নিয়ম ফেইল করে)।`
        : `${rulePassCount}/${ruleResults.length} passed · ${failed} failed (qty < 1 fails the rule).`,
      failed === 0 ? 'success' : 'error'
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUserId = String(userId ?? '').trim();
    if (!trimmedUserId) {
      showToast(bn ? 'ব্যবহারকারীর আইডি দিন।' : 'Enter a User ID.', 'error');
      return;
    }

    if (!Number.isFinite(quantity) || !Number.isInteger(quantity)) {
      showToast(
        bn ? 'পরিমাণ অবশ্যই একটি পূর্ণসংখ্যা হতে হবে।' : 'Quantity must be a valid whole integer.',
        'error'
      );
      return;
    }

    if (!bugToggles.negativeQuantity && quantity < 1) {
      showToast(
        bn ? 'পরিমাণ কমপক্ষে ১ হতে হবে।' : 'Quantity must be at least 1.',
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      const order: SqaOrder = {
        order_id: createLocalId(),
        user_id: trimmedUserId,
        product_name: selectedProduct.value,
        quantity,
        total_price: amounts.total,
        order_status: 'Pending',
        ordered_at: new Date().toISOString(),
      };

      if (isGuestMode) {
        if (!users.some((u) => String(u.id) === trimmedUserId)) {
          throw new Error(
            bn
              ? 'এই ID-এর ব্যবহারকারী guest data-তে নেই।'
              : 'No guest user has this ID.'
          );
        }
        const next = [order, ...orders];
        saveGuestField('orders', next);
        setOrders(next);
      } else {
        const { error } = await supabase.from('sqa_orders').insert({
          user_id: order.user_id,
          product_name: order.product_name,
          quantity: order.quantity,
          total_price: order.total_price,
          order_status: order.order_status,
        });
        if (error) {
          if (error.code === '23503' || error.code === '22P02') {
            throw new Error(
              bn
                ? 'সঠিক নিবন্ধিত User ID নির্বাচন করুন বা পেস্ট করুন।'
                : 'Please select or paste a valid existing User ID.'
            );
          }
          throw error;
        }
      }

      const msg = bn
        ? 'অর্ডারটি ডেটাবেসে সংরক্ষিত হয়েছে।'
        : 'The order was saved to the database.';
      setResultMsg(msg);
      showToast(bn ? 'অর্ডার সংরক্ষিত হয়েছে।' : 'Order saved.');
      await refreshDatabase();
    } catch (error) {
      const msg = getErrorMessage(error, 'Order failed');
      setResultMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p
            data-cms-key="cms-orders-kicker"
            className="text-xs font-semibold text-[var(--accent)]"
          >
            {cmsText(
              'cms-orders-kicker',
              'ই-কমার্স · হিসাব · ব্যবসায়িক নিয়ম',
              'E-commerce · Calculations · Business Rules'
            )}
          </p>
          <h2 data-cms-key="cms-orders-title" className="mt-1 text-xl sm:text-2xl font-bold">
            {cmsText('cms-orders-title', 'পণ্য অর্ডার পরীক্ষা', 'Product Order Testing')}
          </h2>
          <p data-cms-key="cms-orders-desc" className="mt-1 text-sm text-[var(--text-muted)]">
            {cmsText(
              'cms-orders-desc',
              'ব্যবহারকারীর আইডি, পরিমাণ, কুপন এবং করসহ প্রকৃত অর্ডার সংরক্ষণ করুন।',
              'Save real orders with a user ID, quantity, coupon, and tax.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="sqa-subtle inline-flex min-h-9 h-auto py-1.5 items-center gap-1.5 rounded-lg px-3 text-left text-xs font-semibold"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'বাগ হান্ট ইঙ্গিত' : 'Bug Hunt Hint'}</span>
          </button>
          <button
            type="button"
            onClick={() => updateQuantity(-1)}
            data-button-cms-key="btn-negative-qty-sample"
            className="sqa-subtle inline-flex min-h-9 h-auto py-1.5 items-center gap-1.5 rounded-lg px-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-300"
          >
            <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{bn ? 'ঋণাত্মক পরিমাণ টেস্ট (-1)' : 'Test Negative Qty (-1)'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              logBugShortcut({
                requirementId: 'REQ-02',
                module: 'Orders',
                title: bn
                  ? 'ঋণাত্মক অর্ডার পরিমাণে ভুল মোট তৈরি হয়'
                  : 'Negative order quantity produces an invalid total',
                severity: 'Major',
                steps: bn
                  ? 'পরিমাণ -১ করে অর্ডার জমা দিন।'
                  : 'Set quantity to -1 and submit the order.',
                expected: bn
                  ? 'ঋণাত্মক পরিমাণ প্রত্যাখ্যাত হবে এবং অর্ডার সংরক্ষিত হবে না।'
                  : 'Negative quantities are rejected and no order is saved.',
                actual: bn
                  ? 'ঋণাত্মক পরিমাণ গ্রহণ করে মোট পরিবর্তন হয়।'
                  : 'Negative quantity is accepted and changes the total.',
              })
            }
            data-button-cms-key="btn-log-bug-orders"
            className="sqa-subtle inline-flex min-h-9 h-auto py-1.5 items-center gap-1.5 rounded-lg px-3 text-left text-xs font-semibold text-rose-700 dark:text-rose-300"
          >
            <Bug className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{bn ? 'এই বাগটি রিপোর্ট করুন' : 'Log This Bug'}</span>
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {showHint && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="sqa-surface rounded-xl border border-[var(--accent)]/40 p-4 text-xs leading-relaxed">
              <p className="font-bold text-[var(--accent)]">
                {bn ? 'QA অনুশীলন নির্দেশিকা (REQ-02):' : 'QA Practice Hint (REQ-02):'}
              </p>
              <p className="mt-1 text-[var(--text-muted)]">
                {bn
                  ? 'কুপন কোড "SAVE20" দিয়ে ২০% ছাড় এবং ১০% করের হিসাব মিলিয়ে দেখুন। এরপর "ঋণাত্মক পরিমাণ টেস্ট (-1)" চেপে দেখুন পরিমাণ -১ হলে মোট মূল্য ঋণাত্মক হয়ে যায় কিনা।'
                  : 'Verify 20% discount with "SAVE20" + 10% tax, then click "Test Negative Qty (-1)" to test negative quantity handling.'}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="grid items-start gap-6 @lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <div className="@container sqa-subtle min-w-0 w-full rounded-xl p-3.5 sm:p-5">
          <div className="grid gap-4 @md:grid-cols-2">
            <div className="min-w-0 space-y-3 @md:col-span-2">
              <label className="block min-w-0 text-xs font-semibold">
                <span className="block">{bn ? 'তালিকা থেকে দ্রুত ব্যবহারকারী বেছে নিন' : 'Quick Pick Test User'}</span>
                <select
                  value={users.some((u) => String(u.id) === String(userId)) ? String(userId) : ''}
                  onChange={(e) => {
                    if (e.target.value) setUserId(e.target.value);
                  }}
                  className="sqa-input mt-1.5 h-[42px] w-full min-w-0 px-3.5 text-xs font-normal"
                >
                  <option value="">
                    {users.length === 0
                      ? bn ? 'কোনো ব্যবহারকারী নেই (প্রথমে নিবন্ধন করুন)' : 'No users available (register one first)'
                      : bn ? '— নিবন্ধিত ব্যবহারকারী নির্বাচন করুন —' : '— Select a registered user —'}
                  </option>
                  {users.slice(0, 50).map((u) => (
                    <option key={String(u.id)} value={String(u.id)}>
                      {u.full_name} ({u.email})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block min-w-0 text-xs font-semibold">
                <span className="flex items-center justify-between gap-2">
                  <span>{bn ? 'ব্যবহারকারীর আইডি (User ID)' : 'User ID'}</span>
                  {String(userId).trim().length > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>Ready</span>
                    </span>
                  )}
                </span>
                <input
                  required
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder={bn ? 'উপরের তালিকা থেকে বেছে নিন বা আইডি পেস্ট করুন' : 'Pick above or paste a valid User ID'}
                  className="sqa-input mt-1.5 h-[42px] w-full min-w-0 px-3.5 font-mono text-xs font-normal"
                />
              </label>
            </div>

            <div className="min-w-0 text-xs font-semibold @md:col-span-2">
              <span className="block">{bn ? 'পণ্য নির্বাচন করুন (Product)' : 'Select Product'}</span>
              <div className="mt-1.5 grid gap-2 @sm:grid-cols-3">
                {ORDER_PRODUCTS.map((p) => {
                  const active = productValue === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setProductValue(p.value)}
                      className={`flex flex-col justify-between gap-1 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] shadow-xs ring-1 ring-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/60'
                      }`}
                    >
                      <span className="line-clamp-2 text-[11px] font-bold leading-snug text-[var(--text-primary)]">
                        {bn ? p.bn : p.en}
                      </span>
                      <span className="font-mono text-xs font-extrabold text-[var(--accent)] tabular-nums">
                        {formatMoney(p.price, language)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-w-0 text-xs font-semibold @md:col-span-2">
              <span className="flex items-center justify-between gap-2">
                <span>{bn ? 'পরিমাণ (Quantity)' : 'Quantity'}</span>
                {quantityInput.trim() !== '' && (
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[10px] ${
                      Number.isInteger(quantity) && (bugToggles.negativeQuantity || quantity >= 1)
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {Number.isInteger(quantity) && (bugToggles.negativeQuantity || quantity >= 1) ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>
                      {Number.isInteger(quantity) && quantity >= 1
                        ? 'Valid'
                        : bugToggles.negativeQuantity
                        ? 'Bug Active'
                        : 'Must ≥ 1'}
                    </span>
                  </span>
                )}
              </span>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  aria-label={bn ? 'পরিমাণ কমান' : 'Decrease quantity'}
                  onClick={() => updateQuantity((Number.isFinite(quantity) ? quantity : 0) - 1)}
                  className="sqa-surface inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg text-sm font-bold"
                >
                  −
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  value={quantityInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuantityInput(val);
                    const trimmed = val.trim();
                    if (trimmed === '' || trimmed === '-') {
                      setQuantity(NaN);
                    } else {
                      const parsed = Number(trimmed);
                      setQuantity(Number.isNaN(parsed) ? NaN : parsed);
                    }
                  }}
                  aria-label={bn ? 'পরিমাণ' : 'Quantity'}
                  className="sqa-input h-[42px] w-full min-w-[56px] flex-1 px-2.5 text-center font-mono text-sm font-normal"
                />
                <button
                  type="button"
                  aria-label={bn ? 'পরিমাণ বাড়ান' : 'Increase quantity'}
                  onClick={() => updateQuantity((Number.isFinite(quantity) ? quantity : 0) + 1)}
                  className="sqa-surface inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg text-sm font-bold"
                >
                  +
                </button>
              </div>
            </div>

            <div className="block min-w-0 text-xs font-semibold @md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="order-coupon-input" className="block">{bn ? 'কুপন কোড (Coupon Code)' : 'Coupon Code'}</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCoupon(coupon.trim().toUpperCase() === 'SAVE20' ? '' : 'SAVE20')}
                    className="font-mono text-[11px] font-bold text-[var(--accent)] hover:underline"
                  >
                    {coupon.trim().toUpperCase() === 'SAVE20'
                      ? bn ? 'কুপন সরান' : 'Clear SAVE20'
                      : 'SAVE20 (-20%)'}
                  </button>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                  <button
                    type="button"
                    onClick={() => setCoupon('INVALID50')}
                    className="font-mono text-[11px] font-semibold text-[var(--text-muted)] hover:text-amber-500"
                  >
                    INVALID50
                  </button>
                </div>
              </div>
              <input
                id="order-coupon-input"
                value={coupon}
                onChange={(e) => setCoupon(e.target.value)}
                placeholder={bn ? 'ছাড় পেতে SAVE20 লিখুন' : 'Enter SAVE20 for a discount'}
                className="sqa-input mt-1.5 h-[42px] w-full min-w-0 px-3.5 text-sm font-normal"
              />
            </div>
          </div>
        </div>

        {/* Live Digital Invoice Receipt Preview */}
        <div
          className={`sqa-surface min-w-0 w-full rounded-xl p-4 sm:p-5 space-y-4 transition-colors ${
            quantity < 1 ? 'border border-rose-500/45 bg-rose-500/5' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <ReceiptText className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="text-sm font-bold">
                {bn ? 'লাইভ ইনভয়েস রিসিট প্রিভিউ' : 'Live Invoice Receipt'}
              </h3>
            </div>
            <span
              className={`font-mono text-[11px] font-bold ${
                quantity < 1
                  ? 'text-rose-600 dark:text-rose-400'
                  : amounts.discount > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {quantity < 1
                ? bn ? 'অবৈধ পরিমাণ' : 'INVALID QTY'
                : amounts.discount > 0
                ? '20% SAVED'
                : bn ? 'স্ট্যান্ডার্ড' : 'STANDARD'}
            </span>
          </div>

          <div className="rounded-xl bg-[var(--bg-subtle)]/65 p-3 font-mono text-xs space-y-1">
            <div className="flex justify-between gap-2">
              <span className="truncate font-semibold text-[var(--text-primary)]">
                {bn ? selectedProduct.bn : selectedProduct.en}
              </span>
              <span className="shrink-0 tabular-nums text-[var(--text-muted)]">
                {formatMoney(selectedProduct.price, language)} × {Number.isFinite(quantity) ? quantity : 0}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-2 text-[var(--text-muted)]">
              <span>{bn ? 'পণ্যের মূল্য (Subtotal)' : 'Subtotal'}</span>
              <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {formatMoney(amounts.subtotal, language)}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-[var(--text-muted)]">
              <span>{bn ? 'ছাড় (SAVE20)' : 'Discount (SAVE20)'}</span>
              <span className={`font-mono font-semibold tabular-nums ${amounts.discount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-primary)]'}`}>
                {amounts.discount > 0 ? `-${formatMoney(amounts.discount, language)}` : formatMoney(0, language)}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-[var(--text-muted)]">
              <span>{bn ? 'কর (১০% Tax)' : 'Tax (10%)'}</span>
              <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {formatMoney(amounts.tax, language)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t border-dashed border-[var(--border-subtle)] pt-3 text-base font-bold">
              <span>{bn ? 'নিট প্রদেয় (Total)' : 'Net Payable'}</span>
              <div className="flex items-baseline gap-2">
                {amounts.discount > 0 && (
                  <span className="font-mono text-xs font-normal text-[var(--text-muted)] line-through tabular-nums">
                    {formatMoney(Math.round(amounts.subtotal * 1.1), language)}
                  </span>
                )}
                <span className={`font-mono tabular-nums ${amounts.total < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--accent)]'}`}>
                  {formatMoney(amounts.total, language)}
                </span>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || !amounts.valid}
            data-button-cms-key="btn-save-order"
            title={!amounts.valid ? (bn ? 'পরিমাণ কমপক্ষে ১ হতে হবে' : 'Quantity must be at least 1') : undefined}
            className="sqa-btn-primary w-full rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-60"
          >
            {saving
              ? bn
                ? 'সংরক্ষণ হচ্ছে…'
                : 'Saving…'
              : bn
              ? 'অর্ডার সংরক্ষণ করুন'
              : 'Save Order'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
        <strong>
          {bugToggles.negativeQuantity
            ? bn
              ? 'ইচ্ছাকৃত বাগ (সক্রিয়): '
              : 'Intentional bug (Active): '
            : bn
            ? 'বাগ ফিক্স মোড: '
            : 'Bug-fix mode: '}
        </strong>
        {bugToggles.negativeQuantity
          ? bn
            ? 'পরিমাণ ঋণাত্মক হতে পারে। ফলে মোট মূল্য কমে বা ঋণাত্মক হয়।'
            : 'Quantity can be negative, reducing the total or making it negative.'
          : bn
          ? 'ঋণাত্মক বা শূন্য পরিমাণ এখন সার্ভার/ক্লায়েন্ট যাচাইয়ে প্রত্যাখ্যাত হয়।'
          : 'Zero and negative quantities are now rejected by validation.'}
      </div>

      {resultMsg && (
        <p aria-live="polite" className="text-sm font-medium text-[var(--accent)]">
          {resultMsg}
        </p>
      )}

      {/* Business Rules & Coupon Calculation Verification Matrix */}
      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold">
              {bn ? 'ব্যবসায়িক নিয়ম ও কুপন হিসাব যাচাই ম্যাট্রিক্স (REQ-02)' : 'Business Rules & Coupon Verification Matrix (REQ-02)'}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {bn
                ? 'কুপন, ১০% কর এবং শূন্য/ঋণাত্মক পরিমাণ সীমা ফর্মে বসিয়ে বা স্বয়ংক্রিয়ভাবে পরীক্ষা করুন।'
                : 'Load test cases into the form above or verify discount, 10% tax, and quantity boundaries automatically.'}
            </p>
          </div>
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2.5">
            {rulesChecked && (
              <span className="font-mono text-xs font-semibold tabular-nums text-[var(--accent)]">
                {bnNumber(rulePassCount, language)} / {bnNumber(ruleResults.length, language)} {bn ? 'পাস' : 'passed'}
              </span>
            )}
            <button
              type="button"
              onClick={runOrderRuleCheck}
              className="sqa-btn-primary inline-flex min-h-9 h-auto py-1.5 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold whitespace-normal sm:whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{bn ? 'নিয়মগুলো যাচাই করুন' : 'Verify Rules'}</span>
            </button>
          </div>
        </div>

        {rulesChecked && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.round((rulePassCount / ruleResults.length) * 100)}%` }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className={`h-full rounded-full ${
                rulePassCount === ruleResults.length ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
          </div>
        )}

        <div className="sqa-scroll max-h-[380px] overflow-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-3 font-semibold">ID</th>
                <th className="py-2 pr-3 font-semibold">{bn ? 'পরীক্ষার বিবরণ' : 'Scenario'}</th>
                <th className="py-2 pr-3 font-semibold">{bn ? 'হিসাবকৃত মোট' : 'Computed Total'}</th>
                <th className="py-2 pr-3 font-semibold">{bn ? 'অবস্থা' : 'Result'}</th>
                <th className="py-2 text-right font-semibold">{bn ? 'কাজ' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {ruleResults.map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-[var(--bg-surface)]/70">
                  <td className="py-2.5 pr-3 font-mono font-semibold text-[var(--accent)] whitespace-nowrap">{row.id}</td>
                  <td className="py-2.5 pr-3 font-medium">{bn ? row.labelBn : row.labelEn}</td>
                  <td className="py-2.5 pr-3 font-mono tabular-nums">{formatMoney(row.calc.total, language)}</td>
                  <td className="py-2.5 pr-3">
                    {!rulesChecked ? (
                      <span className="text-[var(--text-muted)]">{bn ? 'অপেক্ষমাণ' : 'Not run'}</span>
                    ) : row.invalidQty ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? 'ফেইল' : 'FAIL'}</span>
                      </span>
                    ) : row.passed ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? 'পাস' : 'PASS'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? 'ডিফেক্ট' : 'DEFECT'}</span>
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => applyOrderRule(row)}
                      className="sqa-surface rounded-md px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--accent)]"
                    >
                      {bn ? 'ফর্মে বসান' : 'Apply'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
