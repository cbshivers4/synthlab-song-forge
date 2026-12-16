/** Shared Paddle webhook handling (server-only). Both webhook URLs call handlePaddleWebhook. */
import { createClient } from '@supabase/supabase-js';
import { verifyWebhook, EventName, type PaddleEnv } from '@/lib/paddle.server';

// Public by design: every request is authenticated by its Paddle signature.
let _supabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!_supabase) _supabase = createClient(process.env['SUPABASE_URL']!, process.env['SUPABASE_SERVICE_ROLE_KEY']!);
  return _supabase;
}

// Supabase returns { error } instead of throwing. Throwing here makes the route answer 400,
// so Paddle retries the event instead of treating a failed write as delivered.
function assertOk(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what} failed: ${error.message}`);
}

async function handleSubscriptionCreated(data: any, env: PaddleEnv, previousStatus: string | null = null) {
  const { id, customerId, items, status, currentBillingPeriod, customData } = data;
  const userId = customData?.userId;
  if (!userId) { console.error('No userId in customData'); return; }
  const item = items[0];
  const priceId = item.price.importMeta?.externalId;
  const productId = item.product.importMeta?.externalId;
  if (!priceId || !productId) {
    console.warn('Skipping subscription: missing importMeta.externalId', { rawPriceId: item.price.id, rawProductId: item.product.id });
    return;
  }
  const { error } = await getSupabase().from('subscriptions').upsert({
    user_id: userId,
    paddle_subscription_id: id,
    paddle_customer_id: customerId,
    product_id: productId,
    price_id: priceId,
    status,
    current_period_start: currentBillingPeriod?.startsAt,
    current_period_end: currentBillingPeriod?.endsAt,
    cancel_at_period_end: data.scheduledChange?.action === 'cancel',
    environment: env,
    updated_at: new Date().toISOString(),
  } as never, { onConflict: 'paddle_subscription_id' });
  assertOk(error, 'Subscription upsert');
  await notifyFounder(userId, id, status, previousStatus, priceId, env);
  await reportToGoogleAds(userId, data, previousStatus, env);
}

/** Best-effort founder alert (purchase or trial start). Never throws — the payment is already recorded. */
async function notifyFounder(userId: string, subscriptionId: string, status: string, previousStatus: string | null, priceId: string, env: PaddleEnv) {
  try {
    const { recordSubscriptionEvent } = await import('@/lib/founder/founder-events.server');
    await recordSubscriptionEvent(getSupabase() as never, { userId, subscriptionId, status, previousStatus, priceId, environment: env });
  } catch (e) {
    console.error('Founder purchase alert failed (payment still recorded):', e);
  }
}

/** Best-effort Google Ads purchase report for real (live) payments only. Never throws. */
async function reportToGoogleAds(userId: string, data: any, previousStatus: string | null, env: PaddleEnv) {
  if (env !== 'live') return;
  try {
    const { reportPaidSubscription } = await import('@/lib/ad-conversion.server');
    const { paidValue } = await import('@/lib/ad-conversion');
    const item = data.items?.[0];
    const unit = item?.price?.unitPrice;
    await reportPaidSubscription(getSupabase() as never, {
      userId, subscriptionId: data.id, status: data.status, previousStatus,
      value: paidValue(unit?.amount, item?.quantity), currency: unit?.currencyCode,
    });
  } catch (e) {
    console.error('Google Ads purchase report failed (payment still recorded):', e);
  }
}

async function handleSubscriptionUpdated(data: any, env: PaddleEnv) {
  const { id, status, currentBillingPeriod, scheduledChange } = data;
  const { data: existing, error: lookupError } = await getSupabase().from('subscriptions').select('id,user_id,price_id,status').eq('paddle_subscription_id', id).maybeSingle();
  assertOk(lookupError, 'Subscription lookup');
  if (!existing) return handleSubscriptionCreated(data, env);
  const { error } = await getSupabase().from('subscriptions').update({
    status,
    current_period_start: currentBillingPeriod?.startsAt,
    current_period_end: currentBillingPeriod?.endsAt,
    cancel_at_period_end: scheduledChange?.action === 'cancel',
    updated_at: new Date().toISOString(),
  } as never).eq('paddle_subscription_id', id).eq('environment', env);
  assertOk(error, 'Subscription update');
  const before = existing as { user_id?: string; price_id?: string; status?: string };
  if (before.user_id) await notifyFounder(before.user_id, id, status, before.status ?? null, before.price_id ?? '', env);
  if (before.user_id) await reportToGoogleAds(before.user_id, data, before.status ?? null, env);
}

async function handleSubscriptionCanceled(data: any, env: PaddleEnv) {
  const { error } = await getSupabase().from('subscriptions').update({ status: 'canceled', cancel_at_period_end: false, current_period_end: data.canceledAt ?? new Date().toISOString(), updated_at: new Date().toISOString() } as never)
    .eq('paddle_subscription_id', data.id).eq('environment', env);
  assertOk(error, 'Subscription cancel');
}

/**
 * Best-effort: tell the email service the account's new plan so the upgrade campaign
 * stops once someone pays. Never throws — a payment record must not fail because of it.
 */
async function syncMarketingPlan(data: any) {
  try {
    let userId: string | undefined = data?.customData?.userId;
    if (!userId && data?.id) {
      const { data: row } = await getSupabase().from('subscriptions').select('user_id').eq('paddle_subscription_id', data.id).maybeSingle();
      userId = (row as { user_id?: string } | null)?.user_id;
    }
    if (!userId) return;
    const { syncAccountPlan } = await import('@/lib/founder/loops.server');
    await syncAccountPlan(getSupabase() as never, userId);
  } catch (e) {
    console.error('Marketing plan sync failed (payment still recorded):', e);
  }
}

/** Verifies the Paddle signature, records the subscription change, and answers Paddle. */
export async function handlePaddleWebhook(request: Request): Promise<Response> {
  const env = (new URL(request.url).searchParams.get('env') || 'sandbox') as PaddleEnv;
  try {
    const event = await verifyWebhook(request, env);
    switch (event.eventType) {
      case EventName.SubscriptionCreated: await handleSubscriptionCreated(event.data, env); break;
      // Subscription updates and status changes (trial ended and billed, payment failed, paused,
      // resumed) intentionally share the same full-subscription handling.
      case EventName.SubscriptionUpdated:
      case EventName.SubscriptionActivated:
      case EventName.SubscriptionTrialing:
      case EventName.SubscriptionPastDue:
      case EventName.SubscriptionPaused:
      case EventName.SubscriptionResumed:
        await handleSubscriptionUpdated(event.data, env); break;
      case EventName.TransactionPaymentFailed:
        // Paddle retries the card itself; the subscription turns past_due via subscription.updated.
        console.warn('Payment failed for transaction', (event.data as any)?.id); break;
      case EventName.SubscriptionCanceled: await handleSubscriptionCanceled(event.data, env); break;
      default: console.log('Unhandled event:', event.eventType);
    }
    await syncMarketingPlan(event.data as any);
    return Response.json({ received: true });
  } catch (e) {
    console.error('Webhook error:', e);
    return new Response('Webhook error', { status: 400 });
  }
}
